import React from 'react';
import { isNewsGridType, calculateSingleLineFontSize } from '../../utils/appLayoutHelpers';

function estimateSubHeadlineLines(text = '', width = 300, pt = 14) {
  const clean = String(text || '');
  const usableW = Math.max(70, (Number(width) || 300) - 14);
  const charsPerLine = Math.max(6, Math.floor(usableW / Math.max(5.5, (Number(pt) || 14) * 0.65)));
  let total = 0;
  for (const para of clean.split('\n')) {
    const len = para.trim().length;
    total += len === 0 ? 1 : Math.ceil(len / charsPerLine);
  }
  return Math.max(1, total);
}

function getBoldCssValues(boldStyle = 'NORMAL') {
  if (boldStyle === 'EXTRA_BOLD') {
    return { fontWeight: 900, webkitTextStroke: '0.4px currentColor', textShadow: '0 0 1px rgba(0,0,0,0.35)' };
  }
  if (boldStyle === 'MEDIUM_BOLD') {
    return { fontWeight: 700, webkitTextStroke: '0.2px currentColor', textShadow: 'none' };
  }
  return { fontWeight: 400, webkitTextStroke: '0px', textShadow: 'none' };
}

function combineTextShadows(a = 'none', b = 'none') {
  const parts = [a, b].filter((s) => s && s !== 'none');
  return parts.length ? parts.join(', ') : 'none';
}

function handleTextFlow(text = '', height = 180, pt = 9, pageNum = 1) {
  if (pageNum !== 1) return { page1Content: text };
  return { page1Content: text };
}

export default function CanvasElementItem({
  el, pageNumber = 1, pageMaxW = 820, pageMaxH = 1160, canvasElements = [],
  selectedElementId, selectedFont = 'Gidugu', fontSize = 12, activeTool = 'POINTER',
  selectedShape = null, isMobileView = false, editableRefs, setEditingId,
  setDraggingId, setDragOffset, setResizingId, onSelectElement,
  onUpdateElement, onDeleteElement, saveCurrentSelection, onImageFileChange
}) {
  if (!el) return null;

  const isSelected = selectedElementId === el.id;
  const isPageOne = Number(pageNumber) === 1;
  const isHeadline = el.type === 'HEADLINE';
  const isSubHeadline = el.type === 'SUB_HEADLINE';
  const isHeader = isHeadline || isSubHeadline || el.type === 'DATE_LINE';
  const isGrid = isNewsGridType(el.type);
  const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO' || Boolean(el.isAutoMasthead);
  const isDivider = el.type === 'DIVIDER';
  const isTextEditableBox = !isPhoto && !isDivider;

  const marginLock = isDivider ? 16 : 28;
  const clampedX = Math.max(marginLock, Math.min(pageMaxW - 60, el.x || 28));
  const clampedY = Math.max(10, Math.min(pageMaxH - 30, el.y || 20));
  const rawClampedW = Math.max(40, Math.min(pageMaxW - clampedX - marginLock, el.width || 240));
  const rawClampedH = Math.max(20, Math.min(pageMaxH - clampedY - 16, el.height || 120));

  const activeElFont = el.fontFamily || selectedFont;
  const activePtSize = typeof el.fontSize === 'number' ? el.fontSize : fontSize;

  const linkedHeaders = isGrid
    ? canvasElements.filter((h) => (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') && (h.parentRectId === el.id || (Math.abs((h.x || 0) - clampedX) < 35 && (h.y || 0) >= clampedY - 10 && (h.y || 0) <= clampedY + rawClampedH)))
    : [];
  const hasLinkedHeaders = linkedHeaders.length > 0;
  const headersBottom = hasLinkedHeaders
    ? Math.max(...linkedHeaders.map((h) => (h.y || clampedY) + (h.height || 36)))
    : clampedY;

  const dynamicSubHeadlineH = isSubHeadline && !el.singleLine
    ? Math.max(30, estimateSubHeadlineLines(el.text || '', rawClampedW, activePtSize) * Math.max(18, Math.round(activePtSize * 1.35)) + 10)
    : rawClampedH;

  const autoExpandedHeight = (() => {
    if (el.manualHeightLocked) return rawClampedH;
    if (!isGrid || !String(el.text || '').trim()) return rawClampedH;
    const cols = el.type === 'DOUBLE_COL' ? 2 : 1;
    const lines = estimateSubHeadlineLines(el.text || '', rawClampedW / cols, activePtSize);
    const totalLinesPerCol = Math.max(4, Math.ceil(lines / cols) + 1);
    const neededBodyH = totalLinesPerCol * (activePtSize * 1.45) + 28;
    const headerSpace = hasLinkedHeaders ? Math.max(0, headersBottom - clampedY + 8) : 0;
    return Math.max(rawClampedH, Math.ceil(neededBodyH + headerSpace));
  })();

  const clampedW = rawClampedW;
  const clampedH = autoExpandedHeight;
  const topOffsetForNewsText = isGrid && hasLinkedHeaders ? Math.max(4, Math.min(180, headersBottom - clampedY + 4)) : 4;
  const effectiveHeight = isGrid && hasLinkedHeaders ? Math.max(80, clampedY + clampedH - headersBottom) : clampedH;
  const elBoldCss = getBoldCssValues(
    el.boldStyle || (isHeadline ? 'EXTRA_BOLD' : isSubHeadline ? 'MEDIUM_BOLD' : 'NORMAL')
  );

  const autoHeaderShadow = isHeadline
    ? '1px 1px 2px rgba(0, 0, 0, 0.38), 0 0 1px rgba(0, 0, 0, 0.28)'
    : isSubHeadline ? '0 1px 1.5px rgba(0, 0, 0, 0.32)' : 'none';

  const effectiveTextShadow = el.hasTextShadow === false
    ? elBoldCss.textShadow || 'none'
    : combineTextShadows(elBoldCss.textShadow, el.textShadow || autoHeaderShadow);

  const flowResult = isGrid && isPageOne && el.text
    ? handleTextFlow(el.text, effectiveHeight, activePtSize, 1)
    : { page1Content: el.text };

  const currentZoom = el.photoZoom || 1;
  const currentOffsetY = el.photoOffsetY || 0;
  const computedHeight = isHeadline
    ? Math.max(36, clampedH || 40)
    : isSubHeadline ? Math.max(30, dynamicSubHeadlineH || clampedH || 32) : clampedH;

  const gridBorderStyle = el.type === 'DOUBLE_COL'
    ? '1px solid #888'
    : (el.type === 'L_SHAPE' || el.type === 'L_SHAPE_OPP')
      ? '1px solid #666'
      : (isGrid && !hasLinkedHeaders ? '1px dashed #bbb' : 'none');

  const startDragAtClientPoint = (clientX, clientY, targetNode) => {
    if (typeof window !== 'undefined') window.__lastPointerClient = { x: clientX, y: clientY };
    if (onSelectElement) onSelectElement(el.id);
    setEditingId && setEditingId(null);
    if (targetNode) {
      const rect = targetNode.getBoundingClientRect();
      setDragOffset && setDragOffset({ x: clientX - rect.left, y: clientY - rect.top });
    }
    setDraggingId && setDraggingId(el.id);
  };

  if (isDivider) {
    if (el.hideOnPdfExport && el.isPrintingPdf) return null;
    const isTwinGuide = Boolean(el.isGuideLine);
    return (
      <div
        onMouseDown={(e) => {
          if (!selectedShape && activeTool === 'POINTER') {
            e.stopPropagation();
            startDragAtClientPoint(e.clientX, e.clientY, e.currentTarget);
          }
        }}
        onClick={(e) => {
          if (!selectedShape) {
            e.stopPropagation();
            onSelectElement && onSelectElement(el.id);
          }
        }}
        style={{
          position: 'absolute',
          left: clampedX + 'px',
          top: clampedY + 'px',
          width: isTwinGuide ? '7px' : Math.max(1, clampedW) + 'px',
          height: Math.max(2, clampedH) + 'px',
          display: 'flex',
          justifyContent: 'space-between',
          background: isTwinGuide ? 'transparent' : (el.color || '#1565c0'),
          outline: isSelected ? '1.5px solid #ff9f43' : 'none',
          cursor: 'move',
          pointerEvents: isTwinGuide ? 'none' : 'auto',
          zIndex: el.isGuideLine ? 2 : 6
        }}
      >
        {isTwinGuide && (
          <>
            <span style={{ width: '1px', height: '100%', background: '#90a4ae', display: 'block' }} />
            <span style={{ width: '1px', height: '100%', background: '#90a4ae', display: 'block' }} />
          </>
        )}
      </div>
    );
  }

  const overlappingImages = isGrid
    ? canvasElements.filter((other) => (other.type === 'PICTURE' || other.type === 'CIRCLE_PHOTO') && !other.isAutoMasthead && other.id !== el.id && (other.x || 0) < clampedX + clampedW && (other.x || 0) + (other.width || 0) > clampedX && (other.y || 0) < clampedY + clampedH && (other.y || 0) + (other.height || 0) > clampedY)
    : [];

  const imgSrc = el.imageUrl || el.src || '';

  return (
import React from 'react';
import { isNewsGridType, calculateSingleLineFontSize } from '../../utils/appLayoutHelpers';

function estimateSubHeadlineLines(text = '', width = 300, pt = 14) {
  const clean = String(text || '');
  const usableW = Math.max(70, (Number(width) || 300) - 14);
  const charsPerLine = Math.max(6, Math.floor(usableW / Math.max(5.5, (Number(pt) || 14) * 0.65)));
  let total = 0;
  for (const para of clean.split('\n')) {
    const len = para.trim().length;
    total += len === 0 ? 1 : Math.ceil(len / charsPerLine);
  }
  return Math.max(1, total);
}

function getBoldCssValues(boldStyle = 'NORMAL') {
  if (boldStyle === 'EXTRA_BOLD') {
    return { fontWeight: 900, webkitTextStroke: '0.4px currentColor', textShadow: '0 0 1px rgba(0,0,0,0.35)' };
  }
  if (boldStyle === 'MEDIUM_BOLD') {
    return { fontWeight: 700, webkitTextStroke: '0.2px currentColor', textShadow: 'none' };
  }
  return { fontWeight: 400, webkitTextStroke: '0px', textShadow: 'none' };
}

function combineTextShadows(a = 'none', b = 'none') {
  const parts = [a, b].filter((s) => s && s !== 'none');
  return parts.length ? parts.join(', ') : 'none';
}

function handleTextFlow(text = '', height = 180, pt = 9, pageNum = 1) {
  if (pageNum !== 1) return { page1Content: text };
  return { page1Content: text };
}

export default function CanvasElementItem({
  el, pageNumber = 1, pageMaxW = 820, pageMaxH = 1160, canvasElements = [],
  selectedElementId, selectedFont = 'Gidugu', fontSize = 12, activeTool = 'POINTER',
  selectedShape = null, isMobileView = false, editableRefs, setEditingId,
  setDraggingId, setDragOffset, setResizingId, onSelectElement,
  onUpdateElement, onDeleteElement, saveCurrentSelection, onImageFileChange
}) {
  if (!el) return null;

  const isSelected = selectedElementId === el.id;
  const isPageOne = Number(pageNumber) === 1;
  const isHeadline = el.type === 'HEADLINE';
  const isSubHeadline = el.type === 'SUB_HEADLINE';
  const isHeader = isHeadline || isSubHeadline || el.type === 'DATE_LINE';
  const isGrid = isNewsGridType(el.type);
  const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO' || Boolean(el.isAutoMasthead);
  const isDivider = el.type === 'DIVIDER';
  const isPageFrame = Boolean(el.isAutoPageFrame);
  const isTextEditableBox = !isPhoto && !isDivider && !isPageFrame;

  const marginLock = isDivider || isPageFrame ? 16 : 28;
  const clampedX = Math.max(marginLock, Math.min(pageMaxW - 60, el.x || 28));
  const clampedY = Math.max(6, Math.min(pageMaxH - 20, el.y || 20));
  const rawClampedW = Math.max(40, Math.min(pageMaxW - clampedX - marginLock, el.width || 240));
  const rawClampedH = Math.max(20, Math.min(pageMaxH - clampedY - 12, el.height || 120));

  const activeElFont = el.fontFamily || selectedFont;
  const activePtSize = typeof el.fontSize === 'number' ? el.fontSize : fontSize;

  const linkedHeaders = isGrid
    ? canvasElements.filter((h) => (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') && (h.parentRectId === el.id || (Math.abs((h.x || 0) - clampedX) < 35 && (h.y || 0) >= clampedY - 10 && (h.y || 0) <= clampedY + rawClampedH)))
    : [];
  const hasLinkedHeaders = linkedHeaders.length > 0;
  const headersBottom = hasLinkedHeaders
    ? Math.max(...linkedHeaders.map((h) => (h.y || clampedY) + (h.height || 36)))
    : clampedY;

  const dynamicSubHeadlineH = isSubHeadline && !el.singleLine
    ? Math.max(30, estimateSubHeadlineLines(el.text || '', rawClampedW, activePtSize) * Math.max(18, Math.round(activePtSize * 1.35)) + 10)
    : rawClampedH;

  const autoExpandedHeight = (() => {
    if (el.manualHeightLocked) return rawClampedH;
    if (!isGrid || !String(el.text || '').trim()) return rawClampedH;
    const cols = el.type === 'DOUBLE_COL' ? 2 : 1;
    const lines = estimateSubHeadlineLines(el.text || '', rawClampedW / cols, activePtSize);
    const totalLinesPerCol = Math.max(4, Math.ceil(lines / cols) + 1);
    const neededBodyH = totalLinesPerCol * (activePtSize * 1.45) + 28;
    const headerSpace = hasLinkedHeaders ? Math.max(0, headersBottom - clampedY + 8) : 0;
    return Math.max(rawClampedH, Math.ceil(neededBodyH + headerSpace));
  })();

  const clampedW = rawClampedW;
  const clampedH = autoExpandedHeight;
  const topOffsetForNewsText = isGrid && hasLinkedHeaders ? Math.max(4, Math.min(180, headersBottom - clampedY + 4)) : 4;
  const effectiveHeight = isGrid && hasLinkedHeaders ? Math.max(80, clampedY + clampedH - headersBottom) : clampedH;
  const elBoldCss = getBoldCssValues(
    el.boldStyle || (isHeadline ? 'EXTRA_BOLD' : isSubHeadline ? 'MEDIUM_BOLD' : 'NORMAL')
  );

  const autoHeaderShadow = isHeadline
    ? '1px 1px 2px rgba(0, 0, 0, 0.38), 0 0 1px rgba(0, 0, 0, 0.28)'
    : isSubHeadline ? '0 1px 1.5px rgba(0, 0, 0, 0.32)' : 'none';

  const effectiveTextShadow = el.hasTextShadow === false
    ? elBoldCss.textShadow || 'none'
    : combineTextShadows(elBoldCss.textShadow, el.textShadow || autoHeaderShadow);

  const flowResult = isGrid && isPageOne && el.text
    ? handleTextFlow(el.text, effectiveHeight, activePtSize, 1)
    : { page1Content: el.text };

  const currentZoom = el.photoZoom || 1;
  const currentOffsetY = el.photoOffsetY || 0;
  const computedHeight = isHeadline
    ? Math.max(36, clampedH || 40)
    : isSubHeadline ? Math.max(30, dynamicSubHeadlineH || clampedH || 32) : clampedH;

  const gridBorderStyle = el.type === 'DOUBLE_COL'
    ? '1px solid #888'
    : (el.type === 'L_SHAPE' || el.type === 'L_SHAPE_OPP')
      ? '1px solid #666'
      : (isGrid && !hasLinkedHeaders ? '1px dashed #bbb' : 'none');

  const startDragAtClientPoint = (clientX, clientY, targetNode) => {
    if (typeof window !== 'undefined') window.__lastPointerClient = { x: clientX, y: clientY };
    if (onSelectElement) onSelectElement(el.id);
    setEditingId && setEditingId(null);
    if (targetNode) {
      const rect = targetNode.getBoundingClientRect();
      setDragOffset && setDragOffset({ x: clientX - rect.left, y: clientY - rect.top });
    }
    setDraggingId && setDraggingId(el.id);
  };

  // సింగిల్ పేజీ బోర్డర్ ఫ్రేమ్ (ఎప్పుడూ 1px సింగిల్ గీతగా, క్లిక్/డ్రాగ్ అడ్డుకోకుండా)
  if (isPageFrame) {
    if (el.hideOnPdfExport && el.isPrintingPdf) return null;
    const frameBorderW = Math.max(1, Number(el.borderWidth) || 1);
    return (
      <div
        style={{
          position: 'absolute',
          left: clampedX + 'px',
          top: clampedY + 'px',
          width: Math.max(1, clampedW) + 'px',
          height: Math.max(1, clampedH) + 'px',
          border: `${frameBorderW}px solid ${el.color || '#455a64'}`,
          background: 'transparent',
          boxSizing: 'border-box',
          pointerEvents: 'none',
          zIndex: 3
        }}
      />
    );
  }

  if (isDivider) {
    if (el.hideOnPdfExport && el.isPrintingPdf) return null;
    const isTwinGuide = Boolean(el.isAutoVerticalDivider || el.isGuideLine);
    return (
      <div
        onMouseDown={(e) => {
          if (!selectedShape && activeTool === 'POINTER') {
            e.stopPropagation();
            startDragAtClientPoint(e.clientX, e.clientY, e.currentTarget);
          }
        }}
        onClick={(e) => {
          if (!selectedShape) {
            e.stopPropagation();
            onSelectElement && onSelectElement(el.id);
          }
        }}
        style={{
          position: 'absolute',
          left: clampedX + 'px',
          top: clampedY + 'px',
          width: isTwinGuide ? '7px' : Math.max(1, clampedW) + 'px',
          height: Math.max(2, clampedH) + 'px',
          display: 'flex',
          justifyContent: 'space-between',
          background: isTwinGuide ? 'transparent' : (el.color || '#1565c0'),
          outline: isSelected ? '1.5px solid #ff9f43' : 'none',
          cursor: 'move',
          pointerEvents: isTwinGuide ? 'none' : 'auto',
          zIndex: el.isGuideLine ? 2 : 6
        }}
      >
        {isTwinGuide && (
          <>
            <span style={{ width: '1px', height: '100%', background: '#90a4ae', display: 'block' }} />
            <span style={{ width: '1px', height: '100%', background: '#90a4ae', display: 'block' }} />
          </>
        )}
      </div>
    );
  }

  const overlappingImages = isGrid
    ? canvasElements.filter((other) => (other.type === 'PICTURE' || other.type === 'CIRCLE_PHOTO') && !other.isAutoMasthead && other.id !== el.id && (other.x || 0) < clampedX + clampedW && (other.x || 0) + (other.width || 0) > clampedX && (other.y || 0) < clampedY + clampedH && (other.y || 0) + (other.height || 0) > clampedY)
    : [];

  const imgSrc = el.imageUrl || el.src || '';

  return (
    <div
      onMouseDown={(e) => {
        if (selectedShape) return;
        if (activeTool === 'POINTER') { e.stopPropagation(); startDragAtClientPoint(e.clientX, e.clientY, e.currentTarget); return; }
        if (activeTool === 'TEXT') { e.stopPropagation(); onSelectElement && onSelectElement(el.id); if (isTextEditableBox) { setEditingId && setEditingId(el.id); setTimeout(() => editableRefs?.current?.[el.id]?.focus(), 10); } }
      }}
      onTouchStart={(e) => {
        if (selectedShape || activeTool !== 'POINTER') return;
        const touch = e.touches?.[0];
        if (!touch) return;
        e.stopPropagation();
        startDragAtClientPoint(touch.clientX, touch.clientY, e.currentTarget);
      }}
      onClick={(e) => {
        if (selectedShape) return;
        e.stopPropagation();
        onSelectElement && onSelectElement(el.id);
        if (activeTool === 'POINTER') setEditingId && setEditingId(null);
        else if (activeTool === 'TEXT' && isTextEditableBox) { setEditingId && setEditingId(el.id); setTimeout(() => editableRefs?.current?.[el.id]?.focus(), 10); }
      }}
      style={{
        position: 'absolute', left: clampedX + 'px', top: clampedY + 'px', width: clampedW + 'px',
        height: computedHeight + 'px', minHeight: computedHeight + 'px', maxWidth: (pageMaxW - clampedX - marginLock) + 'px',
        border: isSelected ? '1.5px solid #1976d2' : gridBorderStyle,
        background: isPhoto ? (el.isAutoMasthead ? '#ffffff' : 'transparent') : (el.bgColor || 'transparent'),
        color: el.color || '#000',
        borderRadius: (el.type === 'CIRCLE' || el.type === 'CIRCLE_PHOTO') ? '50%' : (el.type === 'OVAL' ? '50% / 30%' : '0px'),
        padding: '0px', margin: '0px', boxSizing: 'border-box',
        touchAction: activeTool === 'POINTER' && !selectedShape ? 'none' : 'pan-x pan-y',
        cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' && isTextEditableBox ? 'text' : (activeTool === 'POINTER' ? 'move' : 'default')),
        zIndex: el.isAutoMasthead ? 25 : (isPhoto ? 18 : (isHeader ? 8 : 4)),
        overflow: (!isPageOne && isGrid) ? 'visible' : 'hidden', userSelect: 'text'
      }}
    >
      {isPhoto ? (
        <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={el.alt || 'లోగో'}
              style={{
                width: '100%',
                height: '100%',
                objectFit: el.objectFit || (el.isAutoMasthead ? 'contain' : 'cover'),
                objectPosition: 'center',
                transform: el.isAutoMasthead ? 'none' : `scale(${currentZoom}) translateY(${currentOffsetY}px)`,
                display: 'block',
                pointerEvents: 'none'
              }}
            />
          ) : (
            <span style={{ fontSize: '11px', color: '#888' }}>ఫోటో / లోగో</span>
          )}
          {onImageFileChange && !el.isAutoMasthead && (
            <label onClick={(e) => e.stopPropagation()} style={{ position: 'absolute', bottom: '2px', right: '2px', background: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: '9px', padding: '1px 4px', borderRadius: '2px', cursor: 'pointer' }}>
              📷 <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => e.target.files?.[0] && onImageFileChange(e, el)} />
            </label>
          )}
        </div>
      ) : (
        <div style={{ height: '100%', maxWidth: '100%', position: 'relative', padding: isHeader ? '2px 5px' : topOffsetForNewsText + 'px 6px 4px 6px', boxSizing: 'border-box', textAlign: el.textAlign || (isGrid ? 'justify' : 'left'), textJustify: 'inter-word', lineHeight: isHeader ? '1.35' : '1.4', overflow: (!isPageOne && isGrid) ? 'visible' : 'hidden' }}>
          {overlappingImages.map((imgEl) => {
            const relLeft = (imgEl.x || 0) - clampedX;
            const floatSide = el.type === 'L_SHAPE' ? 'left' : (el.type === 'L_SHAPE_OPP' ? 'right' : (relLeft > clampedW / 2 ? 'right' : 'left'));
            return <div key={'wrap-' + imgEl.id} style={{ float: floatSide, width: Math.min(imgEl.width || 120, clampedW * 0.65) + 'px', height: Math.min(imgEl.height || 100, effectiveHeight * 0.8) + 'px', pointerEvents: 'none' }} />;
          })}
          <div
            ref={(node) => { if (editableRefs) editableRefs.current[el.id] = node; }}
            contentEditable={!selectedShape && activeTool === 'TEXT'}
            suppressContentEditableWarning={true}
            onMouseDown={(e) => { if (!selectedShape && activeTool === 'TEXT') { e.stopPropagation(); onSelectElement && onSelectElement(el.id); setEditingId && setEditingId(el.id); } }}
            onClick={(e) => { if (!selectedShape && activeTool === 'TEXT') { e.stopPropagation(); onSelectElement && onSelectElement(el.id); setEditingId && setEditingId(el.id); saveCurrentSelection && saveCurrentSelection(); e.currentTarget.focus(); } }}
            onPaste={(e) => {
              const pastedText = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
              if (el.singleLine || isHeadline) {
                e.preventDefault();
                const cleanSingleLine = pastedText.replace(/\s+/g, ' ').trim();
                e.currentTarget.innerText = cleanSingleLine;
                const autoSize = calculateSingleLineFontSize(cleanSingleLine, clampedW, isSubHeadline);
                e.currentTarget.style.fontSize = autoSize + 'pt';
                onUpdateElement && onUpdateElement(el.id, { text: cleanSingleLine, fontSize: autoSize, manualFontSize: false });
              }
            }}
            onInput={(e) => {
              const currentText = e.currentTarget.innerText || '';
              if (el.singleLine) {
                const autoSize = calculateSingleLineFontSize(currentText, clampedW, isSubHeadline);
                e.currentTarget.style.fontSize = autoSize + 'pt';
              }
              if (isSubHeadline && onUpdateElement && !el.manualHeightLocked) {
                const nextH = Math.max(30, estimateSubHeadlineLines(currentText, clampedW, activePtSize) * Math.max(18, Math.round(activePtSize * 1.35)) + 10);
                if (nextH !== el.height) onUpdateElement(el.id, { height: nextH });
              }
            }}
            onMouseUp={() => saveCurrentSelection && saveCurrentSelection()}
            onKeyUp={() => saveCurrentSelection && saveCurrentSelection()}
            onBlur={(e) => {
              saveCurrentSelection && saveCurrentSelection();
              const nextVal = e.currentTarget.innerText;
              if (onUpdateElement && typeof nextVal === 'string') {
                const patch = { text: nextVal };
                if (isSubHeadline && !el.manualHeightLocked) {
                  patch.height = Math.max(30, estimateSubHeadlineLines(nextVal, clampedW, activePtSize) * Math.max(18, Math.round(activePtSize * 1.35)) + 10);
                }
                onUpdateElement(el.id, patch);
              }
            }}
            style={{
              width: '100%', maxWidth: '100%', minHeight: '100%', margin: 0, padding: '1px 0', outline: 'none',
              caretColor: '#000000', fontFamily: activeElFont, fontSize: activePtSize + 'pt', color: el.color || '#000',
              fontWeight: elBoldCss.fontWeight, WebkitTextStroke: elBoldCss.webkitTextStroke, textShadow: effectiveTextShadow,
              textDecoration: el.underline ? 'underline' : 'none', textAlign: el.textAlign || (isGrid ? 'justify' : 'left'),
              textJustify: 'inter-word', columnCount: el.type === 'DOUBLE_COL' ? 2 : 1, columnGap: el.type === 'DOUBLE_COL' ? '12px' : '0px',
              lineHeight: isHeader ? '1.35' : '1.4', wordBreak: 'normal', overflowWrap: 'break-word',
              cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' ? 'text' : 'move'),
              userSelect: activeTool === 'TEXT' ? 'text' : 'none',
              whiteSpace: el.whiteSpace || (isSubHeadline ? 'pre-line' : (isHeader ? 'nowrap' : 'normal')),
              overflow: (!isPageOne && isGrid) ? 'visible' : 'hidden', textOverflow: isHeadline ? 'ellipsis' : 'clip'
            }}
          >
            {flowResult.page1Content || (isHeadline ? 'హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...' : isSubHeadline ? 'సబ్-హెడ్‌లైన్ టైప్ చేయండి...' : el.type === 'DATE_LINE' ? new Date().toLocaleDateString('te-IN') : 'ఇక్కడ మీ వార్త టైప్ చేయండి...')}
          </div>
        </div>
      )}
    </div>
  );
}
