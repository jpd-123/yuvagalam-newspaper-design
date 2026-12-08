import React, { useState, useRef, useEffect } from 'react';
import { handleTextFlow } from '../../utils/gridEngine';
import { getNewspaperDate } from '../../utils/dateEngine';
import { calculateSingleLineFontSize, isNewsGridType } from '../../App';

export default function PageCanvas({ 
  pageTitle, 
  pageNumber = 1, 
  children, 
  bgColor = '#ffffff', 
  selectedFont = 'Gidugu', 
  dimensions = { width: '820px', minHeight: '1160px' },
  onCanvasClick,
  canvasElements = [],
  onUpdateElement,   
  onDeleteElement,   
  selectedElementId,
  onSelectElement,
  fontSize = 12,
  isMasterDesignMode = false,
  volume = 1,
  issue = 12,
  activeTool = 'POINTER',
  selectedShape = null,
  onClearShape,
  isMobileView = false
}) {
  const { dateString } = getNewspaperDate();
  const canvasRef = useRef(null);
  const editableRefs = useRef({});
  const savedRangeRef = useRef(null);
  const lastStyledSpanRef = useRef(null);

  const pageMaxW = parseInt(dimensions?.width, 10) || 820;
  const pageMaxH = parseInt(dimensions?.minHeight, 10) || 1160;

  const [draggingId, setDraggingId] = useState(null);
  const [resizingId, setResizingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (activeTool === 'POINTER' && !selectedShape) {
      setEditingId(null);
    }
  }, [activeTool, selectedShape]);

  useEffect(() => {
    const targetId = editingId || (activeTool === 'TEXT' ? selectedElementId : null);
    if (targetId && editableRefs.current[targetId]) {
      const timer = setTimeout(() => {
        const elNode = editableRefs.current[targetId];
        if (elNode) {
          elNode.focus();
        }
      }, 15);
      return () => clearTimeout(timer);
    }
  }, [editingId, selectedElementId, activeTool]);

  const saveCurrentSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      if (!range.collapsed && selection.toString().trim().length > 0) {
        savedRangeRef.current = range.cloneRange();
        return range;
      }
    }
    return null;
  };
  const getBoldCssValues = (boldType) => {
    if (boldType === 'EXTRA_BOLD') {
      return { fontWeight: '900', webkitTextStroke: '0.6px currentColor', textShadow: '0.6px 0.6px 0px rgba(0,0,0,0.35)' };
    }
    if (boldType === 'MEDIUM_BOLD') {
      return { fontWeight: '700', webkitTextStroke: '0.25px currentColor', textShadow: '0.2px 0.2px 0px rgba(0,0,0,0.2)' };
    }
    if (boldType === 'NORMAL_BOLD') {
      return { fontWeight: '700', webkitTextStroke: '0px', textShadow: 'none' };
    }
    return { fontWeight: '400', webkitTextStroke: '0px', textShadow: 'none' };
  };

  const applyStyleToSelectedWords = (styleFn) => {
    const selection = window.getSelection();
    let targetRange = null;

    if (selection && selection.rangeCount > 0 && !selection.getRangeAt(0).collapsed) {
      targetRange = selection.getRangeAt(0);
    } else if (savedRangeRef.current) {
      targetRange = savedRangeRef.current.cloneRange();
    }

    if (!targetRange || targetRange.collapsed) return false;

    const commonAncestor = targetRange.commonAncestorContainer;
    const existingSpan =
      commonAncestor?.nodeType === 1 && commonAncestor.tagName === 'SPAN'
        ? commonAncestor
        : commonAncestor?.parentElement?.closest('span[data-sathvika-run="true"]');

    if (existingSpan && existingSpan.innerText === targetRange.toString()) {
      styleFn(existingSpan);
      lastStyledSpanRef.current = existingSpan;
      return true;
    }

    const span = document.createElement('span');
    span.setAttribute('data-sathvika-run', 'true');
    styleFn(span);

    try {
      targetRange.surroundContents(span);
    } catch (err) {
      const fragment = targetRange.extractContents();
      span.appendChild(fragment);
      targetRange.insertNode(span);
    }

    lastStyledSpanRef.current = span;
    return true;
  };

  useEffect(() => {
    const handleInsertBullet = (e) => {
      const bulletChar = e.detail?.bullet || '•';
      const targetId = selectedElementId || editingId;
      const boxNode = targetId ? editableRefs.current[targetId] : null;
      if (!boxNode) return;

      const currentText = boxNode.innerText || '';
      const cleanBullet = bulletChar.trim();
      const prefixedText = currentText.startsWith(cleanBullet)
        ? currentText
        : `${cleanBullet} ${currentText}`;

      boxNode.innerText = prefixedText;
      if (onUpdateElement && targetId) {
        onUpdateElement(targetId, { text: prefixedText });
      }
    };

    window.addEventListener('SATHVIKA_INSERT_BULLET', handleInsertBullet);
    return () => window.removeEventListener('SATHVIKA_INSERT_BULLET', handleInsertBullet);
  }, [selectedElementId, editingId, onUpdateElement]);

  useEffect(() => {
    const handleExternalFormat = (e) => {
      const { kind, value, targetId: eventTargetId } = e.detail || {};
      const targetId = eventTargetId || selectedElementId || editingId;
      if (!targetId) return;

      if (kind === 'ALIGN') {
        if (onUpdateElement) {
          const alignMap = {
            justifyLeft: 'left',
            justifyCenter: 'center',
            justifyRight: 'right'
          };
          onUpdateElement(targetId, { textAlign: alignMap[value] || 'left' });
        }
        return;
      }

      if (kind === 'FONT_FAMILY') {
        if (editableRefs.current[targetId]) {
          editableRefs.current[targetId].style.fontFamily = value;
        }
        applyStyleToSelectedWords((span) => {
          span.style.fontFamily = value;
        });
        if (onUpdateElement) {
          onUpdateElement(targetId, { fontFamily: value });
        }
        return;
      }

      if (kind === 'FONT_SIZE') {
        if (editableRefs.current[targetId]) {
          editableRefs.current[targetId].style.fontSize = `${value}pt`;
        }
        applyStyleToSelectedWords((span) => {
          span.style.fontSize = `${value}pt`;
        });
        if (onUpdateElement) {
          onUpdateElement(targetId, { fontSize: value, manualFontSize: true });
        }
        return;
      }

      if (kind === 'COLOR') {
        const appliedToWords = applyStyleToSelectedWords((span) => {
          span.style.color = value;
          if (span.style.textDecorationLine && span.style.textDecorationLine.includes('underline')) {
            span.style.textDecorationColor = value;
          }
        });
        if (!appliedToWords && onUpdateElement) {
          onUpdateElement(targetId, { color: value });
        }
      } else if (kind === 'UNDERLINE') {
        const appliedToWords = applyStyleToSelectedWords((span) => {
          const activeColor = span.style.color || '#000000';
          span.style.textDecoration = 'underline';
          span.style.textDecorationColor = activeColor;
          span.style.textUnderlineOffset = '3px';
        });
        if (!appliedToWords && onUpdateElement) {
          const currentEl = canvasElements.find(item => item.id === targetId);
          onUpdateElement(targetId, { underline: !(currentEl && currentEl.underline) });
        }
      } else if (kind === 'BOLD') {
        const bCss = getBoldCssValues(value);
        const appliedToWords = applyStyleToSelectedWords((span) => {
          span.style.fontWeight = bCss.fontWeight;
          span.style.webkitTextStroke = bCss.webkitTextStroke;
          span.style.textShadow = bCss.textShadow;
        });
        if (!appliedToWords && onUpdateElement) {
          onUpdateElement(targetId, {
            boldStyle: value,
            fontWeight: bCss.fontWeight
          });
        }
      }
    };

    window.addEventListener('SATHVIKA_APPLY_FORMAT', handleExternalFormat);
    return () => window.removeEventListener('SATHVIKA_APPLY_FORMAT', handleExternalFormat);
  }, [selectedElementId, editingId, onUpdateElement, canvasElements]);
        const handleMouseMove = (e) => {
    if (!canvasRef.current || activeTool === 'TEXT' || selectedShape) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    if (draggingId) {
      const targetEl = canvasElements.find(el => el.id === draggingId);
      const elW = targetEl?.width || 120;
      const elH = targetEl?.height || 60;
      const newX = Math.max(20, Math.min(pageMaxW - elW - 20, mouseX - dragOffset.x));
      const newY = Math.max(20, Math.min(pageMaxH - elH - 20, mouseY - dragOffset.y));
      if (onUpdateElement) onUpdateElement(draggingId, { x: newX, y: newY });
    } else if (resizingId) {
      const targetEl = canvasElements.find(el => el.id === resizingId);
      if (targetEl) {
        const parentGrid =
          (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE')
            ? canvasElements.find(g => isNewsGridType(g.type) && (g.id === targetEl.parentRectId || Math.abs(g.x - targetEl.x) < 25))
            : null;

        const maxRightBound = pageMaxW - 20 - targetEl.x;
        const maxAllowedWidth = parentGrid ? Math.min(parentGrid.width, maxRightBound) : Math.max(100, maxRightBound);
        const rawWidth = Math.max(70, Math.min(maxAllowedWidth, mouseX - targetEl.x));
        const newWidth =
          (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE') && parentGrid
            ? Math.min(maxAllowedWidth, rawWidth)
            : rawWidth;

        const maxBottomBound = Math.max(30, pageMaxH - 20 - targetEl.y);
        const newHeight = Math.max(28, Math.min(maxBottomBound, mouseY - targetEl.y));
        if (targetEl.type === 'CIRCLE_PHOTO' || targetEl.type === 'CIRCLE') {
          const size = Math.max(60, Math.min(newWidth, newHeight, maxAllowedWidth, maxBottomBound));
          if (onUpdateElement) onUpdateElement(resizingId, { width: size, height: size });
        } else {
          if (onUpdateElement) onUpdateElement(resizingId, { width: newWidth, height: newHeight });
        }
      }
    }
  };

  const handleMouseUp = () => {
    setDraggingId(null);
    setResizingId(null);
  };

  const handleTextSelection = () => {
    saveCurrentSelection();
  };

  const handleImageUpload = (e, el) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const isVertical = img.height > img.width;
        const aspectRatio = img.width / img.height;

        const parentGrid = canvasElements.find(
          g =>
            isNewsGridType(g.type) &&
            el.x >= g.x - 15 &&
            el.x <= g.x + g.width + 15 &&
            el.y >= g.y - 15 &&
            el.y <= g.y + g.height + 15
        );

        if (el.type === 'CIRCLE_PHOTO') {
          const maxDiam = parentGrid
            ? Math.max(80, Math.min(Math.round(parentGrid.width * 0.36), Math.round(parentGrid.height * 0.55), 140))
            : Math.max(el.width || 110, 110);
          const nextX = parentGrid
            ? Math.max(20, Math.min(pageMaxW - maxDiam - 20, parentGrid.x + Math.max(4, parentGrid.width - maxDiam - 6)))
            : el.x;
          const nextY = parentGrid
            ? Math.max(20, Math.min(pageMaxH - maxDiam - 20, parentGrid.y + 4))
            : el.y;

          if (onUpdateElement) {
            onUpdateElement(el.id, {
              imageUrl: event.target.result,
              x: nextX,
              y: nextY,
              width: maxDiam,
              height: maxDiam,
              photoZoom: 1,
              photoOffsetY: 0,
              isVerticalPhoto: isVertical
            });
          }
        } else {
          const targetW = parentGrid
            ? Math.max(85, Math.min(Math.round(parentGrid.width * 0.4), 165))
            : (el.width || 135);
          const rawH = Math.round(targetW / (aspectRatio || 1.2));
          const targetH = parentGrid
            ? Math.max(70, Math.min(rawH, Math.round(parentGrid.height * 0.55), 145))
            : rawH;
          const nextX = parentGrid
            ? Math.max(20, Math.min(pageMaxW - targetW - 20, parentGrid.x + Math.max(4, parentGrid.width - targetW - 6)))
            : el.x;
          const nextY = parentGrid
            ? Math.max(20, Math.min(pageMaxH - targetH - 20, parentGrid.y + 4))
            : el.y;

          if (onUpdateElement) {
            onUpdateElement(el.id, {
              imageUrl: event.target.result,
              x: nextX,
              y: nextY,
              width: targetW,
              height: targetH,
              isVerticalPhoto: isVertical
            });
          }
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const getOverlappingImages = (textEl) => {
    return canvasElements.filter(other => 
      (other.type === 'PICTURE' || other.type === 'CIRCLE_PHOTO') &&
      other.x < textEl.x + textEl.width &&
      other.x + other.width > textEl.x &&
      other.y < textEl.y + textEl.height &&
      other.y + other.height > textEl.y
    );
  };
  const handleMouseMove = (e) => {
    if (!canvasRef.current || activeTool === 'TEXT' || selectedShape) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    if (draggingId) {
      const targetEl = canvasElements.find(el => el.id === draggingId);
      const elW = targetEl?.width || 120;
      const elH = targetEl?.height || 60;
      const newX = Math.max(20, Math.min(pageMaxW - elW - 20, mouseX - dragOffset.x));
      const newY = Math.max(20, Math.min(pageMaxH - elH - 20, mouseY - dragOffset.y));
      if (onUpdateElement) onUpdateElement(draggingId, { x: newX, y: newY });
    } else if (resizingId) {
      const targetEl = canvasElements.find(el => el.id === resizingId);
      if (targetEl) {
        const parentGrid =
          (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE')
            ? canvasElements.find(g => isNewsGridType(g.type) && (g.id === targetEl.parentRectId || Math.abs(g.x - targetEl.x) < 25))
            : null;

        const maxRightBound = pageMaxW - 20 - targetEl.x;
        const maxAllowedWidth = parentGrid ? Math.min(parentGrid.width, maxRightBound) : Math.max(100, maxRightBound);
        const rawWidth = Math.max(70, Math.min(maxAllowedWidth, mouseX - targetEl.x));
        const newWidth =
          (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE') && parentGrid
            ? Math.min(maxAllowedWidth, rawWidth)
            : rawWidth;

        const maxBottomBound = Math.max(30, pageMaxH - 20 - targetEl.y);
        const newHeight = Math.max(28, Math.min(maxBottomBound, mouseY - targetEl.y));
        if (targetEl.type === 'CIRCLE_PHOTO' || targetEl.type === 'CIRCLE') {
          const size = Math.max(60, Math.min(newWidth, newHeight, maxAllowedWidth, maxBottomBound));
          if (onUpdateElement) onUpdateElement(resizingId, { width: size, height: size });
        } else {
          if (onUpdateElement) onUpdateElement(resizingId, { width: newWidth, height: newHeight });
        }
      }
    }
  };

  const handleMouseUp = () => {
    setDraggingId(null);
    setResizingId(null);
  };

  const handleTextSelection = () => {
    saveCurrentSelection();
  };

  const handleImageUpload = (e, el) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const isVertical = img.height > img.width;
        const aspectRatio = img.width / img.height;

        const parentGrid = canvasElements.find(
          g =>
            isNewsGridType(g.type) &&
            el.x >= g.x - 15 &&
            el.x <= g.x + g.width + 15 &&
            el.y >= g.y - 15 &&
            el.y <= g.y + g.height + 15
        );

        if (el.type === 'CIRCLE_PHOTO') {
          const maxDiam = parentGrid
            ? Math.max(80, Math.min(Math.round(parentGrid.width * 0.36), Math.round(parentGrid.height * 0.55), 140))
            : Math.max(el.width || 110, 110);
          const nextX = parentGrid
            ? Math.max(20, Math.min(pageMaxW - maxDiam - 20, parentGrid.x + Math.max(4, parentGrid.width - maxDiam - 6)))
            : el.x;
          const nextY = parentGrid
            ? Math.max(20, Math.min(pageMaxH - maxDiam - 20, parentGrid.y + 4))
            : el.y;

          if (onUpdateElement) {
            onUpdateElement(el.id, {
              imageUrl: event.target.result,
              x: nextX,
              y: nextY,
              width: maxDiam,
              height: maxDiam,
              photoZoom: 1,
              photoOffsetY: 0,
              isVerticalPhoto: isVertical
            });
          }
        } else {
          const targetW = parentGrid
            ? Math.max(85, Math.min(Math.round(parentGrid.width * 0.4), 165))
            : (el.width || 135);
          const rawH = Math.round(targetW / (aspectRatio || 1.2));
          const targetH = parentGrid
            ? Math.max(70, Math.min(rawH, Math.round(parentGrid.height * 0.55), 145))
            : rawH;
          const nextX = parentGrid
            ? Math.max(20, Math.min(pageMaxW - targetW - 20, parentGrid.x + Math.max(4, parentGrid.width - targetW - 6)))
            : el.x;
          const nextY = parentGrid
            ? Math.max(20, Math.min(pageMaxH - targetH - 20, parentGrid.y + 4))
            : el.y;

          if (onUpdateElement) {
            onUpdateElement(el.id, {
              imageUrl: event.target.result,
              x: nextX,
              y: nextY,
              width: targetW,
              height: targetH,
              isVerticalPhoto: isVertical
            });
          }
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const getOverlappingImages = (textEl) => {
    return canvasElements.filter(other => 
      (other.type === 'PICTURE' || other.type === 'CIRCLE_PHOTO') &&
      other.x < textEl.x + textEl.width &&
      other.x + other.width > textEl.x &&
      other.y < textEl.y + textEl.height &&
      other.y + other.height > textEl.y
    );
  };
    return (
    <div 
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      style={{ flex: 1, background: '#444', overflowY: 'auto', padding: '20px', display: 'flex', justifyContent: 'center' }}
    >
      <div 
        ref={canvasRef}
        onClick={(e) => {
          if (selectedShape) {
            if (onCanvasClick) onCanvasClick(e);
            if (onClearShape) onClearShape();
            return;
          }

          if (activeTool === 'TEXT' || editingId !== null) return;
          if (activeTool === 'POINTER') {
            setEditingId(null);
          }
          if (onCanvasClick) onCanvasClick(e);
        }}
        style={{ 
          width: `${pageMaxW}px`, 
          minHeight: `${pageMaxH}px`, 
          background: bgColor, 
          boxShadow: '0 0 20px rgba(0,0,0,0.6)', 
          padding: '20px',
          fontFamily: selectedFont,
          boxSizing: 'border-box',
          position: 'relative',
          cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' ? 'text' : 'default'),
          userSelect: 'text',
          overflow: 'hidden'
        }}
      >
        {pageNumber === 2 && (
          <div style={{ background: '#fff8e1', borderLeft: '4px solid #d32f2f', padding: '5px 10px', marginBottom: '10px', fontSize: '12px', fontWeight: 'bold', color: '#b71c1c' }}>
            మొదటి పేజీ తరువాయి
          </div>
        )}

        {!isMasterDesignMode && (
          <div style={{ borderBottom: '2px solid #333', paddingBottom: '8px', marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', fontWeight: 'bold', color: '#333' }}>
            <div>సంపుటి: {volume} | సంచిక: {issue}</div>
            <div style={{ color: '#d32f2f', fontSize: '14px' }}>{pageTitle || "యువగళం దినపత్రిక"}</div>
            <div>తేదీ: {dateString}</div>
          </div>
        )}
        {children}

        {canvasElements.map((el) => {
          const isSelected = selectedElementId === el.id;
          const isGrid = isNewsGridType(el.type);
          const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO';
          const isHeader = el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE';
          const isTextEditableBox = isGrid || isHeader;
          const overlappingImages = isGrid ? getOverlappingImages(el) : [];
          const isPageOne = pageNumber === 1;

          const clampedW = Math.max(60, Math.min(pageMaxW - 40, el.width || 150));
          const clampedH = Math.max(24, Math.min(pageMaxH - 40, el.height || 100));
          const clampedX = Math.max(20, Math.min(pageMaxW - clampedW - 20, el.x || 20));
          const clampedY = Math.max(20, Math.min(pageMaxH - clampedH - 20, el.y || 20));

          const linkedHeaders = isGrid
            ? canvasElements.filter(
                h =>
                  (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') &&
                  (h.parentRectId === el.id || Math.abs(h.x - el.x) < 25)
              )
            : [];

          const hasLinkedHeaders = linkedHeaders.length > 0;
          const headersBottom = hasLinkedHeaders
            ? Math.max(...linkedHeaders.map(h => h.y + h.height))
            : clampedY;

          const topOffsetForNewsText = isGrid && hasLinkedHeaders
            ? Math.max(4, Math.min(120, (headersBottom - clampedY) + 4))
            : 4;

          const effectiveHeight = isGrid && hasLinkedHeaders
            ? Math.max(80, (clampedY + clampedH) - headersBottom)
            : clampedH;

          const activePtSize = typeof el.fontSize === 'number' ? el.fontSize : (isSelected ? fontSize : 12);
          const activeElFont = el.fontFamily || selectedFont;
          const elBoldCss = getBoldCssValues(
            el.boldStyle || (el.type === 'HEADLINE' ? 'EXTRA_BOLD' : (el.type === 'SUB_HEADLINE' ? 'MEDIUM_BOLD' : 'NORMAL'))
          );

          const flowResult = (isGrid && isPageOne && el.text)
            ? handleTextFlow(el.text, effectiveHeight, activePtSize, 1)
            : { page1Content: el.text, hasOverflow: false };

          const currentZoom = el.photoZoom || 1;
          const currentOffsetY = el.photoOffsetY || 0;

          const computedHeight =
            el.type === 'HEADLINE'
              ? Math.max(36, clampedH || 40)
              : el.type === 'SUB_HEADLINE'
                ? Math.max(30, clampedH || 32)
                : clampedH;

          const gridBorderStyle = el.type === 'DOUBLE_COL'
            ? '1px solid #888'
            : (el.type === 'L_SHAPE' || el.type === 'L_SHAPE_OPP')
              ? '1px solid #666'
              : (isGrid && !hasLinkedHeaders ? '1px dashed #bbb' : 'none');

          const borderStyle = isSelected ? '1.5px solid #1976d2' : gridBorderStyle;
                                                           return (
            <div
              key={el.id}
              onMouseDown={(e) => {
                if (selectedShape) return;

                if (activeTool === 'TEXT') {
                  e.stopPropagation();
                  if (onSelectElement) onSelectElement(el.id);
                  if (isTextEditableBox) {
                    setEditingId(el.id);
                    setTimeout(() => editableRefs.current[el.id]?.focus(), 0);
                  }
                  return;
                }
                if (activeTool !== 'POINTER') return;

                e.stopPropagation();
                if (onSelectElement) onSelectElement(el.id);

                const rect = e.currentTarget.getBoundingClientRect();
                setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                setDraggingId(el.id);
              }}
              onClick={(e) => {
                if (selectedShape) return;
                if (activeTool !== 'POINTER' && activeTool !== 'TEXT') return;

                e.stopPropagation();
                if (onSelectElement) onSelectElement(el.id);
                if (isTextEditableBox) {
                  setEditingId(el.id);
                  setTimeout(() => editableRefs.current[el.id]?.focus(), 0);
                }
              }}
              style={{
                position: 'absolute',
                left: `${clampedX}px`,
                top: `${clampedY}px`,
                width: `${clampedW}px`,
                height: `${computedHeight}px`,
                minHeight: `${computedHeight}px`,
                maxWidth: `${pageMaxW - clampedX - 20}px`,
                border: borderStyle,
                background: isPhoto ? 'transparent' : (el.bgColor || 'transparent'),
                color: el.color || '#000',
                borderRadius: el.type === 'CIRCLE' || el.type === 'CIRCLE_PHOTO' ? '50%' : el.type === 'OVAL' ? '50% / 30%' : '0px',
                padding: '0px',
                margin: '0px',
                boxSizing: 'border-box',
                cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' && isTextEditableBox ? 'text' : (activeTool === 'POINTER' ? 'move' : 'default')),
                zIndex: isPhoto
                  ? 12
                  : (isHeader ? 8 : 4),
                overflow: 'hidden',
                userSelect: 'text'
              }}
            >
              {isSelected && isGrid && activeTool === 'POINTER' && !selectedShape && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    top: '-24px',
                    left: '0px',
                    display: 'flex',
                    gap: '3px',
                    background: '#222',
                    padding: '2px 5px',
                    borderRadius: '4px 4px 0 0',
                    zIndex: 60,
                    alignItems: 'center',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {[
                    { key: 'SINGLE_COL', label: '1-Col' },
                    { key: 'DOUBLE_COL', label: '2-Col' },
                    { key: 'L_SHAPE', label: 'L-Shape' },
                    { key: 'L_SHAPE_OPP', label: 'L-Opp' }
                  ].map((m) => (
                    <button
                      key={m.key}
                      onClick={() => onUpdateElement && onUpdateElement(el.id, { type: m.key })}
                      style={{
                        background: el.type === m.key ? '#2e7d32' : '#444',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '2px',
                        fontSize: '10px',
                        padding: '2px 4px',
                        cursor: 'pointer'
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              {isSelected && activeTool === 'POINTER' && !selectedShape && (
                <div 
                  onMouseDown={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    top: '-24px',
                    right: '0px',
                    display: 'flex',
                    gap: '4px',
                    background: '#1976d2',
                    padding: '2px 6px',
                    borderRadius: '4px 4px 0 0',
                    zIndex: 60,
                    alignItems: 'center',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {isPhoto && (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const size = Math.max(85, Math.min(clampedW, clampedH) || 110);
                          onUpdateElement && onUpdateElement(el.id, {
                            type: 'CIRCLE_PHOTO',
                            width: size,
                            height: size,
                            photoZoom: el.photoZoom || 1,
                            photoOffsetY: el.photoOffsetY || 0
                          });
                        }}
                        style={{ background: el.type === 'CIRCLE_PHOTO' ? '#004d40' : '#444', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                      >
                        రౌండ్
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateElement && onUpdateElement(el.id, {
                            type: 'PICTURE',
                            width: Math.max(100, clampedW || 125),
                            height: Math.max(75, clampedH || 100)
                          });
                        }}
                        style={{ background: el.type === 'PICTURE' ? '#004d40' : '#444', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                      >
                        స్క్వేర్
                      </button>
                    </>
                  )}
                  {isGrid && (
                    <>
                      <span style={{ fontSize: '10px', color: '#fff' }}>BG:</span>
                      <input 
                        type="color" 
                        value={el.bgColor && el.bgColor !== 'transparent' ? el.bgColor : '#ffffff'}
                        onChange={(e) => {
                          e.stopPropagation();
                          if (onUpdateElement) onUpdateElement(el.id, { bgColor: e.target.value });
                        }}
                        style={{ width: '16px', height: '16px', border: 'none', padding: 0, cursor: 'pointer', background: 'transparent' }}
                      />
                    </>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onDeleteElement) onDeleteElement(el.id);
                    }}
                    style={{ background: '#d32f2f', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', padding: '0 5px' }}
                  >
                    ×
                  </button>
                </div>
              )}
                              {isSelected && isMobileView && !selectedShape && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    bottom: '2px',
                    left: '2px',
                    display: 'flex',
                    gap: '3px',
                    background: 'rgba(25,25,25,0.92)',
                    padding: '2px 5px',
                    borderRadius: '4px',
                    zIndex: 75,
                    alignItems: 'center',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <button
                    onClick={() => onUpdateElement && onUpdateElement(el.id, { width: Math.max(80, clampedW - 20) })}
                    style={{ background: '#555', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '2px 4px', cursor: 'pointer' }}
                  >
                    W-
                  </button>
                  <button
                    onClick={() => onUpdateElement && onUpdateElement(el.id, { width: Math.min(pageMaxW - 40, clampedW + 20) })}
                    style={{ background: '#1976d2', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '2px 4px', cursor: 'pointer' }}
                  >
                    W+
                  </button>
                  <button
                    onClick={() => onUpdateElement && onUpdateElement(el.id, { height: Math.max(30, clampedH - 20) })}
                    style={{ background: '#555', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '2px 4px', cursor: 'pointer' }}
                  >
                    H-
                  </button>
                  <button
                    onClick={() => onUpdateElement && onUpdateElement(el.id, { height: Math.min(pageMaxH - 40, clampedH + 20) })}
                    style={{ background: '#2e7d32', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '2px 4px', cursor: 'pointer' }}
                  >
                    H+
                  </button>
                </div>
              )}

              {isSelected && el.type === 'CIRCLE_PHOTO' && el.imageUrl && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    bottom: '-26px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    gap: '3px',
                    background: '#222',
                    padding: '2px 5px',
                    borderRadius: '4px',
                    zIndex: 70,
                    alignItems: 'center',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.4)'
                  }}
                >
                  <button
                    onClick={() => {
                      const nextSize = Math.max(60, clampedW - 12);
                      onUpdateElement(el.id, { width: nextSize, height: nextSize });
                    }}
                    style={{ background: '#444', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                  >
                    సైజ్-
                  </button>
                  <button
                    onClick={() => {
                      const nextSize = Math.min(320, clampedW + 12);
                      onUpdateElement(el.id, { width: nextSize, height: nextSize });
                    }}
                    style={{ background: '#444', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                  >
                    సైజ్+
                  </button>
                  <button
                    onClick={() => onUpdateElement(el.id, { photoZoom: Math.max(1, +(currentZoom - 0.2).toFixed(1)) })}
                    style={{ background: '#1976d2', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                  >
                    🔍-
                  </button>
                  <button
                    onClick={() => onUpdateElement(el.id, { photoZoom: Math.min(3, +(currentZoom + 0.2).toFixed(1)) })}
                    style={{ background: '#1976d2', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                  >
                    🔍+
                  </button>
                  <button
                    onClick={() => onUpdateElement(el.id, { photoOffsetY: currentOffsetY - 6 })}
                    style={{ background: '#555', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                  >
                    ▲
                  </button>
                  <button
                    onClick={() => onUpdateElement(el.id, { photoOffsetY: currentOffsetY + 6 })}
                    style={{ background: '#555', color: '#fff', border: 'none', borderRadius: '2px', fontSize: '10px', padding: '1px 5px', cursor: 'pointer' }}
                  >
                    ▼
                  </button>
                </div>
              )}

              {isPhoto && (
                <div style={{ width: '100%', height: '100%', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden', borderRadius: el.type === 'CIRCLE_PHOTO' ? '50%' : '0px', background: '#f5f5f5' }}>
                  {!el.imageUrl ? (
                    <label style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', margin: 0, padding: 0 }}>
                      <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, el)} style={{ display: 'none' }} />
                      <span style={{ fontSize: '11px', color: '#444', textAlign: 'center', padding: '2px' }}>
                        {el.type === 'CIRCLE_PHOTO' ? '⊗ రౌండ్ ఫోటో' : '📷 స్క్వేర్ ఫోటో'}
                      </span>
                    </label>
                  ) : (
                    <img
                      src={el.imageUrl}
                      alt="Uploaded"
                      draggable={false}
                      style={{
                        width: '100%',
                        height: '100%',
                        margin: 0,
                        padding: 0,
                        display: 'block',
                        objectFit: 'cover',
                        borderRadius: el.type === 'CIRCLE_PHOTO' ? '50%' : '0px',
                        transform: el.type === 'CIRCLE_PHOTO'
                          ? `scale(${currentZoom}) translateY(${currentOffsetY}px)`
                          : 'none',
                        transformOrigin: 'center center',
                        transition: 'transform 0.12s ease-out',
                        pointerEvents: 'none'
                      }}
                    />
                  )}
                </div>
              )}
                                  {el.type === 'DIVIDER' && (
                <div style={{ width: '100%', height: '2px', background: el.color || '#000' }} />
              )}

              {isTextEditableBox && (
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    maxWidth: '100%',
                    position: 'relative',
                    padding: isHeader
                      ? '2px 5px'
                      : `${topOffsetForNewsText}px 6px 4px 6px`,
                    boxSizing: 'border-box',
                    textAlign: el.textAlign || 'left',
                    lineHeight: isHeader ? '1.35' : '1.4',
                    overflow: 'hidden'
                  }}
                >
                  {overlappingImages.map(imgEl => {
                    const relLeft = imgEl.x - clampedX;
                    const isRightSide = relLeft > (clampedW / 2);
                    const floatSide = el.type === 'L_SHAPE'
                      ? 'left'
                      : (el.type === 'L_SHAPE_OPP' ? 'right' : (isRightSide ? 'right' : 'left'));
                    const isCircle = imgEl.type === 'CIRCLE_PHOTO';
                    const wrapW = Math.min(imgEl.width, clampedW * 0.65);
                    const wrapH = Math.min(imgEl.height, effectiveHeight * 0.8);
                    return (
                      <div
                        key={`wrap-${imgEl.id}`}
                        style={{
                          float: floatSide,
                          margin: 0,
                          padding: 0,
                          width: `${wrapW}px`,
                          height: `${wrapH}px`,
                          shapeOutside: isCircle ? 'circle(50%)' : 'inset(0px)',
                          shapeMargin: '0px',
                          pointerEvents: 'none'
                        }}
                      />
                    );
                  })}

                  <div
                    ref={(node) => { editableRefs.current[el.id] = node; }}
                    contentEditable={!selectedShape}
                    suppressContentEditableWarning={true}
                    onMouseDown={(e) => {
                      if (selectedShape) return;
                      e.stopPropagation();
                      if (onSelectElement) onSelectElement(el.id);
                      setEditingId(el.id);
                    }}
                    onClick={(e) => {
                      if (selectedShape) return;
                      e.stopPropagation();
                      if (onSelectElement) onSelectElement(el.id);
                      setEditingId(el.id);
                      saveCurrentSelection();
                      e.currentTarget.focus();
                    }}
                    onPaste={(e) => {
                      if (!el.singleLine) return;
                      e.preventDefault();
                      const pastedText = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
                      const cleanSingleLine = pastedText.replace(/\s+/g, ' ').trim();
                      e.currentTarget.innerText = cleanSingleLine;
                      const autoSize = calculateSingleLineFontSize(
                        cleanSingleLine,
                        clampedW,
                        el.type === 'SUB_HEADLINE'
                      );
                      e.currentTarget.style.fontSize = `${autoSize}pt`;
                      if (onUpdateElement) {
                        onUpdateElement(el.id, {
                          text: cleanSingleLine,
                          fontSize: autoSize,
                          manualFontSize: false
                        });
                      }
                    }}
                    onInput={(e) => {
                      const currentText = e.currentTarget.innerText || '';
                      if (el.singleLine) {
                        const autoSize = calculateSingleLineFontSize(
                          currentText,
                          clampedW,
                          el.type === 'SUB_HEADLINE'
                        );
                        e.currentTarget.style.fontSize = `${autoSize}pt`;
                      }
                    }}
                    onMouseUp={handleTextSelection}
                    onKeyUp={handleTextSelection}
                    onBlur={(e) => {
                      saveCurrentSelection();
                      const finalText = e.currentTarget.innerText;
                      if (onUpdateElement) {
                        onUpdateElement(el.id, { text: finalText });
                      }
                    }}
                    style={{
                      width: '100%',
                      maxWidth: '100%',
                      minHeight: '100%',
                      margin: 0,
                      padding: '1px 0',
                      outline: 'none',
                      caretColor: '#000000',
                      fontFamily: activeElFont,
                      fontSize: `${activePtSize}pt`,
                      color: el.color || '#000',
                      fontWeight: elBoldCss.fontWeight,
                      WebkitTextStroke: elBoldCss.webkitTextStroke,
                      textShadow: elBoldCss.textShadow,
                      textDecoration: el.underline ? 'underline' : 'none',
                      columnCount: el.type === 'DOUBLE_COL' ? 2 : 1,
                      columnGap: el.type === 'DOUBLE_COL' ? '12px' : '0px',
                      lineHeight: isHeader ? '1.35' : '1.4',
                      wordBreak: 'break-word',
                      overflowWrap: 'anywhere',
                      cursor: selectedShape ? 'crosshair' : 'text',
                      userSelect: 'text',
                      whiteSpace: isHeader ? 'nowrap' : 'normal',
                      overflow: 'hidden',
                      textOverflow: isHeader ? 'ellipsis' : 'clip'
                    }}
                  >
                    {flowResult.page1Content || (el.type === 'HEADLINE' ? "హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి..." : (el.type === 'SUB_HEADLINE' ? "సబ్-హెడ్‌లైన్ టైప్ చేయండి..." : "ఇక్కడ మీ వార్త టైప్ చేయండి..."))}
                  </div>
                </div>
              )}

              {isSelected && activeTool === 'POINTER' && !selectedShape && (
                <div
                  onMouseDown={(e) => { e.stopPropagation(); setResizingId(el.id); }}
                  title="లాగి సైజ్ పెంచండి / తగ్గించండి"
                  style={{
                    position: 'absolute',
                    right: '-6px',
                    bottom: '-6px',
                    width: '12px',
                    height: '12px',
                    background: '#1976d2',
                    border: '2px solid #fff',
                    borderRadius: '50%',
                    cursor: 'nwse-resize',
                    zIndex: 60
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
                      }
