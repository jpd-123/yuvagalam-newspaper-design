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
  const photoDragRef = useRef(null);

  const pageMaxW = parseInt(dimensions?.width, 10) || 820;
  const pageMaxH = parseInt(dimensions?.minHeight, 10) || 1160;
  const innerRightLimit = Math.max(120, pageMaxW - 24);
  const safeScale = Number.isFinite(scale) && scale > 0.1 ? scale : 1;

  const [draggingId, setDraggingId] = useState(null), [resizingId, setResizingId] = useState(null);
  const [editingId, setEditingId] = useState(null), [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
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
    const targetEl = canvasElements.find(el => el.id === id);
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
      const gridEl = canvasElements.find(el => el.id === pd.gridId);
      if (!gridEl) return;
      const dx = (clientX - pd.startX) / safeScale, dy = (clientY - pd.startY) / safeScale;
      const photos = normalizeGridPhotos(gridEl);
      const nextPhotos = photos.map((p) => p.id === pd.photoId
        ? { ...p, x: Math.max(2, Math.min((gridEl.width || 240) - p.width - 2, Math.round(pd.origX + dx))), y: Math.max(24, Math.min((gridEl.height || 200) - p.height - 2, Math.round(pd.origY + dy))) }
        : p);
      const cur = nextPhotos.find((p) => p.id === pd.photoId);
      onUpdateElement(pd.gridId, { photos: nextPhotos, activePhotoId: pd.photoId, photoX: cur?.x, photoY: cur?.y, textWrapTopOffset: (cur?.height || 100) + 8 });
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
        const targetEl = canvasElements.find(el => el.id === sess.id);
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
      const targetEl = canvasElements.find(el => el.id === resizingId);
      if (!targetEl) return;
      const parentGrid = (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE')
        ? canvasElements.find(g => isNewsGridType(g.type) && (g.id === targetEl.parentRectId || Math.abs(g.x - targetEl.x) < 25)) : null;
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

  return (
    <div onMouseDown={(e) => recordPointer(e.clientX, e.clientY)} onTouchStart={(e) => { const t = e.touches?.[0]; if (t) recordPointer(t.clientX, t.clientY); }} onMouseMove={handleMouseMove} onMouseUp={stopDragOrResize} onTouchMove={handleTouchMove} onTouchEnd={stopDragOrResize} onTouchCancel={stopDragOrResize} style={{ flex: 1, width: '100%', background: '#444', overflow: 'auto', padding: '4px', boxSizing: 'border-box', WebkitOverflowScrolling: 'touch' }}>
      <style>{`
        .satvika-headline, .satvika-subheadline { text-shadow: ${HAIRLINE_WHITE_SHADOW}; }
        .satvika-body-text { color: #000000 !important; font-family: "Noto Sans Telugu", "Gidugu", sans-serif; }
      `}</style>
      <div style={{ width: `${scaledOuterW}px`, height: `${scaledOuterH}px`, minHeight: `${scaledOuterH}px`, position: 'relative', flexShrink: 0 }}>
        <div ref={canvasRef} onClick={(e) => { recordPointer(e.clientX, e.clientY); if (selectedShape) { onCanvasClick?.(e); onClearShape?.(); return; } if (activeTool === 'TEXT' || editingId !== null) return; if (activeTool === 'POINTER') setEditingId(null); onCanvasClick?.(e); }} style={{ width: `${pageMaxW}px`, minHeight: `${pageMaxH}px`, background: bgColor, boxShadow: '0 0 12px rgba(0,0,0,0.5)', padding: '20px', fontFamily: selectedFont, boxSizing: 'border-box', position: 'relative', transform: `scale(${safeScale})`, transformOrigin: 'top left', cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' ? 'text' : isPhotoMoveActive ? 'grab' : 'default'), userSelect: 'text', overflow: 'hidden' }}>
          {pageNumber === 2 && <div style={{ background: '#fff8e1', borderLeft: '4px solid #d32f2f', padding: '5px 10px', marginBottom: '10px', fontSize: '12px', fontWeight: 'bold', color: '#b71c1c' }}>మొదటి పేజీ తరువాయి</div>}
          {!isMasterDesignMode && (
            <div style={{ borderBottom: '2px solid #333', paddingBottom: '8px', marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', fontWeight: 'bold', color: '#333' }}>
              <div>సంపుటి: {volume} | సంచిక: {issue}</div>
              <div style={{ color: '#d32f2f', fontSize: '14px' }}>{pageTitle || 'యువగళం దినపత్రిక'}</div>
              <div>తేదీ: {dateString}</div>
            </div>
          )}
          {children}
          {boundedElements.map((el) => {
            const photos = isNewsGridType(el.type) ? normalizeGridPhotos(el) : [];
            const hlStyle = el.headlineStyle || {};
            const subStyle = el.subStyle || {};
            const dateStyle = el.dateStyle || {};
            const bodyStyle = el.bodyStyle || {};
            const innerW = Math.max(80, (el.width || 240) - 10);
            const hlSize = hlStyle.fontSize || fitSingleLineFontPx(el.headline, innerW, 17, 9);
            const subSize = subStyle.fontSize || fitSingleLineFontPx(el.subHeadlines, innerW, 12.5, 8);
            const photoWrapH = photos.length > 0 ? Math.max(...photos.map((p) => (p.y || 24) + (p.height || 96))) + 8 : 0;
            const headerH = (el.headline ? hlSize + 6 : 0) + (el.subHeadlines ? subSize + 5 : 0);
            const hasHeaderStack = Boolean(el.headline || el.subHeadlines);
            const bodyTextMerged = el.dateLine ? `${el.dateLine} — ${el.text || ''}` : (el.text || '');

            const enrichedEl = isNewsGridType(el.type) ? {
              ...el,
              text: bodyTextMerged,
              bodyOffsetY: Math.max(hasHeaderStack ? headerH + 6 : 0, photoWrapH),
              color: '#000000',
              bgColor: bodyStyle.bgColor && bodyStyle.bgColor !== 'transparent' ? bodyStyle.bgColor : el.bgColor,
              fontFamily: bodyStyle.fontFamily || el.fontFamily,
              textAlign: bodyStyle.align || el.textAlign,
              gridModel: el.type
            } : { ...el, color: el.type === 'TEXT' ? '#000000' : el.color };

            return (
              <React.Fragment key={el.id}>
                <CanvasElementItem
                  el={enrichedEl} pageNumber={pageNumber} pageMaxW={pageMaxW} pageMaxH={pageMaxH} canvasElements={boundedElements}
                  selectedElementId={selectedElementId} selectedFont={selectedFont} fontSize={fontSize} activeTool={activeTool}
                  selectedShape={selectedShape} isMobileView={isMobileView} editableRefs={editableRefs} setEditingId={setEditingId}
                  setDraggingId={(id) => { if (id && !isPhotoMoveActive) armDragForElement(id); else { clearDragSession(); setDraggingId(null); } }}
                  setDragOffset={setDragOffset} setResizingId={(id) => { if (id) clearDragSession(); setResizingId(id); }}
                  onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                  saveCurrentSelection={saveCurrentSelection}
                  onImageFileChange={(e, targetEl) => processUploadedImage(e.target.files[0], targetEl, boundedElements, pageMaxW, pageMaxH, onUpdateElement)}
                />
                {isNewsGridType(el.type) && (hasHeaderStack || photos.length > 0) && (
                  <div style={{ position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height, pointerEvents: 'none', zIndex: 4, boxSizing: 'border-box' }}>
                    {hasHeaderStack && (
                      <div style={{ width: '100%', background: bgColor || '#ffffff', padding: '2px 5px', boxSizing: 'border-box', borderBottom: '1px solid rgba(0,0,0,0.12)' }}>
                        {el.headline && (
                          <div className="satvika-headline" style={{ width: '100%', fontWeight: hlStyle.bold === false ? 500 : 900, fontSize: `${hlSize}px`, fontFamily: hlStyle.fontFamily || el.fontFamily, color: hlStyle.color || '#000000', background: hlStyle.bgColor || 'transparent', textAlign: hlStyle.align || 'justify', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: hlStyle.textShadow || HAIRLINE_WHITE_SHADOW }}>
                            {el.headline}
                          </div>
                        )}
                        {el.subHeadlines && (
                          <div className="satvika-subheadline" style={{ width: '100%', fontWeight: subStyle.bold === false ? 500 : 700, fontSize: `${subSize}px`, fontFamily: subStyle.fontFamily || el.fontFamily, color: subStyle.color || '#111111', background: subStyle.bgColor || 'transparent', textAlign: subStyle.align || 'left', marginTop: '2px', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: subStyle.textShadow || HAIRLINE_WHITE_SHADOW }}>
                            {el.subHeadlines}
                          </div>
                        )}
                      </div>
                    )}
                    {photos.map((p) => {
                      const isActivePhoto = el.activePhotoId === p.id;
                      const startPhotoDrag = (clientX, clientY) => {
                        if (!isPhotoMoveActive) { onSelectElement?.(el.id); return; }
                        clearDragSession();
                        onSelectElement?.(el.id);
                        onUpdateElement?.(el.id, { activePhotoId: p.id });
                        photoDragRef.current = { gridId: el.id, photoId: p.id, startX: clientX, startY: clientY, origX: p.x, origY: p.y };
                      };
                      return (
                        <img
                          key={p.id} src={p.url} alt=""
                          onMouseDown={(e) => { if (!isPhotoMoveActive) return; e.stopPropagation(); startPhotoDrag(e.clientX, e.clientY); }}
                          onTouchStart={(e) => { if (!isPhotoMoveActive) return; const t = e.touches?.[0]; if (!t) return; e.stopPropagation(); startPhotoDrag(t.clientX, t.clientY); }}
                          style={{ position: 'absolute', left: p.x, top: p.y, width: p.width, height: p.height, objectFit: 'cover', background: bgColor || '#ffffff', borderRadius: p.shape === 'ROUND' ? '50%' : '0px', pointerEvents: isPhotoMoveActive ? 'auto' : 'none', cursor: isPhotoMoveActive ? 'grab' : 'default', border: isActivePhoto ? '2px solid #ff9800' : '1px solid rgba(0,0,0,0.35)', zIndex: p.zIndex || 6, boxSizing: 'border-box' }}
                        />
                      );
                    })}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
