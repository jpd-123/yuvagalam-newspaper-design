import React from 'react';
import { handleTextFlow } from '../../utils/gridEngine';
import { calculateSingleLineFontSize, isNewsGridType } from '../../App';
import { getBoldCssValues } from './canvasFormatting';
import { getOverlappingImages } from './canvasMediaUtils';

function estimateSubHeadlineLines(text = '', width = 260, pt = 14) {
  const clean = String(text || '');
  const usableW = Math.max(80, (Number(width) || 260) - 16);
  const charW = Math.max(5.5, (Number(pt) || 14) * 0.65);
  const charsPerLine = Math.max(8, Math.floor(usableW / charW));
  const lines = clean.split('\n');
  let count = 0;
  for (const line of lines) {
    const len = line.trim().length;
    count += len === 0 ? 1 : Math.ceil(len / charsPerLine);
  }
  return Math.max(1, count);
}

function combineTextShadows(baseShadow = '', extraShadow = '') {
  const parts = [];
  if (extraShadow && extraShadow !== 'none') parts.push(extraShadow.trim());
  if (baseShadow && baseShadow !== 'none') parts.push(baseShadow.trim());
  return parts.length > 0 ? parts.join(', ') : 'none';
}

export default function CanvasElementItem({
  el, pageNumber, pageMaxW, pageMaxH, canvasElements, selectedElementId,
  selectedFont, fontSize, activeTool, selectedShape, isMobileView,
  editableRefs, setEditingId, setDraggingId, setDragOffset, setResizingId,
  onSelectElement, onUpdateElement, onDeleteElement, onImageFileChange, saveCurrentSelection
}) {
  const isSelected = selectedElementId === el.id;
  const isGrid = isNewsGridType(el.type);
  const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO';
  const isHeadline = el.type === 'HEADLINE';
  const isSubHeadline = el.type === 'SUB_HEADLINE';
  const isHeader = isHeadline || isSubHeadline;
  const isTextEditableBox = isGrid || isHeader || el.type === 'DATE_LINE';
  const overlappingImages = isGrid ? getOverlappingImages(el, canvasElements) : [];
  const isPageOne = pageNumber === 1;

  const clampedW = Math.max(60, Math.min(pageMaxW - 40, el.width || 150));

  const activePtSize =
    typeof el.fontSize === 'number'
      ? el.fontSize
      : isSelected
        ? fontSize
        : isHeadline
          ? 18
          : isSubHeadline
            ? 14
            : 12;
  const activeElFont = el.fontFamily || selectedFont;

  const subHeadlineLineCount = isSubHeadline
    ? estimateSubHeadlineLines(el.text || '', clampedW, activePtSize)
    : 1;
  const dynamicSubHeadlineH = isSubHeadline
    ? Math.max(30, subHeadlineLineCount * Math.max(18, Math.round(activePtSize * 1.35)) + 10)
    : null;

  const baseElementHeight = dynamicSubHeadlineH || el.height || (isHeadline ? 40 : 100);
  const rawClampedH = Math.max(24, Math.min(pageMaxH - 40, baseElementHeight));

  const parentGridForThis =
    !isGrid && el.parentRectId
      ? canvasElements.find((g) => g.id === el.parentRectId && isNewsGridType(g.type))
      : null;

  const rawClampedX = Math.max(20, Math.min(pageMaxW - clampedW - 20, el.x || 20));
  const clampedX = parentGridForThis
    ? Math.max(
        parentGridForThis.x + 4,
        Math.min(parentGridForThis.x + parentGridForThis.width - clampedW - 4, rawClampedX)
      )
    : rawClampedX;

  const linkedHeaders = isGrid
    ? canvasElements.filter(
        (h) =>
          (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') &&
          (h.parentRectId === el.id || Math.abs((h.x || 0) - (el.x || 0)) < 25)
      )
    : [];
  const hasLinkedHeaders = linkedHeaders.length > 0;
  const headersBottom = hasLinkedHeaders
    ? Math.max(
        ...linkedHeaders.map((h) => {
          const hPt = typeof h.fontSize === 'number' ? h.fontSize : 14;
          const hLines =
            h.type === 'SUB_HEADLINE'
              ? estimateSubHeadlineLines(h.text || '', h.width || clampedW, hPt)
              : 1;
          const hEffH =
            h.type === 'SUB_HEADLINE'
              ? Math.max(30, hLines * Math.max(18, Math.round(hPt * 1.35)) + 10)
              : h.height || 36;
          return (h.y || 0) + hEffH;
        })
      )
    : 0;

  const minPhotoTopBelowHeaders =
    isPhoto && !el.parentRectId
      ? (() => {
          const parentGrid = canvasElements.find(
            (g) =>
              isNewsGridType(g.type) &&
              clampedX >= g.x - 15 &&
              clampedX <= g.x + g.width + 15
          );
          if (!parentGrid) return 20;
          const gridHeaders = canvasElements.filter(
            (h) =>
              (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') &&
              (h.parentRectId === parentGrid.id || Math.abs((h.x || 0) - (parentGrid.x || 0)) < 25)
          );
          if (!gridHeaders.length) return 20;
          return Math.max(...gridHeaders.map((h) => (h.y || 0) + (h.height || 36))) + 6;
        })()
      : 20;

  const baseY = Math.max(20, Math.min(pageMaxH - rawClampedH - 20, el.y || 20));
  const clampedY = isPhoto ? Math.max(baseY, minPhotoTopBelowHeaders) : baseY;

  const autoExpandedHeight = (() => {
    if (!isGrid || isPageOne) return rawClampedH;
    const cols = el.type === 'DOUBLE_COL' ? 2 : 1;
    const colW = Math.max(110, (clampedW - 16 - (cols - 1) * 12) / cols);
    const charsPerLine = Math.max(14, Math.floor(colW / (activePtSize * 0.72)));
    const lines = Math.ceil((el.text || '').length / charsPerLine);
    const totalLinesPerCol = Math.max(4, Math.ceil(lines / cols) + 1);
    const neededBodyH = totalLinesPerCol * (activePtSize * 1.45) + 28;
    const headerSpace = hasLinkedHeaders ? Math.max(0, headersBottom - clampedY + 8) : 0;
    return Math.max(rawClampedH, Math.ceil(neededBodyH + headerSpace));
  })();

  const clampedH = autoExpandedHeight;
  const topOffsetForNewsText =
    isGrid && hasLinkedHeaders ? Math.max(4, Math.min(180, headersBottom - clampedY + 4)) : 4;
  const effectiveHeight =
    isGrid && hasLinkedHeaders ? Math.max(80, clampedY + clampedH - headersBottom) : clampedH;

  const elBoldCss = getBoldCssValues(
    el.boldStyle || (isHeadline ? 'EXTRA_BOLD' : isSubHeadline ? 'MEDIUM_BOLD' : 'NORMAL')
  );

  const autoHeaderShadow = isHeadline
    ? '1px 1px 2px rgba(0, 0, 0, 0.38), 0 0 1px rgba(0, 0, 0, 0.28)'
    : isSubHeadline
      ? '0 1px 1.5px rgba(0, 0, 0, 0.32)'
      : 'none';

  const effectiveTextShadow =
    el.hasTextShadow === false
      ? elBoldCss.textShadow || 'none'
      : combineTextShadows(elBoldCss.textShadow, el.textShadow || autoHeaderShadow);

  const flowResult =
    isGrid && isPageOne && el.text
      ? handleTextFlow(el.text, effectiveHeight, activePtSize, 1)
      : { page1Content: el.text };
  const currentZoom = el.photoZoom || 1;
  const currentOffsetY = el.photoOffsetY || 0;
  const computedHeight = isHeadline
    ? Math.max(36, clampedH || 40)
    : isSubHeadline
      ? Math.max(30, dynamicSubHeadlineH || clampedH || 32)
      : clampedH;
  const gridBorderStyle =
    el.type === 'DOUBLE_COL'
      ? '1px solid #888'
      : el.type === 'L_SHAPE' || el.type === 'L_SHAPE_OPP'
        ? '1px solid #666'
        : isGrid && !hasLinkedHeaders
          ? '1px dashed #bbb'
          : 'none';

  const handleGridModelSwitch = (nextType) => {
    if (!onUpdateElement) return;
    const nextWidth =
      nextType === 'SINGLE_COL'
        ? Math.max(180, Math.min(pageMaxW - 40, clampedW))
        : nextType === 'DOUBLE_COL' || nextType === 'L_SHAPE' || nextType === 'L_SHAPE_OPP'
          ? Math.max(320, Math.min(pageMaxW - 40, clampedW))
          : clampedW;
    const nextX = Math.max(20, Math.min(pageMaxW - nextWidth - 20, clampedX));
    onUpdateElement(el.id, { type: nextType, width: nextWidth, x: nextX });
  };

  const startDragAtClientPoint = (clientX, clientY, targetNode) => {
    if (onSelectElement) onSelectElement(el.id);
    setEditingId(null);
    const rect = targetNode.getBoundingClientRect();
    setDragOffset({ x: clientX - rect.left, y: clientY - rect.top });
    setDraggingId(el.id);
  };
  return (
    <div
      onMouseDown={(e) => {
        if (selectedShape) return;
        if (activeTool === 'POINTER') {
          e.stopPropagation();
          startDragAtClientPoint(e.clientX, e.clientY, e.currentTarget);
          return;
        }
        if (activeTool === 'TEXT') {
          e.stopPropagation();
          if (onSelectElement) onSelectElement(el.id);
          if (isTextEditableBox) {
            setEditingId(el.id);
            setTimeout(() => editableRefs.current[el.id]?.focus(), 10);
          }
        }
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
        if (onSelectElement) onSelectElement(el.id);
        if (activeTool === 'POINTER') setEditingId(null);
        else if (activeTool === 'TEXT' && isTextEditableBox) {
          setEditingId(el.id);
          setTimeout(() => editableRefs.current[el.id]?.focus(), 10);
        }
      }}
      style={{
        position: 'absolute',
        left: clampedX + 'px',
        top: clampedY + 'px',
        width: clampedW + 'px',
        height: computedHeight + 'px',
        minHeight: computedHeight + 'px',
        maxWidth: pageMaxW - clampedX - 20 + 'px',
        border: isSelected ? '1.5px solid #1976d2' : gridBorderStyle,
        background: isPhoto ? 'transparent' : el.bgColor || 'transparent',
        color: el.color || '#000',
        borderRadius:
          el.type === 'CIRCLE' || el.type === 'CIRCLE_PHOTO'
            ? '50%'
            : el.type === 'OVAL'
              ? '50% / 30%'
              : '0px',
        padding: '0px',
        margin: '0px',
        boxSizing: 'border-box',
        touchAction: activeTool === 'POINTER' && !selectedShape ? 'none' : 'pan-x pan-y',
        cursor: selectedShape
          ? 'crosshair'
          : activeTool === 'TEXT' && isTextEditableBox
            ? 'text'
            : activeTool === 'POINTER'
              ? 'move'
              : 'default',
        zIndex: isPhoto ? 18 : isHeader ? 8 : 4,
        overflow: !isPageOne && isGrid ? 'visible' : 'hidden',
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
              onClick={() => handleGridModelSwitch(m.key)}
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
                  onUpdateElement &&
                    onUpdateElement(el.id, {
                      type: 'CIRCLE_PHOTO',
                      width: size,
                      height: size,
                      photoZoom: el.photoZoom || 1,
                      photoOffsetY: el.photoOffsetY || 0
                    });
                }}
                style={{
                  background: el.type === 'CIRCLE_PHOTO' ? '#004d40' : '#444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '2px',
                  fontSize: '10px',
                  padding: '1px 5px',
                  cursor: 'pointer'
                }}
              >
                రౌండ్
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateElement &&
                    onUpdateElement(el.id, {
                      type: 'PICTURE',
                      width: Math.max(100, clampedW || 125),
                      height: Math.max(75, clampedH || 100)
                    });
                }}
                style={{
                  background: el.type === 'PICTURE' ? '#004d40' : '#444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '2px',
                  fontSize: '10px',
                  padding: '1px 5px',
                  cursor: 'pointer'
                }}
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
                style={{
                  width: '16px',
                  height: '16px',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  background: 'transparent'
                }}
              />
            </>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (onDeleteElement) onDeleteElement(el.id);
            }}
            style={{
              background: '#d32f2f',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '11px',
              fontWeight: 'bold',
              cursor: 'pointer',
              padding: '0 5px'
            }}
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
            onClick={() =>
              onUpdateElement && onUpdateElement(el.id, { width: Math.max(80, clampedW - 20) })
            }
            style={{
              background: '#555',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '2px 4px',
              cursor: 'pointer'
            }}
          >
            W-
          </button>
          <button
            onClick={() =>
              onUpdateElement &&
              onUpdateElement(el.id, { width: Math.min(pageMaxW - 40, clampedW + 20) })
            }
            style={{
              background: '#1976d2',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '2px 4px',
              cursor: 'pointer'
            }}
          >
            W+
          </button>
          <button
            onClick={() =>
              onUpdateElement && onUpdateElement(el.id, { height: Math.max(30, clampedH - 20) })
            }
            style={{
              background: '#555',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '2px 4px',
              cursor: 'pointer'
            }}
          >
            H-
          </button>
          <button
            onClick={() =>
              onUpdateElement &&
              onUpdateElement(el.id, { height: Math.min(pageMaxH - 40, clampedH + 20) })
            }
            style={{
              background: '#2e7d32',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '2px 4px',
              cursor: 'pointer'
            }}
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
            onClick={() =>
              onUpdateElement(el.id, {
                width: Math.max(60, clampedW - 12),
                height: Math.max(60, clampedW - 12)
              })
            }
            style={{
              background: '#444',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '1px 5px',
              cursor: 'pointer'
            }}
          >
            సైజ్-
          </button>
          <button
            onClick={() =>
              onUpdateElement(el.id, {
                width: Math.min(320, clampedW + 12),
                height: Math.min(320, clampedW + 12)
              })
            }
            style={{
              background: '#444',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '1px 5px',
              cursor: 'pointer'
            }}
          >
            సైజ్+
          </button>
          <button
            onClick={() =>
              onUpdateElement(el.id, { photoZoom: Math.max(1, +(currentZoom - 0.2).toFixed(1)) })
            }
            style={{
              background: '#1976d2',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '1px 5px',
              cursor: 'pointer'
            }}
          >
            🔍-
          </button>
          <button
            onClick={() =>
              onUpdateElement(el.id, { photoZoom: Math.min(3, +(currentZoom + 0.2).toFixed(1)) })
            }
            style={{
              background: '#1976d2',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '1px 5px',
              cursor: 'pointer'
            }}
          >
            🔍+
          </button>
          <button
            onClick={() => onUpdateElement(el.id, { photoOffsetY: currentOffsetY - 6 })}
            style={{
              background: '#555',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '1px 5px',
              cursor: 'pointer'
            }}
          >
            ▲
          </button>
          <button
            onClick={() => onUpdateElement(el.id, { photoOffsetY: currentOffsetY + 6 })}
            style={{
              background: '#555',
              color: '#fff',
              border: 'none',
              borderRadius: '2px',
              fontSize: '10px',
              padding: '1px 5px',
              cursor: 'pointer'
            }}
          >
            ▼
          </button>
        </div>
      )}
            
      {isPhoto && (
        <div
          style={{
            width: '100%',
            height: '100%',
            margin: 0,
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            overflow: 'hidden',
            borderRadius: el.type === 'CIRCLE_PHOTO' ? '50%' : '0px',
            background: '#f5f5f5'
          }}
        >
          {!el.imageUrl ? (
            <label
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                margin: 0,
                padding: 0
              }}
            >
              <input
                type="file"
                accept="image/*"
                onChange={(e) => onImageFileChange(e, el)}
                style={{ display: 'none' }}
              />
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
                transform:
                  el.type === 'CIRCLE_PHOTO'
                    ? 'scale(' + currentZoom + ') translateY(' + currentOffsetY + 'px)'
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
            padding: isHeader ? '2px 5px' : topOffsetForNewsText + 'px 6px 4px 6px',
            boxSizing: 'border-box',
            textAlign: el.textAlign || (isGrid ? 'justify' : 'left'),
            textJustify: 'inter-word',
            lineHeight: isHeader ? '1.35' : '1.4',
            overflow: !isPageOne && isGrid ? 'visible' : 'hidden'
          }}
        >
          {overlappingImages.map((imgEl) => {
            const relLeft = imgEl.x - clampedX;
            const isRightSide = relLeft > clampedW / 2;
            const floatSide =
              el.type === 'L_SHAPE'
                ? 'left'
                : el.type === 'L_SHAPE_OPP'
                  ? 'right'
                  : isRightSide
                    ? 'right'
                    : 'left';
            const isCircle = imgEl.type === 'CIRCLE_PHOTO';
            const wrapW = Math.min(imgEl.width, clampedW * 0.65);
            const wrapH = Math.min(imgEl.height, effectiveHeight * 0.8);
            return (
              <div
                key={'wrap-' + imgEl.id}
                style={{
                  float: floatSide,
                  margin: 0,
                  padding: 0,
                  width: wrapW + 'px',
                  height: wrapH + 'px',
                  shapeOutside: isCircle ? 'circle(50%)' : 'inset(0px)',
                  shapeMargin: '0px',
                  pointerEvents: 'none'
                }}
              />
            );
          })}
          <div
            ref={(node) => {
              editableRefs.current[el.id] = node;
            }}
            contentEditable={!selectedShape && activeTool === 'TEXT'}
            suppressContentEditableWarning={true}
            onMouseDown={(e) => {
              if (selectedShape || activeTool !== 'TEXT') return;
              e.stopPropagation();
              if (onSelectElement) onSelectElement(el.id);
              setEditingId(el.id);
            }}
            onClick={(e) => {
              if (selectedShape || activeTool !== 'TEXT') return;
              e.stopPropagation();
              if (onSelectElement) onSelectElement(el.id);
              setEditingId(el.id);
              saveCurrentSelection();
              e.currentTarget.focus();
            }}
            onPaste={(e) => {
              const pastedText =
                (e.clipboardData || window.clipboardData).getData('text/plain') || '';
              if (el.singleLine || isHeadline) {
                e.preventDefault();
                const cleanSingleLine = pastedText.replace(/\s+/g, ' ').trim();
                e.currentTarget.innerText = cleanSingleLine;
                const autoSize = calculateSingleLineFontSize(
                  cleanSingleLine,
                  clampedW,
                  isSubHeadline
                );
                e.currentTarget.style.fontSize = autoSize + 'pt';
                if (onUpdateElement) {
                  const patch = {
                    text: cleanSingleLine,
                    fontSize: autoSize,
                    manualFontSize: false
                  };
                  if (isSubHeadline) {
                    const lines = estimateSubHeadlineLines(cleanSingleLine, clampedW, autoSize);
                    patch.height = Math.max(
                      30,
                      lines * Math.max(18, Math.round(autoSize * 1.35)) + 10
                    );
                  }
                  onUpdateElement(el.id, patch);
                }
              } else if (isSubHeadline) {
                e.preventDefault();
                const cleanMulti = pastedText.replace(/\r\n/g, '\n').trim();
                e.currentTarget.innerText = cleanMulti;
                const nextH = Math.max(
                  30,
                  estimateSubHeadlineLines(cleanMulti, clampedW, activePtSize) *
                    Math.max(18, Math.round(activePtSize * 1.35)) +
                    10
                );
                if (onUpdateElement) {
                  onUpdateElement(el.id, { text: cleanMulti, height: nextH });
                }
              }
            }}
            onInput={(e) => {
              const currentText = e.currentTarget.innerText || '';
              if (el.singleLine) {
                const autoSize = calculateSingleLineFontSize(
                  currentText,
                  clampedW,
                  isSubHeadline
                );
                e.currentTarget.style.fontSize = autoSize + 'pt';
              }
              if (isSubHeadline && onUpdateElement) {
                const nextH = Math.max(
                  30,
                  estimateSubHeadlineLines(currentText, clampedW, activePtSize) *
                    Math.max(18, Math.round(activePtSize * 1.35)) +
                    10
                );
                if (nextH !== el.height) {
                  onUpdateElement(el.id, { height: nextH });
                }
              }
            }}
            onMouseUp={() => saveCurrentSelection()}
            onKeyUp={() => saveCurrentSelection()}
            onBlur={(e) => {
              saveCurrentSelection();
              const nextVal = e.currentTarget.innerText;
              if (onUpdateElement && typeof nextVal === 'string') {
                const patch = { text: nextVal };
                if (isSubHeadline) {
                  patch.height = Math.max(
                    30,
                    estimateSubHeadlineLines(nextVal, clampedW, activePtSize) *
                      Math.max(18, Math.round(activePtSize * 1.35)) +
                      10
                  );
                }
                onUpdateElement(el.id, patch);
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
              fontSize: activePtSize + 'pt',
              color: el.color || '#000',
              fontWeight: elBoldCss.fontWeight,
              WebkitTextStroke: elBoldCss.webkitTextStroke,
              textShadow: effectiveTextShadow,
              textDecoration: el.underline ? 'underline' : 'none',
              textAlign: el.textAlign || (isGrid ? 'justify' : 'left'),
              textJustify: 'inter-word',
              columnCount: el.type === 'DOUBLE_COL' ? 2 : 1,
              columnGap: el.type === 'DOUBLE_COL' ? '12px' : '0px',
              lineHeight: isHeader ? '1.35' : '1.4',
              wordBreak: 'normal',
              overflowWrap: 'break-word',
              cursor: selectedShape
                ? 'crosshair'
                : activeTool === 'TEXT'
                  ? 'text'
                  : 'move',
              userSelect: activeTool === 'TEXT' ? 'text' : 'none',
              whiteSpace: isSubHeadline ? 'pre-line' : isHeader ? 'nowrap' : 'normal',
              overflow: !isPageOne && isGrid ? 'visible' : 'hidden',
              textOverflow: isHeadline ? 'ellipsis' : 'clip'
            }}
          >
            {flowResult.page1Content ||
              (isHeadline
                ? 'హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...'
                : isSubHeadline
                  ? 'సబ్-హెడ్‌లైన్ టైప్ చేయండి...'
                  : el.type === 'DATE_LINE'
                    ? new Date().toLocaleDateString('te-IN')
                    : 'ఇక్కడ మీ వార్త టైప్ చేయండి...')}
          </div>
        </div>
      )}

      {isSelected && activeTool === 'POINTER' && !selectedShape && (
        <div
          onMouseDown={(e) => {
            e.stopPropagation();
            setResizingId(el.id);
          }}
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
}
