import React, { useState, useRef, useEffect } from 'react';
import { getNewspaperDate } from '../../utils/dateEngine';
import { isNewsGridType, computeMastheadBottomY } from '../../utils/appLayoutHelpers';
import { pushNeighborsOnResize } from '../../utils/autoPushEngine';
import { preserveNewsFields, fitSingleLineFontPx, normalizeGridPhotos } from '../../utils/leftToolPanelHelper';
import { applyExternalFormatAction, getSelectionRange } from './canvasFormatting';
import { processUploadedImage } from './canvasMediaUtils';
import CanvasElementItem from './CanvasElementItem';

const HOLD_DELAY_MS = 360, DRAG_START_THRESHOLD_PX = 8;
const HAIRLINE_WHITE_SHADOW = '0 0 1px #ffffff, 0 0 1.5px #ffffff, -0.6px -0.6px 0 #ffffff, 0.6px -0.6px 0 #ffffff, -0.6px 0.6px 0 #ffffff, 0.6px 0.6px 0 #ffffff';
const isGuideElement = (el) => Boolean(el && (el.isGuideLine || el.isAutoVerticalDivider || el.isAutoPageFrame || el.type === 'DIVIDER'));

function computeAutoFitPt(text = '', boxWidthPx = 400, minPt = 8.5, maxPt = 44, isHeadline = true) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return isHeadline ? 18 : 12;
  const usableW = Math.max(80, (Number(boxWidthPx) || 400) - 14);
  return Math.max(minPt, Math.min(maxPt, +((usableW / Math.max(1, clean.length * (isHeadline ? 0.66 : 0.58))) * 0.75).toFixed(1)));
}

function splitHeadlineIntoTwoLines(text = '') {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  if (words.length < 2) return [words.join(' '), ''];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function getPhotoModelStyle(photo, bgColor) {
  const model = photo?.model || 'RECT_TOP_RIGHT', isCircle = model === 'ROUND_FLOAT' || photo?.shape === 'ROUND' || photo?.shape === 'CIRCLE', isOval = model === 'OVAL_FLOAT' || photo?.shape === 'OVAL', isCard = model === 'CARD_FRAME', isCenter = model === 'RECT_TOP_CENTER' || photo?.align === 'center';
  const align = isCenter ? 'center' : (model === 'RECT_TOP_LEFT' ? 'left' : (photo?.align === 'left' ? 'left' : 'right'));
  const w = Math.max(60, photo?.width || 115), h = isCircle ? w : Math.max(56, photo?.height || 105);
  const base = { width: w + 'px', height: h + 'px', objectFit: 'cover', background: bgColor || '#ffffff', border: photo?.isActive ? '2px solid #ff9800' : (isCard ? '2px solid #37474f' : '1px solid rgba(0,0,0,0.35)'), borderRadius: isCircle ? '50%' : (isOval ? '999px' : (isCard ? '6px' : '2px')), boxSizing: 'border-box', padding: isCard ? '3px' : '0px' };
  if (isCenter) return { ...base, display: 'block', float: 'none', margin: '4px auto 6px auto' };
  return { ...base, display: 'block', float: align, margin: align === 'right' ? '3px 0 6px 10px' : '3px 10px 6px 0', shapeOutside: isCircle ? 'circle(50%)' : 'margin-box', shapeMargin: '6px' };
}

export default function PageCanvas({ pageTitle, pageNumber = 1, children, bgColor = '#ffffff', selectedFont = 'Gidugu', dimensions = { width: '820px', minHeight: '1160px' }, onCanvasClick, canvasElements = [], onUpdateElement, onDeleteElement, selectedElementId, onSelectElement, fontSize = 12, isMasterDesignMode = false, volume = 1, issue = 12, activeTool = 'POINTER', selectedShape = null, onClearShape, isMobileView = false, scale = 1 }) {
  const { dateString } = getNewspaperDate();
  const canvasRef = useRef(null), editableRefs = useRef({}), savedRangeRef = useRef(null), lastStyledSpanRef = useRef(null), holdTimerRef = useRef(null), dragSessionRef = useRef(null), photoDragRef = useRef(null);
  const pageMaxW = parseInt(dimensions?.width, 10) || 820, pageMaxH = parseInt(dimensions?.minHeight, 10) || 1160, innerRightLimit = Math.max(120, pageMaxW - 24), safeScale = Number.isFinite(scale) && scale > 0.1 ? scale : 1;
  const [draggingId, setDraggingId] = useState(null), [resizingId, setResizingId] = useState(null), [editingId, setEditingId] = useState(null), [, setDragOffset] = useState({ x: 0, y: 0 }), [armedPhotoModel, setArmedPhotoModel] = useState(null);
  const isPhotoMoveActive = activeTool === 'PHOTO_MOVE';

  const mastheadEl = pageNumber === 1 ? canvasElements.find((el) => el.isAutoMasthead) : null;
  const topStripEl = canvasElements.find((el) => el.isAutoTopStrip);
  const mastheadBottomY = pageNumber === 1 ? computeMastheadBottomY(canvasElements, mastheadEl?.y ?? 12, mastheadEl?.height ?? 76) : 0;
  const effectiveStripTop = pageNumber === 1 ? Math.max(Number(topStripEl?.y) || 110, mastheadBottomY + 10) : (Number(topStripEl?.y) || 44);
  const minGridTopY = Math.max(44, effectiveStripTop + (topStripEl?.height || 26) + 8);

  const recordPointer = (x, y) => { if (typeof window !== 'undefined' && Number.isFinite(x) && Number.isFinite(y)) window.__lastPointerClient = { x, y }; };
  const clearDragSession = () => { if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; } dragSessionRef.current = null; photoDragRef.current = null; };
  useEffect(() => () => clearDragSession(), []);
  useEffect(() => { if ((activeTool === 'POINTER' || activeTool === 'PHOTO_MOVE') && !selectedShape) setEditingId(null); }, [activeTool, selectedShape]);
  useEffect(() => { const id = editingId || (activeTool === 'TEXT' ? selectedElementId : null); if (id && editableRefs.current[id]) { const t = setTimeout(() => editableRefs.current[id]?.focus(), 15); return () => clearTimeout(t); } }, [editingId, selectedElementId, activeTool]);
  const saveCurrentSelection = () => { const r = getSelectionRange(null); if (r) savedRangeRef.current = r.cloneRange(); return r; };

  useEffect(() => {
    const onBullet = (e) => { const b = (e.detail?.bullet || '•').trim(), id = selectedElementId || editingId, node = id ? editableRefs.current[id] : null; if (!node) return; const cur = node.innerText || '', next = cur.startsWith(b) ? cur : b + ' ' + cur; node.innerText = next; onUpdateElement?.(id, { text: next }); };
    window.addEventListener('SATHVIKA_INSERT_BULLET', onBullet); return () => window.removeEventListener('SATHVIKA_INSERT_BULLET', onBullet);
  }, [selectedElementId, editingId, onUpdateElement]);

  useEffect(() => {
    const onFormat = (e) => applyExternalFormatAction({ detail: e.detail, targetId: e.detail?.targetId || selectedElementId || editingId, editableRefs, savedRangeRef, lastStyledSpanRef, onUpdateElement, canvasElements });
    window.addEventListener('SATHVIKA_APPLY_FORMAT', onFormat); return () => window.removeEventListener('SATHVIKA_APPLY_FORMAT', onFormat);
  }, [selectedElementId, editingId, onUpdateElement, canvasElements]);

  const applyPhotoModelToGrid = (gridEl, modelId, targetPhotoId = null) => {
    if (!gridEl || !onUpdateElement) return;
    const photos = normalizeGridPhotos(gridEl), colW = Math.max(120, (gridEl.width || 240) - 16), isCircle = modelId === 'ROUND_FLOAT', isOval = modelId === 'OVAL_FLOAT';
    const modelW = isCircle ? Math.min(115, Math.floor(colW * 0.65)) : (modelId === 'RECT_TOP_CENTER' ? Math.min(180, Math.floor(colW * 0.85)) : Math.min(130, Math.floor(colW * 0.72)));
    const modelH = isCircle ? modelW : (isOval ? Math.max(76, Math.round(modelW * 0.75)) : 105), modelAlign = modelId === 'RECT_TOP_LEFT' ? 'left' : (modelId === 'RECT_TOP_CENTER' ? 'center' : 'right'), modelShape = isCircle ? 'ROUND' : (isOval ? 'OVAL' : 'RECT');
    if (targetPhotoId && photos.some((p) => p.id === targetPhotoId)) { onUpdateElement(gridEl.id, { photos: photos.map((p) => (p.id === targetPhotoId ? { ...p, model: modelId, shape: modelShape, align: modelAlign, width: modelW, height: modelH } : p)), activePhotoId: targetPhotoId, activePhotoModel: modelId, photoShape: modelShape, photoAlign: modelAlign, photoWidth: modelW, photoHeight: modelH }); return; }
    const newPhotoId = 'pg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5);
    onUpdateElement(gridEl.id, { photos: [...photos.map((p) => ({ ...p, isActive: false })), { id: newPhotoId, url: '', src: '', model: modelId, shape: modelShape, align: modelAlign, width: modelW, height: modelH, x: modelAlign === 'right' ? Math.max(4, colW - modelW) : 4, y: 4, isActive: true }], activePhotoId: newPhotoId, activePhotoModel: modelId, photoShape: modelShape, photoAlign: modelAlign, photoWidth: modelW, photoHeight: modelH });
  };

  const handlePhotoSlotClick = (e, gridEl, photoId = null) => { e.stopPropagation(); if (photoId) onUpdateElement?.(gridEl.id, { activePhotoId: photoId }); else onSelectElement?.(gridEl.id); if (armedPhotoModel) { applyPhotoModelToGrid(gridEl, armedPhotoModel, photoId); setArmedPhotoModel(null); } };

  useEffect(() => {
    const onAct = (e) => { const { action, model, targetGridId, targetPhotoId } = e?.detail || {}; if (!action) return; if (action === 'ARM_PLACE' || action === 'SELECT_MODEL') { setArmedPhotoModel(model || 'RECT_TOP_RIGHT'); return; } if (action === 'SWAP_MODEL') { const g = canvasElements.find((el) => el.id === (targetGridId || selectedElementId)); if (g) applyPhotoModelToGrid(g, model || 'RECT_TOP_RIGHT', targetPhotoId || g.activePhotoId || null); setArmedPhotoModel(model || 'RECT_TOP_RIGHT'); } };
    window.addEventListener('SATHVIKA_PHOTO_GRID_ACTION', onAct); return () => window.removeEventListener('SATHVIKA_PHOTO_GRID_ACTION', onAct);
  }, [canvasElements, selectedElementId, onUpdateElement]);
