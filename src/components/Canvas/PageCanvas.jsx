import React, { useState, useRef, useEffect } from 'react';
import { getNewspaperDate } from '../../utils/dateEngine';
import { isNewsGridType } from '../../utils/appLayoutHelpers';
import { preserveNewsFields, fitSingleLineFontPx, normalizeGridPhotos } from '../../utils/leftToolPanelHelper';
import { applyExternalFormatAction, getSelectionRange } from './canvasFormatting';
import { processUploadedImage } from './canvasMediaUtils';
import CanvasElementItem from './CanvasElementItem';

const HOLD_DELAY_MS = 360;
const DRAG_START_THRESHOLD_PX = 8;
const HAIRLINE_WHITE_SHADOW =
  '0 0 1px #ffffff, 0 0 1.5px #ffffff, -0.6px -0.6px 0 #ffffff, 0.6px -0.6px 0 #ffffff, -0.6px 0.6px 0 #ffffff, 0.6px 0.6px 0 #ffffff';

function computeAutoFitPt(text = '', boxWidthPx = 400, minPt = 8.5, maxPt = 44, isHeadline = true) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return isHeadline ? 18 : 12;
  const usableW = Math.max(80, (Number(boxWidthPx) || 400) - 14);
  const ratio = isHeadline ? 0.66 : 0.58;
  const idealPt = (usableW / Math.max(1, clean.length * ratio)) * 0.75;
  return Math.max(minPt, Math.min(maxPt, +idealPt.toFixed(1)));
}

function splitHeadlineIntoTwoLines(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const words = clean.split(' ');
  if (words.length < 2) return [clean, ''];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

const getPhotoFloatStyle = (photo, bgColor) => {
  const isRound = photo?.shape === 'ROUND' || photo?.shape === 'CIRCLE';
  const align = photo?.align === 'right' ? 'right' : 'left';
  return {
    float: align,
    width: `${photo?.width || 115}px`,
    height: `${photo?.height || 115}px`,
    margin: align === 'right' ? '2px 0 6px 10px' : '2px 10px 6px 0',
    shapeOutside: isRound ? 'circle(50%)' : 'margin-box',
    shapeMargin: '6px',
    borderRadius: isRound ? '50%' : '2px',
    objectFit: 'cover',
    background: bgColor || '#ffffff',
    border: photo?.isActive ? '2px solid #ff9800' : '1px solid rgba(0,0,0,0.35)',
    boxSizing: 'border-box'
  };
};

export default function PageCanvas({
  pageTitle, pageNumber = 1, children, bgColor = '#ffffff', selectedFont = 'Gidugu',
  dimensions = { width: '820px', minHeight: '1160px' }, onCanvasClick, canvasElements = [],
  onUpdateElement, onDeleteElement, selectedElementId, onSelectElement, fontSize = 12,
  isMasterDesignMode = false, volume = 1, issue = 12, activeTool = 'POINTER',
  selectedShape = null, onClearShape, isMobileView = false, scale = 1
}) {
  const { dateString } = getNewspaperDate();
  const canvasRef = useRef(null), editableRefs = useRef({}), savedRangeRef = useRef(null);
  const lastStyledSpanRef = useRef(null), holdTimerRef = useRef(null), dragSessionRef = useRef(null);
  const photoDragRef = useRef(null), promptedHeadlinesRef = useRef(new Set());

  const pageMaxW = parseInt(dimensions?.width, 10) || 820;
  const pageMaxH = parseInt(dimensions?.minHeight, 10) || 1160;
  const innerRightLimit = Math.max(120, pageMaxW - 24);
  const safeScale = Number.isFinite(scale) && scale > 0.1 ? scale : 1;

  const [draggingId, setDraggingId] = useState(null), [resizingId, setResizingId] = useState(null);
  const [editingId, setEditingId] = useState(null), [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [splitPrompt, setSplitPrompt] = useState(null);
  const isPhotoMoveActive = activeTool === 'PHOTO_MOVE';

  const recordPointer = (clientX, clientY) => {
    if (typeof window !== 'undefined' && Number.isFinite(clientX) && Number.isFinite(clientY)) {
      window.__lastPointerClient = { x: clientX, y: clientY };
    }
  };
  const clearDragSession = () => {
    if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
    dragSessionRef.current = null;
    photoDragRef.current = null;
  };
  useEffect(() => () => clearDragSession(), []);
  useEffect(() => { if ((activeTool === 'POINTER' || activeTool === 'PHOTO_MOVE') && !selectedShape) setEditingId(null); }, [activeTool, selectedShape]);
  useEffect(() => {
    const targetId = editingId || (activeTool === 'TEXT' ? selectedElementId : null);
    if (targetId && editableRefs.current[targetId]) {
      const timer = setTimeout(() => editableRefs.current[targetId]?.focus(), 15);
      return () => clearTimeout(timer);
    }
  }, [editingId, selectedElementId, activeTool]);

  const saveCurrentSelection = () => {
    const range = getSelectionRange(null);
    if (range) savedRangeRef.current = range.cloneRange();
    return range;
  };

  useEffect(() => {
    const handleInsertBullet = (e) => {
      const bulletChar = e.detail?.bullet || '•';
      const targetId = selectedElementId || editingId;
      const boxNode = targetId ? editableRefs.current[targetId] : null;
      if (!boxNode) return;
      const cleanBullet = bulletChar.trim();
      const cur = boxNode.innerText || '';
      const next = cur.startsWith(cleanBullet) ? cur : `${cleanBullet} ${cur}`;
      boxNode.innerText = next;
      if (onUpdateElement && targetId) onUpdateElement(targetId, { text: next });
    };
    window.addEventListener('SATHVIKA_INSERT_BULLET', handleInsertBullet);
    return () => window.removeEventListener('SATHVIKA_INSERT_BULLET', handleInsertBullet);
  }, [selectedElementId, editingId, onUpdateElement]);

  useEffect(() => {
    const onFormat = (e) => applyExternalFormatAction({
      detail: e.detail, targetId: e.detail?.targetId || selectedElementId || editingId,
      editableRefs, savedRangeRef, lastStyledSpanRef, onUpdateElement, canvasElements
    });
    window.addEventListener('SATHVIKA_APPLY_FORMAT', onFormat);
    return () => window.removeEventListener('SATHVIKA_APPLY_FORMAT', onFormat);
  }, [selectedElementId, editingId, onUpdateElement, canvasElements]);

  const clampElementToPaper = (el) => {
    const safeX = Math.max(20, Math.min(innerRightLimit - 70, el.x || 20));
    const safeW = Math.min(el.width || 240, Math.max(70, innerRightLimit - safeX));
    const safeY = Math.max(6, Math.min(pageMaxH - 24, el.y || 20));
    const safeH = Math.min(el.height || 120, Math.max(28, pageMaxH - 12 - safeY));
    return preserveNewsFields(el, { ...el, x: safeX, y: safeY, width: safeW, height: safeH });
  };

  const armDragForElement = (id) => {
    if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
    if (photoDragRef.current || isPhotoMoveActive) return;
    if (!id || !canvasRef.current) { setDraggingId(null); dragSessionRef.current = null; return; }
    const targetEl = canvasElements.find((el) => el.id === id);
    if (!targetEl) return;
    const pt = window.__lastPointerClient || { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    const pointerX = (pt.x - rect.left) / safeScale, pointerY = (pt.y - rect.top) / safeScale;
    dragSessionRef.current = {
      id, startedAt: Date.now(), startClientX: pt.x, startClientY: pt.y,
      offsetX: Math.max(0, pointerX - (targetEl.x || 20)), offsetY: Math.max(0, pointerY - (targetEl.y || 20)),
      holdReady: false, dragActive: false
    };
    holdTimerRef.current = setTimeout(() => {
      if (dragSessionRef.current?.id === id) dragSessionRef.current.holdReady = true;
      holdTimerRef.current = null;
    }, HOLD_DELAY_MS);
  };

  const updateElementPositionOrSize = (clientX, clientY) => {
    recordPointer(clientX, clientY);
    if (!canvasRef.current || activeTool === 'TEXT' || selectedShape) return;

    if (photoDragRef.current && onUpdateElement) {
      const pd = photoDragRef.current;
      const gridEl = canvasElements.find((el) => el.id === pd.gridId);
      if (!gridEl) return;
      const dx = (clientX - pd.startX) / safeScale, dy = (clientY - pd.startY) / safeScale;
      const photos = normalizeGridPhotos(gridEl);
      const nextPhotos = photos.map((p) => {
        if (p.id !== pd.photoId) return p;
        const nextX = Math.max(2, Math.min((gridEl.width || 240) - (p.width || 115) - 2, Math.round(pd.origX + dx)));
        const nextAlign = nextX > ((gridEl.width || 240) / 2) ? 'right' : 'left';
        return {
          ...p, x: nextX,
          y: Math.max(24, Math.min((gridEl.height || 200) - (p.height || 115) - 2, Math.round(pd.origY + dy))),
          align: nextAlign
        };
      });
      const cur = nextPhotos.find((p) => p.id === pd.photoId);
      onUpdateElement(pd.gridId, { photos: nextPhotos, activePhotoId: pd.photoId, photoX: cur?.x, photoY: cur?.y, textWrapTopOffset: (cur?.height || 115) + 8 });
      return;
    }

    if (dragSessionRef.current && !resizingId) {
      const sess = dragSessionRef.current;
      const movedPx = Math.hypot(clientX - sess.startClientX, clientY - sess.startClientY);
      if (!sess.holdReady && movedPx > 14 && (Date.now() - sess.startedAt) < HOLD_DELAY_MS) { clearDragSession(); setDraggingId(null); return; }
      if (sess.holdReady && !sess.dragActive && movedPx >= DRAG_START_THRESHOLD_PX) { sess.dragActive = true; setDraggingId(sess.id); setDragOffset({ x: sess.offsetX, y: sess.offsetY }); }
      if (sess.dragActive) {
        const rect = canvasRef.current.getBoundingClientRect();
        const pointerX = (clientX - rect.left) / safeScale, pointerY = (clientY - rect.top) / safeScale;
        const targetEl = canvasElements.find((el) => el.id === sess.id);
        const elW = Math.min(targetEl?.width || 120, innerRightLimit - 20), elH = targetEl?.height || 60;
        const newX = Math.max(20, Math.min(innerRightLimit - elW, pointerX - sess.offsetX));
        const newY = Math.max(20, Math.min(pageMaxH - elH - 20, pointerY - sess.offsetY));
        onUpdateElement?.(sess.id, { x: newX, y: newY, width: elW });
      }
      return;
    }

    if (resizingId) {
      const rect = canvasRef.current.getBoundingClientRect();
      const pointerX = (clientX - rect.left) / safeScale, pointerY = (clientY - rect.top) / safeScale;
      const targetEl = canvasElements.find((el) => el.id === resizingId);
      if (!targetEl) return;
      const parentGrid = (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE')
        ? canvasElements.find((g) => isNewsGridType(g.type) && (g.id === targetEl.parentRectId || Math.abs(g.x - targetEl.x) < 25)) : null;
      const maxW = parentGrid ? Math.min(parentGrid.width, innerRightLimit - targetEl.x) : Math.max(70, innerRightLimit - targetEl.x);
      const newWidth = Math.max(70, Math.min(maxW, pointerX - targetEl.x));
      const newHeight = Math.max(28, Math.min(Math.max(30, pageMaxH - 24 - targetEl.y), pointerY - targetEl.y));
      if (targetEl.type === 'CIRCLE_PHOTO' || targetEl.type === 'CIRCLE') {
        const size = Math.max(60, Math.min(newWidth, newHeight, maxW, Math.max(30, pageMaxH - 24 - targetEl.y)));
        onUpdateElement?.(resizingId, { width: size, height: size });
      } else {
        onUpdateElement?.(resizingId, { width: newWidth, height: newHeight });
      }
    }
  };

  const handleMouseMove = (e) => updateElementPositionOrSize(e.clientX, e.clientY);
  const handleTouchMove = (e) => {
    if (e.touches && e.touches.length > 1) { stopDragOrResize(); return; }
    const touch = e.touches?.[0];
    if (touch) updateElementPositionOrSize(touch.clientX, touch.clientY);
  };
  const stopDragOrResize = () => { clearDragSession(); setDraggingId(null); setResizingId(null); };

  const boundedElements = canvasElements.map(clampElementToPaper);
  const scaledOuterW = Math.round(pageMaxW * safeScale) + 8;
  const scaledOuterH = Math.round(pageMaxH * safeScale) + 6;

  useEffect(() => {
    if (splitPrompt || !onUpdateElement) return;
    for (const el of boundedElements) {
      if (!isNewsGridType(el.type) || !el.headline || el.headlineLines === 2) continue;
      if (el.autoFitHeadline === false) continue;
      const innerW = Math.max(80, (el.width || 240) - 12);
      const pt = computeAutoFitPt(el.headline, innerW, 12, 44, true);
      const key = `${el.id}:${el.headline}`;
      if (pt < 40 && !promptedHeadlinesRef.current.has(key)) {
        promptedHeadlinesRef.current.add(key);
        setSplitPrompt({ elId: el.id, headline: el.headline, pt });
        break;
      }
    }
  }, [boundedElements, splitPrompt, onUpdateElement]);

  const applyTwoLineAutoFit = () => {
    if (!splitPrompt || !onUpdateElement) return;
    const [line1, line2] = splitHeadlineIntoTwoLines(splitPrompt.headline);
    onUpdateElement(splitPrompt.elId, {
      headlineLines: 2,
      headlineLine1: line1,
      headlineLine2: line2,
      autoFitHeadline: true
    });
    setSplitPrompt(null);
  };
  return (
    <div
      onMouseDown={(e) => recordPointer(e.clientX, e.clientY)}
      onTouchStart={(e) => { const t = e.touches?.[0]; if (t) recordPointer(t.clientX, t.clientY); }}
      onMouseMove={handleMouseMove} onMouseUp={stopDragOrResize}
      onTouchMove={handleTouchMove} onTouchEnd={stopDragOrResize} onTouchCancel={stopDragOrResize}
      style={{ flex: 1, width: '100%', background: '#444', overflow: 'auto', padding: '4px', boxSizing: 'border-box', WebkitOverflowScrolling: 'touch', position: 'relative' }}
    >
      {splitPrompt && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#fff', color: '#111', borderRadius: '8px', padding: '16px 18px', maxWidth: '340px', width: '100%', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}>
            <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '6px' }}>హెడ్‌లైన్ pt 40 కంటే తక్కువగా ఉంది ({splitPrompt.pt}pt)</div>
            <div style={{ fontSize: '13px', marginBottom: '14px' }}>హెడ్‌లైన్‌ను రెండు లైన్లుగా చేయమంటారా? (OK కొడితే ఆటో-ఫిట్ అవుతుంది)</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button onClick={() => { onUpdateElement?.(splitPrompt.elId, { autoFitHeadline: false }); setSplitPrompt(null); }} style={{ padding: '6px 12px', border: '1px solid #999', background: '#f5f5f5', borderRadius: '4px', cursor: 'pointer' }}>మాన్యువల్</button>
              <button onClick={applyTwoLineAutoFit} style={{ padding: '6px 14px', border: 'none', background: '#1976d2', color: '#fff', fontWeight: 700, borderRadius: '4px', cursor: 'pointer' }}>OK</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .satvika-headline, .satvika-subheadline { text-shadow: ${HAIRLINE_WHITE_SHADOW}; }
        .satvika-body-text { color: #000000 !important; font-family: "Noto Sans Telugu", "Gidugu", sans-serif; }
      `}</style>
      <div style={{ width: `${scaledOuterW}px`, height: `${scaledOuterH}px`, minHeight: `${scaledOuterH}px`, position: 'relative', flexShrink: 0 }}>
        <div
          ref={canvasRef}
          onClick={(e) => {
            recordPointer(e.clientX, e.clientY);
            if (selectedShape) { onCanvasClick?.(e); onClearShape?.(); return; }
            if (activeTool === 'TEXT' || editingId !== null) return;
            if (activeTool === 'POINTER') setEditingId(null);
            onCanvasClick?.(e);
          }}
          style={{
            width: `${pageMaxW}px`, minHeight: `${pageMaxH}px`, background: bgColor,
            boxShadow: '0 0 12px rgba(0,0,0,0.5)', padding: '20px', fontFamily: selectedFont,
            boxSizing: 'border-box', position: 'relative', transform: `scale(${safeScale})`,
            transformOrigin: 'top left',
            cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' ? 'text' : isPhotoMoveActive ? 'grab' : 'default'),
            userSelect: 'text', overflow: 'hidden'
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
              <div style={{ color: '#d32f2f', fontSize: '14px' }}>{pageTitle || 'యువగళం దినపత్రిక'}</div>
              <div>తేదీ: {dateString}</div>
            </div>
          )}
          {children}
          {boundedElements.map((el) => {
            if (!isNewsGridType(el.type)) {
              return (
                <CanvasElementItem
                  key={el.id} el={el} pageNumber={pageNumber} pageMaxW={pageMaxW} pageMaxH={pageMaxH}
                  canvasElements={boundedElements} selectedElementId={selectedElementId} selectedFont={selectedFont}
                  fontSize={fontSize} activeTool={activeTool} selectedShape={selectedShape} isMobileView={isMobileView}
                  editableRefs={editableRefs} setEditingId={setEditingId}
                  setDraggingId={(id) => { if (id && !isPhotoMoveActive) armDragForElement(id); else { clearDragSession(); setDraggingId(null); } }}
                  setDragOffset={setDragOffset} setResizingId={(id) => { if (id) clearDragSession(); setResizingId(id); }}
                  onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                  saveCurrentSelection={saveCurrentSelection}
                  onImageFileChange={(e, targetEl) => processUploadedImage(e.target.files[0], targetEl, boundedElements, pageMaxW, pageMaxH, onUpdateElement)}
                />
              );
            }

            const photos = normalizeGridPhotos(el);
            const hlStyle = el.headlineStyle || {};
            const subStyle = el.subStyle || {};
            const dateStyle = el.dateStyle || {};
            const bodyStyle = el.bodyStyle || {};
            const innerW = Math.max(80, (el.width || 240) - 12);
            const isAutoFit = el.autoFitHeadline !== false;
            const isTwoLines = el.headlineLines === 2;
            const [l1, l2] = isTwoLines
              ? [el.headlineLine1 || splitHeadlineIntoTwoLines(el.headline)[0], el.headlineLine2 || splitHeadlineIntoTwoLines(el.headline)[1]]
              : [el.headline, ''];

            const hlPt1 = isAutoFit ? computeAutoFitPt(l1, innerW, 12, 44, true) : (hlStyle.fontSize || fitSingleLineFontPx(l1, innerW, 18, 9));
            const hlPt2 = isTwoLines ? (isAutoFit ? computeAutoFitPt(l2, innerW, 12, 44, true) : (hlStyle.fontSize || 24)) : hlPt1;
            const subPt = isAutoFit ? computeAutoFitPt(el.subHeadlines, innerW, 9, 24, false) : (subStyle.fontSize || 13);
            const isSelectedGrid = selectedElementId === el.id;

            return (
              <div
                key={el.id}
                onMouseDown={(e) => { if (!selectedShape && activeTool === 'POINTER' && !isPhotoMoveActive) { e.stopPropagation(); onSelectElement?.(el.id); armDragForElement(el.id); } }}
                onClick={(e) => { e.stopPropagation(); onSelectElement?.(el.id); }}
                style={{
                  position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height,
                  background: el.bgColor || bgColor || '#ffffff', border: isSelectedGrid ? '2px solid #1976d2' : '1px solid #888',
                  boxSizing: 'border-box', overflow: 'hidden', display: 'flex', flexDirection: 'column', zIndex: 4
                }}
              >
                {isSelectedGrid && (
                  <div onMouseDown={(e) => e.stopPropagation()} style={{ display: 'flex', gap: '4px', padding: '2px 4px', background: '#222', color: '#fff', fontSize: '10px', alignItems: 'center' }}>
                    <button onClick={() => onUpdateElement?.(el.id, { autoFitHeadline: true })} style={{ padding: '1px 6px', background: isAutoFit ? '#1976d2' : '#555', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer' }}>ఆటో-ఫిట్</button>
                    <button onClick={() => onUpdateElement?.(el.id, { autoFitHeadline: false, headlineStyle: { ...hlStyle, fontSize: (hlStyle.fontSize || 24) + 2 } })} style={{ padding: '1px 6px', background: !isAutoFit ? '#e65100' : '#555', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer' }}>మాన్యువల్ +pt</button>
                    <button onClick={() => onUpdateElement?.(el.id, { autoFitHeadline: false, headlineStyle: { ...hlStyle, fontSize: Math.max(10, (hlStyle.fontSize || 24) - 2) } })} style={{ padding: '1px 6px', background: '#555', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer' }}>-pt</button>
                    <button onClick={() => onUpdateElement?.(el.id, { headlineLines: isTwoLines ? 1 : 2 })} style={{ padding: '1px 6px', background: '#37474f', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer' }}>{isTwoLines ? '1 లైన్' : '2 లైన్లు'}</button>
                  </div>
                )}

                {(el.headline || el.subHeadlines) && (
                  <div style={{ padding: '4px 6px', borderBottom: '1.5px solid rgba(0,0,0,0.28)', background: 'rgba(255,255,255,0.95)', flexShrink: 0 }}>
                    {el.headline && (
                      <>
                        <div className="satvika-headline" style={{ width: '100%', fontSize: `${hlPt1}pt`, fontWeight: 900, fontFamily: hlStyle.fontFamily || el.fontFamily, color: hlStyle.color || '#000000', lineHeight: 1.12, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textShadow: hlStyle.textShadow || HAIRLINE_WHITE_SHADOW }}>
                          {l1}
                        </div>
                        {isTwoLines && l2 && (
                          <div className="satvika-headline" style={{ width: '100%', fontSize: `${hlPt2}pt`, fontWeight: 900, fontFamily: hlStyle.fontFamily || el.fontFamily, color: hlStyle.color || '#000000', lineHeight: 1.12, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', marginTop: '1px', textShadow: hlStyle.textShadow || HAIRLINE_WHITE_SHADOW }}>
                            {l2}
                          </div>
                        )}
                      </>
                    )}
                    {el.subHeadlines && (
                      <div className="satvika-subheadline" style={{ width: '100%', fontSize: `${subPt}pt`, fontWeight: 700, fontFamily: subStyle.fontFamily || el.fontFamily, color: subStyle.color || '#111111', marginTop: '2px', lineHeight: 1.15, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textShadow: subStyle.textShadow || HAIRLINE_WHITE_SHADOW }}>
                        {el.subHeadlines}
                      </div>
                    )}
                  </div>
                )}

                <div className="satvika-body-text" style={{ flex: 1, padding: '6px 7px', fontSize: `${bodyStyle.fontSize || el.fontSize || fontSize || 9.5}pt`, lineHeight: 1.38, textAlign: bodyStyle.align || el.textAlign || 'justify', overflow: 'hidden', color: '#000000', columnCount: el.type === 'DOUBLE_COL' ? 2 : 1, columnGap: el.type === 'DOUBLE_COL' ? '12px' : '0px' }}>
                  {photos.map((p) => (
                    <img
                      key={p.id} src={p.url} alt=""
                      onMouseDown={(e) => { if (!isPhotoMoveActive) return; e.stopPropagation(); clearDragSession(); onSelectElement?.(el.id); onUpdateElement?.(el.id, { activePhotoId: p.id }); photoDragRef.current = { gridId: el.id, photoId: p.id, startX: e.clientX, startY: e.clientY, origX: p.x || 0, origY: p.y || 0 }; }}
                      onTouchStart={(e) => { if (!isPhotoMoveActive) return; const t = e.touches?.[0]; if (!t) return; e.stopPropagation(); clearDragSession(); onSelectElement?.(el.id); onUpdateElement?.(el.id, { activePhotoId: p.id }); photoDragRef.current = { gridId: el.id, photoId: p.id, startX: t.clientX, startY: t.clientY, origX: p.x || 0, origY: p.y || 0 }; }}
                      style={{ ...getPhotoFloatStyle({ ...p, isActive: el.activePhotoId === p.id }, bgColor), cursor: isPhotoMoveActive ? 'grab' : 'default' }}
                    />
                  ))}
                  {el.dateLine && <strong style={{ marginRight: '6px', color: dateStyle.color || '#111111', fontFamily: dateStyle.fontFamily || el.fontFamily }}>{el.dateLine} —</strong>}
                  <span>{el.text || ''}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
