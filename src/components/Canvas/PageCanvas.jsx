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
