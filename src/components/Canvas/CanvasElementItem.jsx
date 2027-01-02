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
  if (boldStyle === 'EXTRA_BOLD') return { fontWeight: 900, webkitTextStroke: '0.4px currentColor', textShadow: '0 0 1px rgba(0,0,0,0.35)' };
  if (boldStyle === 'MEDIUM_BOLD') return { fontWeight: 700, webkitTextStroke: '0.2px currentColor', textShadow: 'none' };
  return { fontWeight: 400, webkitTextStroke: '0px', textShadow: 'none' };
}

function combineTextShadows(a = 'none', b = 'none') {
  const parts = [a, b].filter((s) => s && s !== 'none');
  return parts.length ? parts.join(', ') : 'none';
}

export default function CanvasElementItem({
  el, pageNumber = 1, pageMaxW = 820, pageMaxH = 1160,
  selectedElementId, selectedFont = 'Gidugu', fontSize = 12, activeTool = 'POINTER',
  selectedShape = null, editableRefs, setEditingId, setDraggingId, setDragOffset,
  onSelectElement, onUpdateElement, saveCurrentSelection, onImageFileChange
}) {
  if (!el || isNewsGridType(el.type)) return null;

  const isSelected = selectedElementId === el.id;
  const isPageOne = Number(pageNumber) === 1;
  const isHeadline = el.type === 'HEADLINE';
  const isSubHeadline = el.type === 'SUB_HEADLINE';
  const isHeader = isHeadline || isSubHeadline || el.type === 'DATE_LINE';
  const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO' || Boolean(el.isAutoMasthead);
  const isDivider = el.type === 'DIVIDER';
  const isPageFrame = Boolean(el.isAutoPageFrame);
  const isFooterBar = Boolean(el.isAutoBottomBar);
  const isTopStrip = Boolean(el.isAutoTopStrip);
  const isTextEditableBox = !isPhoto && !isDivider && !isPageFrame;

  const marginLock = isDivider || isPageFrame ? 16 : 28;
  const clampedX = Math.max(marginLock, Math.min(pageMaxW - 60, el.x || 28));
  const clampedY = Math.max(6, Math.min(pageMaxH - 20, el.y || 20));
  const clampedW = Math.max(40, Math.min(pageMaxW - clampedX - marginLock, el.width || 240));
  const rawClampedH = Math.max(20, Math.min(pageMaxH - clampedY - 12, el.height || 120));
  const clampedH = rawClampedH;

  const activeElFont = el.fontFamily || selectedFont;
  const activePtSize = typeof el.fontSize === 'number' ? el.fontSize : fontSize;
  const computedHeight = isHeadline
    ? Math.max(36, rawClampedH || 40)
    : isSubHeadline
      ? Math.max(30, estimateSubHeadlineLines(el.text || '', clampedW, activePtSize) * Math.max(18, Math.round(activePtSize * 1.35)) + 10)
      : rawClampedH;

  const elBoldCss = getBoldCssValues(el.boldStyle || (isHeadline ? 'EXTRA_BOLD' : isSubHeadline ? 'MEDIUM_BOLD' : 'NORMAL'));
  const autoHeaderShadow = isHeadline ? '1px 1px 2px rgba(0, 0, 0, 0.38)' : isSubHeadline ? '0 1px 1.5px rgba(0, 0, 0, 0.32)' : 'none';
  const effectiveTextShadow = el.hasTextShadow === false ? (elBoldCss.textShadow || 'none') : combineTextShadows(elBoldCss.textShadow, el.textShadow || autoHeaderShadow);

  const startDragAtClientPoint = (clientX, clientY, targetNode) => {
    if (typeof window !== 'undefined') window.__lastPointerClient = { x: clientX, y: clientY };
    onSelectElement?.(el.id);
    setEditingId?.(null);
    if (targetNode) {
      const rect = targetNode.getBoundingClientRect();
      setDragOffset?.({ x: clientX - rect.left, y: clientY - rect.top });
    }
    setDraggingId?.(el.id);
  };

  if (isPageFrame) {
    if (el.hideOnPdfExport && el.isPrintingPdf) return null;
    return (
      <div
        style={{
          position: 'absolute',
          left: `${clampedX}px`,
          top: `${clampedY}px`,
          width: `${clampedW}px`,
          height: `${clampedH}px`,
          border: `${Math.max(1, Number(el.borderWidth) || 1)}px solid ${el.color || '#455a64'}`,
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
    const twinWidthPx = Math.max(3, Math.min(5, Number(el.width) || 4));
    const guideColor = el.color || '#78909c';
    return (
      <div
        onMouseDown={(e) => { if (!selectedShape && activeTool === 'POINTER') { e.stopPropagation(); startDragAtClientPoint(e.clientX, e.clientY, e.currentTarget); } }}
        onClick={(e) => { if (!selectedShape) { e.stopPropagation(); onSelectElement?.(el.id); } }}
        style={{
          position: 'absolute',
          left: `${clampedX}px`,
          top: `${clampedY}px`,
          width: isTwinGuide ? `${twinWidthPx}px` : `${clampedW}px`,
          height: `${Math.max(2, clampedH)}px`,
          display: 'flex',
          justifyContent: 'space-between',
          background: isTwinGuide ? 'transparent' : (el.color || '#1565c0'),
          opacity: typeof el.opacity === 'number' ? el.opacity : 0.9,
          outline: isSelected ? '1.5px solid #ff9f43' : 'none',
          cursor: 'move',
          pointerEvents: isTwinGuide ? 'none' : 'auto',
          zIndex: el.isGuideLine ? 3 : 6
        }}
      >
        {isTwinGuide && (
          <>
            <span style={{ width: '1px', height: '100%', background: guideColor, display: 'block' }} />
            <span style={{ width: '1px', height: '100%', background: guideColor, display: 'block' }} />
          </>
        )}
      </div>
    );
  }

  const imgSrc = el.imageUrl || el.src || '';
  const footerParts = isFooterBar ? String(el.text || '').split(/\s{2,}/).map((s) => s.trim()).filter(Boolean) : [];

  return (
    <div
      onMouseDown={(e) => {
        if (selectedShape) return;
        if (activeTool === 'POINTER') { e.stopPropagation(); startDragAtClientPoint(e.clientX, e.clientY, e.currentTarget); return; }
        if (activeTool === 'TEXT' && isTextEditableBox) { e.stopPropagation(); onSelectElement?.(el.id); setEditingId?.(el.id); setTimeout(() => editableRefs?.current?.[el.id]?.focus(), 10); }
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
        onSelectElement?.(el.id);
        if (activeTool === 'POINTER') setEditingId?.(null);
        else if (activeTool === 'TEXT' && isTextEditableBox) { setEditingId?.(el.id); setTimeout(() => editableRefs?.current?.[el.id]?.focus(), 10); }
      }}
      style={{
        position: 'absolute',
        left: `${clampedX}px`,
        top: `${clampedY}px`,
        width: `${clampedW}px`,
        height: `${computedHeight}px`,
        minHeight: `${computedHeight}px`,
        border: isSelected ? '1.5px solid #1976d2' : 'none',
        background: isPhoto ? (el.isAutoMasthead ? '#ffffff' : 'transparent') : (el.bgColor || 'transparent'),
        color: el.color || '#000000',
        borderRadius: (el.type === 'CIRCLE' || el.type === 'CIRCLE_PHOTO') ? '50%' : (el.type === 'OVAL' ? '50% / 30%' : '0px'),
        padding: 0,
        margin: 0,
        boxSizing: 'border-box',
        touchAction: activeTool === 'POINTER' && !selectedShape ? 'none' : 'pan-x pan-y',
        cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' && isTextEditableBox ? 'text' : (activeTool === 'POINTER' ? 'move' : 'default')),
        zIndex: el.isAutoMasthead ? 25 : (isTopStrip || isFooterBar ? 20 : (isPhoto ? 18 : (isHeader ? 8 : 4))),
        overflow: !isPageOne ? 'visible' : 'hidden',
        userSelect: 'text'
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
                transform: el.isAutoMasthead ? 'none' : `scale(${el.photoZoom || 1}) translateY(${el.photoOffsetY || 0}px)`,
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
        <div
          style={{
            width: '100%',
            height: '100%',
            display: isFooterBar ? 'flex' : 'block',
            justifyContent: isFooterBar ? 'space-between' : undefined,
            alignItems: isFooterBar ? 'center' : undefined,
            padding: isFooterBar ? '0 8px' : '4px 6px',
            boxSizing: 'border-box',
            textAlign: el.textAlign || 'left',
            lineHeight: isHeader ? '1.35' : '1.4'
          }}
        >
          {isFooterBar && footerParts.length >= 2 ? (
            footerParts.map((part, idx) => <span key={idx} style={{ fontSize: `${activePtSize}pt`, lineHeight: 1, whiteSpace: 'nowrap' }}>{part}</span>)
          ) : (
            <div
              ref={(node) => { if (editableRefs) editableRefs.current[el.id] = node; }}
              contentEditable={!selectedShape && activeTool === 'TEXT'}
              suppressContentEditableWarning={true}
              onPaste={(e) => {
                const pastedText = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
                if (el.singleLine || isHeadline) {
                  e.preventDefault();
                  const cleanSingleLine = pastedText.replace(/\s+/g, ' ').trim();
                  const autoSize = calculateSingleLineFontSize(cleanSingleLine, clampedW, isSubHeadline);
                  onUpdateElement?.(el.id, { text: cleanSingleLine, fontSize: autoSize, manualFontSize: false });
                }
              }}
              onBlur={(e) => {
                saveCurrentSelection?.();
                const nextVal = e.currentTarget.innerText;
                if (typeof nextVal === 'string') onUpdateElement?.(el.id, { text: nextVal });
              }}
              style={{
                width: '100%',
                minHeight: '100%',
                outline: 'none',
                caretColor: '#000000',
                fontFamily: activeElFont,
                fontSize: `${activePtSize}pt`,
                color: el.color || '#000000',
                fontWeight: elBoldCss.fontWeight,
                WebkitTextStroke: elBoldCss.webkitTextStroke,
                textShadow: effectiveTextShadow,
                textDecoration: el.underline ? 'underline' : 'none',
                textAlign: el.textAlign || 'left',
                lineHeight: isHeader ? '1.35' : '1.4',
                whiteSpace: el.whiteSpace || (isSubHeadline ? 'pre-line' : (isHeader ? 'nowrap' : 'normal'))
              }}
            >
              {el.text || (isHeadline ? 'హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...' : isSubHeadline ? 'సబ్-హెడ్‌లైన్ టైప్ చేయండి...' : 'ఇక్కడ మీ వార్త టైప్ చేయండి...')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
