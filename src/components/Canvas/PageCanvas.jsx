import React, { useState, useRef, useEffect } from 'react';
import { getNewspaperDate } from '../../utils/dateEngine';
import { isNewsGridType } from '../../utils/appLayoutHelpers';
import { pushNeighborsOnResize } from '../../utils/autoPushEngine';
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

function getPhotoModelStyle(photo, bgColor) {
  const model = photo?.model || 'RECT_TOP_RIGHT';
  const isCircle = model === 'ROUND_FLOAT' || photo?.shape === 'ROUND' || photo?.shape === 'CIRCLE';
  const isOval = model === 'OVAL_FLOAT' || photo?.shape === 'OVAL';
  const isCard = model === 'CARD_FRAME';
  const isCenter = model === 'RECT_TOP_CENTER' || photo?.align === 'center';
  const align = isCenter
    ? 'center'
    : (model === 'RECT_TOP_LEFT' ? 'left' : (photo?.align === 'left' ? 'left' : 'right'));

  const w = Math.max(60, photo?.width || 115);
  const h = isCircle ? w : Math.max(56, photo?.height || 105);

  const base = {
    width: w + 'px',
    height: h + 'px',
    objectFit: 'cover',
    background: bgColor || '#ffffff',
    border: photo?.isActive
      ? '2px solid #ff9800'
      : (isCard ? '2px solid #37474f' : '1px solid rgba(0,0,0,0.35)'),
    borderRadius: isCircle ? '50%' : (isOval ? '999px' : (isCard ? '6px' : '2px')),
    boxSizing: 'border-box',
    padding: isCard ? '3px' : '0px'
  };

  if (isCenter) {
    return {
      ...base,
      display: 'block',
      float: 'none',
      margin: '4px auto 6px auto'
    };
  }

  return {
    ...base,
    display: 'block',
    float: align,
    margin: align === 'right' ? '3px 0 6px 10px' : '3px 10px 6px 0',
    shapeOutside: isCircle ? 'circle(50%)' : 'margin-box',
    shapeMargin: '6px'
  };
}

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
  isMobileView = false,
  scale = 1
}) {
  const { dateString } = getNewspaperDate();
  const canvasRef = useRef(null);
  const editableRefs = useRef({});
  const savedRangeRef = useRef(null);
  const lastStyledSpanRef = useRef(null);
  const holdTimerRef = useRef(null);
  const dragSessionRef = useRef(null);
  const photoDragRef = useRef(null);

  const pageMaxW = parseInt(dimensions?.width, 10) || 820;
  const pageMaxH = parseInt(dimensions?.minHeight, 10) || 1160;
  const innerRightLimit = Math.max(120, pageMaxW - 24);
  const safeScale = Number.isFinite(scale) && scale > 0.1 ? scale : 1;

  const [draggingId, setDraggingId] = useState(null);
  const [resizingId, setResizingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [, setDragOffset] = useState({ x: 0, y: 0 });
  const [armedPhotoModel, setArmedPhotoModel] = useState(null);
  const isPhotoMoveActive = activeTool === 'PHOTO_MOVE';

  const mastheadEl = pageNumber === 1 ? canvasElements.find((el) => el.isAutoMasthead) : null;
  const topStripEl = canvasElements.find((el) => el.isAutoTopStrip);
  const minGridTopY = Math.max(
    44,
    mastheadEl ? (mastheadEl.y || 12) + (mastheadEl.height || 76) + 36 : 44,
    topStripEl ? (topStripEl.y || 110) + (topStripEl.height || 26) + 8 : 44
  );

  const recordPointer = (clientX, clientY) => {
    if (typeof window !== 'undefined' && Number.isFinite(clientX) && Number.isFinite(clientY)) {
      window.__lastPointerClient = { x: clientX, y: clientY };
    }
  };

  const clearDragSession = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    dragSessionRef.current = null;
    photoDragRef.current = null;
  };

  useEffect(() => () => clearDragSession(), []);

  useEffect(() => {
    if ((activeTool === 'POINTER' || activeTool === 'PHOTO_MOVE') && !selectedShape) setEditingId(null);
  }, [activeTool, selectedShape]);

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
      const next = cur.startsWith(cleanBullet) ? cur : cleanBullet + ' ' + cur;
      boxNode.innerText = next;
      if (onUpdateElement && targetId) onUpdateElement(targetId, { text: next });
    };
    window.addEventListener('SATHVIKA_INSERT_BULLET', handleInsertBullet);
    return () => window.removeEventListener('SATHVIKA_INSERT_BULLET', handleInsertBullet);
  }, [selectedElementId, editingId, onUpdateElement]);

  useEffect(() => {
    const onFormat = (e) => applyExternalFormatAction({
      detail: e.detail,
      targetId: e.detail?.targetId || selectedElementId || editingId,
      editableRefs,
      savedRangeRef,
      lastStyledSpanRef,
      onUpdateElement,
      canvasElements
    });
    window.addEventListener('SATHVIKA_APPLY_FORMAT', onFormat);
    return () => window.removeEventListener('SATHVIKA_APPLY_FORMAT', onFormat);
  }, [selectedElementId, editingId, onUpdateElement, canvasElements]);
  const applyPhotoModelToGrid = (gridEl, modelId, targetPhotoId = null) => {
    if (!gridEl || !onUpdateElement) return;
    const photos = normalizeGridPhotos(gridEl);
    const colW = Math.max(120, (gridEl.width || 240) - 16);
    const isCircle = modelId === 'ROUND_FLOAT';
    const isOval = modelId === 'OVAL_FLOAT';
    const modelW = isCircle
      ? Math.min(115, Math.floor(colW * 0.65))
      : (modelId === 'RECT_TOP_CENTER' ? Math.min(180, Math.floor(colW * 0.85)) : Math.min(130, Math.floor(colW * 0.72)));
    const modelH = isCircle ? modelW : (isOval ? Math.max(76, Math.round(modelW * 0.75)) : 105);
    const modelAlign = modelId === 'RECT_TOP_LEFT' ? 'left' : (modelId === 'RECT_TOP_CENTER' ? 'center' : 'right');
    const modelShape = isCircle ? 'ROUND' : (isOval ? 'OVAL' : 'RECT');

    if (targetPhotoId && photos.some((p) => p.id === targetPhotoId)) {
      const nextPhotos = photos.map((p) => (
        p.id === targetPhotoId
          ? { ...p, model: modelId, shape: modelShape, align: modelAlign, width: modelW, height: modelH }
          : p
      ));
      onUpdateElement(gridEl.id, {
        photos: nextPhotos,
        activePhotoId: targetPhotoId,
        activePhotoModel: modelId,
        photoShape: modelShape,
        photoAlign: modelAlign,
        photoWidth: modelW,
        photoHeight: modelH
      });
      return;
    }

    const newPhotoId = 'pg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5);
    const newPhoto = {
      id: newPhotoId,
      url: '',
      src: '',
      model: modelId,
      shape: modelShape,
      align: modelAlign,
      width: modelW,
      height: modelH,
      x: modelAlign === 'right' ? Math.max(4, colW - modelW) : 4,
      y: 4,
      isActive: true
    };
    const nextPhotos = [...photos.map((p) => ({ ...p, isActive: false })), newPhoto];
    onUpdateElement(gridEl.id, {
      photos: nextPhotos,
      activePhotoId: newPhotoId,
      activePhotoModel: modelId,
      photoShape: modelShape,
      photoAlign: modelAlign,
      photoWidth: modelW,
      photoHeight: modelH
    });
  };

  const handlePhotoSlotClick = (e, gridEl, photoId = null) => {
    e.stopPropagation();
    if (photoId) onUpdateElement?.(gridEl.id, { activePhotoId: photoId });
    else onSelectElement?.(gridEl.id);
    if (armedPhotoModel) {
      applyPhotoModelToGrid(gridEl, armedPhotoModel, photoId);
      setArmedPhotoModel(null);
    }
  };

  useEffect(() => {
    const onPhotoGridAction = (e) => {
      const detail = e?.detail || {};
      const { action, model, targetGridId, targetPhotoId } = detail;
      if (!action) return;

      if (action === 'ARM_PLACE' || action === 'SELECT_MODEL') {
        setArmedPhotoModel(model || 'RECT_TOP_RIGHT');
        return;
      }

      if (action === 'SWAP_MODEL') {
        const gridId = targetGridId || selectedElementId;
        const gridEl = canvasElements.find((el) => el.id === gridId);
        if (gridEl) {
          applyPhotoModelToGrid(gridEl, model || 'RECT_TOP_RIGHT', targetPhotoId || gridEl.activePhotoId || null);
        }
        setArmedPhotoModel(model || 'RECT_TOP_RIGHT');
      }
    };
    window.addEventListener('SATHVIKA_PHOTO_GRID_ACTION', onPhotoGridAction);
    return () => window.removeEventListener('SATHVIKA_PHOTO_GRID_ACTION', onPhotoGridAction);
  }, [canvasElements, selectedElementId, onUpdateElement]);

  const clampElementToPaper = (el) => {
    if (!el) return el;
    if (el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead) return el;
    const minY = el.isMastheadSideSlot ? 10 : minGridTopY;
    const safeX = Math.max(20, Math.min(innerRightLimit - 70, el.x || 20));
    const maxW = isNewsGridType(el.type)
      ? Math.min(innerRightLimit - safeX, Math.max(90, el.width || 160))
      : Math.max(70, innerRightLimit - safeX);
    const safeW = Math.min(el.width || 240, maxW);
    const safeY = Math.max(minY, Math.min(pageMaxH - 24, el.y || minY));
    const safeH = Math.min(el.height || 120, Math.max(28, pageMaxH - 12 - safeY));
    return preserveNewsFields(el, { ...el, x: safeX, y: safeY, width: safeW, height: safeH });
  };

  const applyUpdateWithNeighborPush = (targetId, patch) => {
    if (!onUpdateElement || !targetId) return;
    onUpdateElement(targetId, patch);
    if (patch && ('width' in patch || 'height' in patch)) {
      const updatedList = canvasElements.map((el) => (el.id === targetId ? { ...el, ...patch } : el));
      const pushedList = pushNeighborsOnResize(updatedList, targetId, { gutter: 10, rawPaperWidth: pageMaxW });
      pushedList.forEach((nextEl) => {
        const prevEl = canvasElements.find((e) => e.id === nextEl.id);
        if (prevEl && nextEl.id !== targetId && (nextEl.x !== prevEl.x || nextEl.y !== prevEl.y)) {
          onUpdateElement(nextEl.id, { x: nextEl.x, y: nextEl.y });
        }
      });
    }
  };

  const armDragForElement = (id) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (photoDragRef.current || isPhotoMoveActive) return;
    if (!id || !canvasRef.current) {
      setDraggingId(null);
      dragSessionRef.current = null;
      return;
    }
    const targetEl = canvasElements.find((el) => el.id === id);
    if (!targetEl) return;
    const pt = window.__lastPointerClient || { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    const pointerX = (pt.x - rect.left) / safeScale;
    const pointerY = (pt.y - rect.top) / safeScale;
    dragSessionRef.current = {
      id,
      startedAt: Date.now(),
      startClientX: pt.x,
      startClientY: pt.y,
      offsetX: Math.max(0, pointerX - (targetEl.x || 20)),
      offsetY: Math.max(0, pointerY - (targetEl.y || 20)),
      holdReady: false,
      dragActive: false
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
      const dx = (clientX - pd.startX) / safeScale;
      const dy = (clientY - pd.startY) / safeScale;
      const photos = normalizeGridPhotos(gridEl);
      const nextPhotos = photos.map((p) => {
        if (p.id !== pd.photoId) return p;
        const nextX = Math.max(2, Math.min((gridEl.width || 240) - (p.width || 115) - 2, Math.round(pd.origX + dx)));
        const nextAlign = nextX > ((gridEl.width || 240) / 2) ? 'right' : 'left';
        return {
          ...p,
          x: nextX,
          y: Math.max(24, Math.min((gridEl.height || 200) - (p.height || 115) - 2, Math.round(pd.origY + dy))),
          align: nextAlign
        };
      });
      const cur = nextPhotos.find((p) => p.id === pd.photoId);
      onUpdateElement(pd.gridId, {
        photos: nextPhotos,
        activePhotoId: pd.photoId,
        photoX: cur?.x,
        photoY: cur?.y,
        textWrapTopOffset: (cur?.height || 115) + 8
      });
      return;
    }

    if (dragSessionRef.current && !resizingId) {
      const sess = dragSessionRef.current;
      const movedPx = Math.hypot(clientX - sess.startClientX, clientY - sess.startClientY);
      if (!sess.holdReady && movedPx > 14 && (Date.now() - sess.startedAt) < HOLD_DELAY_MS) {
        clearDragSession();
        setDraggingId(null);
        return;
      }
      if (sess.holdReady && !sess.dragActive && movedPx >= DRAG_START_THRESHOLD_PX) {
        sess.dragActive = true;
        setDraggingId(sess.id);
        setDragOffset({ x: sess.offsetX, y: sess.offsetY });
      }
      if (sess.dragActive) {
        const rect = canvasRef.current.getBoundingClientRect();
        const pointerX = (clientX - rect.left) / safeScale;
        const pointerY = (clientY - rect.top) / safeScale;
        const targetEl = canvasElements.find((el) => el.id === sess.id);
        const minY = targetEl?.isMastheadSideSlot ? 10 : minGridTopY;
        const elW = Math.min(targetEl?.width || 120, innerRightLimit - 20);
        const elH = targetEl?.height || 60;
        const newX = Math.max(20, Math.min(innerRightLimit - elW, pointerX - sess.offsetX));
        const newY = Math.max(minY, Math.min(pageMaxH - elH - 20, pointerY - sess.offsetY));
        onUpdateElement?.(sess.id, { x: newX, y: newY, width: elW });
      }
      return;
    }

    if (resizingId) {
      const rect = canvasRef.current.getBoundingClientRect();
      const pointerX = (clientX - rect.left) / safeScale;
      const pointerY = (clientY - rect.top) / safeScale;
      const targetEl = canvasElements.find((el) => el.id === resizingId);
      if (!targetEl) return;
      const parentGrid = (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE')
        ? canvasElements.find((g) => isNewsGridType(g.type) && (g.id === targetEl.parentRectId || Math.abs(g.x - targetEl.x) < 25))
        : null;
      const maxW = parentGrid ? Math.min(parentGrid.width, innerRightLimit - targetEl.x) : Math.max(70, innerRightLimit - targetEl.x);
      const newWidth = Math.max(70, Math.min(maxW, pointerX - targetEl.x));
      const newHeight = Math.max(28, Math.min(Math.max(30, pageMaxH - 24 - targetEl.y), pointerY - targetEl.y));
      if (targetEl.type === 'CIRCLE_PHOTO' || targetEl.type === 'CIRCLE') {
        const size = Math.max(60, Math.min(newWidth, newHeight, maxW, Math.max(30, pageMaxH - 24 - targetEl.y)));
        applyUpdateWithNeighborPush(resizingId, { width: size, height: size });
      } else {
        applyUpdateWithNeighborPush(resizingId, { width: newWidth, height: newHeight });
      }
    }
  };

  const handleMouseMove = (e) => updateElementPositionOrSize(e.clientX, e.clientY);
  const handleTouchMove = (e) => {
    if (e.touches && e.touches.length > 1) {
      stopDragOrResize();
      return;
    }
    const touch = e.touches?.[0];
    if (touch) updateElementPositionOrSize(touch.clientX, touch.clientY);
  };
  const stopDragOrResize = () => {
    clearDragSession();
    setDraggingId(null);
    setResizingId(null);
  };
  
  const boundedElements = canvasElements.map(clampElementToPaper);
  const scaledOuterW = Math.round(pageMaxW * safeScale) + 8;
  const scaledOuterH = Math.round(pageMaxH * safeScale) + 6;

  return (
    <div
      onMouseDown={(e) => recordPointer(e.clientX, e.clientY)}
      onTouchStart={(e) => { const t = e.touches?.[0]; if (t) recordPointer(t.clientX, t.clientY); }}
      onMouseMove={handleMouseMove}
      onMouseUp={stopDragOrResize}
      onTouchMove={handleTouchMove}
      onTouchEnd={stopDragOrResize}
      onTouchCancel={stopDragOrResize}
      style={{ flex: 1, width: '100%', background: '#444', overflow: 'auto', padding: '4px', boxSizing: 'border-box', WebkitOverflowScrolling: 'touch', position: 'relative' }}
    >
      <style>{`
        .satvika-headline, .satvika-subheadline { text-shadow: ${HAIRLINE_WHITE_SHADOW}; }
        .satvika-body-text { color: #000000 !important; font-family: "Noto Sans Telugu", "Gidugu", sans-serif; }
      `}</style>
      <div style={{ width: scaledOuterW + 'px', height: scaledOuterH + 'px', minHeight: scaledOuterH + 'px', position: 'relative', flexShrink: 0 }}>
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
            width: pageMaxW + 'px',
            minHeight: pageMaxH + 'px',
            background: bgColor,
            boxShadow: '0 0 12px rgba(0,0,0,0.5)',
            padding: '20px',
            fontFamily: selectedFont,
            boxSizing: 'border-box',
            position: 'relative',
            transform: 'scale(' + safeScale + ')',
            transformOrigin: 'top left',
            cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' ? 'text' : isPhotoMoveActive ? 'grab' : 'default'),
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
              <div style={{ color: '#d32f2f', fontSize: '14px' }}>{pageTitle || 'యువగళం దినపత్రిక'}</div>
              <div>తేదీ: {dateString}</div>
            </div>
          )}
          {children}
          {boundedElements.map((el) => {
            if (!isNewsGridType(el.type)) {
              return (
                <CanvasElementItem
                  key={el.id}
                  el={el}
                  pageNumber={pageNumber}
                  pageMaxW={pageMaxW}
                  pageMaxH={pageMaxH}
                  canvasElements={boundedElements}
                  selectedElementId={selectedElementId}
                  selectedFont={selectedFont}
                  fontSize={fontSize}
                  activeTool={activeTool}
                  selectedShape={selectedShape}
                  isMobileView={isMobileView}
                  editableRefs={editableRefs}
                  setEditingId={setEditingId}
                  setDraggingId={(id) => { if (id && !isPhotoMoveActive) armDragForElement(id); else { clearDragSession(); setDraggingId(null); } }}
                  setDragOffset={setDragOffset}
                  setResizingId={(id) => { if (id) clearDragSession(); setResizingId(id); }}
                  onSelectElement={onSelectElement}
                  onUpdateElement={onUpdateElement}
                  onDeleteElement={onDeleteElement}
                  saveCurrentSelection={saveCurrentSelection}
                  onImageFileChange={(e, targetEl) => {
                    const file = e.target?.files?.[0];
                    if (file) processUploadedImage(file, targetEl, boundedElements, pageMaxW, pageMaxH, onUpdateElement);
                  }}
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
                onMouseDown={(e) => {
                  if (!selectedShape && activeTool === 'POINTER' && !isPhotoMoveActive) {
                    e.stopPropagation();
                    onSelectElement?.(el.id);
                    armDragForElement(el.id);
                  }
                }}
                onClick={(e) => handlePhotoSlotClick(e, el, null)}
                style={{
                  position: 'absolute',
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  background: el.bgColor || bgColor || '#ffffff',
                  border: isSelectedGrid ? '2px solid #1976d2' : '1px solid #888',
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  zIndex: draggingId === el.id || resizingId === el.id ? 20 : 4,
                  touchAction: isSelectedGrid && activeTool === 'POINTER' ? 'none' : 'auto'
                }}
              >
                <div style={{ padding: '6px', flex: 1, overflow: 'hidden' }}>
                  {el.headline && (
                    <div className="satvika-headline" style={{ fontFamily: hlStyle.fontFamily || selectedFont, fontSize: hlPt1 + 'pt', fontWeight: 800, color: hlStyle.color || '#000', lineHeight: 1.15 }}>
                      {l1}
                    </div>
                  )}
                  {isTwoLines && l2 && (
                    <div className="satvika-headline" style={{ fontFamily: hlStyle.fontFamily || selectedFont, fontSize: hlPt2 + 'pt', fontWeight: 800, color: hlStyle.color || '#000', lineHeight: 1.15 }}>
                      {l2}
                    </div>
                  )}
                  {el.subHeadlines && (
                    <div className="satvika-subheadline" style={{ fontFamily: subStyle.fontFamily || selectedFont, fontSize: subPt + 'pt', fontWeight: 700, color: subStyle.color || '#222', marginTop: '2px' }}>
                      {el.subHeadlines}
                    </div>
                  )}
                  {el.dateLine && (
                    <div style={{ fontFamily: dateStyle.fontFamily || selectedFont, fontSize: (dateStyle.fontSize || 10) + 'pt', color: dateStyle.color || '#444', marginTop: '2px' }}>
                      {el.dateLine}
                    </div>
                  )}
                  {photos.map((p) => {
                    const src = p.url || p.src;
                    const modelStyle = getPhotoModelStyle(p, bgColor);
                    if (!src) {
                      return (
                        <div
                          key={p.id}
                          onClick={(e) => handlePhotoSlotClick(e, el, p.id)}
                          style={{
                            ...modelStyle,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '9px',
                            color: '#37474f',
                            background: '#eceff1',
                            textAlign: 'center'
                          }}
                        >
                          ఫోటో గ్రిడ్
                        </div>
                      );
                    }
                    return (
                      <img
                        key={p.id}
                        src={src}
                        alt=""
                        onClick={(e) => handlePhotoSlotClick(e, el, p.id)}
                        style={modelStyle}
                      />
                    );
                  })}
                  <div
                    ref={(node) => {
                      if (node) editableRefs.current[el.id] = node;
                      else delete editableRefs.current[el.id];
                    }}
                    contentEditable={activeTool === 'TEXT' || editingId === el.id}
                    suppressContentEditableWarning
                    onBlur={(e) => onUpdateElement?.(el.id, { text: e.currentTarget.innerText })}
                    className="satvika-body-text"
                    style={{ fontSize: (bodyStyle.fontSize || el.fontSize || fontSize || 9) + 'pt', lineHeight: 1.35, textAlign: el.textAlign || 'justify', whiteSpace: 'pre-wrap', marginTop: '4px' }}
                  >
                    {el.text || ''}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
