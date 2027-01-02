import React, { useState, useRef, useEffect } from 'react';
import { getNewspaperDate } from '../../utils/dateEngine';
import { isNewsGridType, computeMastheadBottomY } from '../../utils/appLayoutHelpers';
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
  const align = isCenter ? 'center' : (model === 'RECT_TOP_LEFT' ? 'left' : (photo?.align === 'left' ? 'left' : 'right'));
  const w = Math.max(60, photo?.width || 115);
  const h = isCircle ? w : Math.max(56, photo?.height || 105);
  const base = {
    width: w + 'px', height: h + 'px', objectFit: 'cover', background: bgColor || '#ffffff',
    border: photo?.isActive ? '2px solid #ff9800' : (isCard ? '2px solid #37474f' : '1px solid rgba(0,0,0,0.35)'),
    borderRadius: isCircle ? '50%' : (isOval ? '999px' : (isCard ? '6px' : '2px')),
    boxSizing: 'border-box', padding: isCard ? '3px' : '0px'
  };
  if (isCenter) return { ...base, display: 'block', float: 'none', margin: '4px auto 6px auto' };
  return { ...base, display: 'block', float: align, margin: align === 'right' ? '3px 0 6px 10px' : '3px 10px 6px 0', shapeOutside: isCircle ? 'circle(50%)' : 'margin-box', shapeMargin: '6px' };
}

export default function PageCanvas({
  pageTitle, pageNumber = 1, children, bgColor = '#ffffff', selectedFont = 'Gidugu',
  dimensions = { width: '820px', minHeight: '1160px' }, onCanvasClick, canvasElements = [],
  onUpdateElement, onDeleteElement, selectedElementId, onSelectElement, fontSize = 12,
  isMasterDesignMode = false, volume = 1, issue = 12, activeTool = 'POINTER',
  selectedShape = null, onClearShape, isMobileView = false, scale = 1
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
  const mastheadBottomY = pageNumber === 1
    ? computeMastheadBottomY(canvasElements, mastheadEl?.y ?? 12, mastheadEl?.height ?? 76)
    : 0;
  const effectiveStripTop = pageNumber === 1
    ? Math.max(Number(topStripEl?.y) || 110, mastheadBottomY + 10)
    : (Number(topStripEl?.y) || 44);
  const minGridTopY = Math.max(44, effectiveStripTop + (topStripEl?.height || 26) + 8);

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
      const next = cur.startsWith(cleanBullet) ? cur : cleanBullet + ' ' + cur;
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

  const applyPhotoModelToGrid = (gridEl, modelId, targetPhotoId = null) => {
    if (!gridEl || !onUpdateElement) return;
    const photos = normalizeGridPhotos(gridEl);
    const colW = Math.max(120, (gridEl.width || 240) - 16);
    const isCircle = modelId === 'ROUND_FLOAT';
    const isOval = modelId === 'OVAL_FLOAT';
    const modelW = isCircle ? Math.min(115, Math.floor(colW * 0.65)) : (modelId === 'RECT_TOP_CENTER' ? Math.min(180, Math.floor(colW * 0.85)) : Math.min(130, Math.floor(colW * 0.72)));
    const modelH = isCircle ? modelW : (isOval ? Math.max(76, Math.round(modelW * 0.75)) : 105);
    const modelAlign = modelId === 'RECT_TOP_LEFT' ? 'left' : (modelId === 'RECT_TOP_CENTER' ? 'center' : 'right');
    const modelShape = isCircle ? 'ROUND' : (isOval ? 'OVAL' : 'RECT');
    if (targetPhotoId && photos.some((p) => p.id === targetPhotoId)) {
      onUpdateElement(gridEl.id, {
        photos: photos.map((p) => (p.id === targetPhotoId ? { ...p, model: modelId, shape: modelShape, align: modelAlign, width: modelW, height: modelH } : p)),
        activePhotoId: targetPhotoId, activePhotoModel: modelId, photoShape: modelShape, photoAlign: modelAlign, photoWidth: modelW, photoHeight: modelH
      });
      return;
    }
    const newPhotoId = 'pg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5);
    const newPhoto = { id: newPhotoId, url: '', src: '', model: modelId, shape: modelShape, align: modelAlign, width: modelW, height: modelH, x: modelAlign === 'right' ? Math.max(4, colW - modelW) : 4, y: 4, isActive: true };
    onUpdateElement(gridEl.id, {
      photos: [...photos.map((p) => ({ ...p, isActive: false })), newPhoto],
      activePhotoId: newPhotoId, activePhotoModel: modelId, photoShape: modelShape, photoAlign: modelAlign, photoWidth: modelW, photoHeight: modelH
    });
  };

  const handlePhotoSlotClick = (e, gridEl, photoId = null) => {
    e.stopPropagation();
    if (photoId) onUpdateElement?.(gridEl.id, { activePhotoId: photoId });
    else onSelectElement?.(gridEl.id);
    if (armedPhotoModel) { applyPhotoModelToGrid(gridEl, armedPhotoModel, photoId); setArmedPhotoModel(null); }
  };

  useEffect(() => {
    const onPhotoGridAction = (e) => {
      const { action, model, targetGridId, targetPhotoId } = e?.detail || {};
      if (!action) return;
      if (action === 'ARM_PLACE' || action === 'SELECT_MODEL') { setArmedPhotoModel(model || 'RECT_TOP_RIGHT'); return; }
      if (action === 'SWAP_MODEL') {
        const gridEl = canvasElements.find((el) => el.id === (targetGridId || selectedElementId));
        if (gridEl) applyPhotoModelToGrid(gridEl, model || 'RECT_TOP_RIGHT', targetPhotoId || gridEl.activePhotoId || null);
        setArmedPhotoModel(model || 'RECT_TOP_RIGHT');
      }
    };
    window.addEventListener('SATHVIKA_PHOTO_GRID_ACTION', onPhotoGridAction);
    return () => window.removeEventListener('SATHVIKA_PHOTO_GRID_ACTION', onPhotoGridAction);
  }, [canvasElements, selectedElementId, onUpdateElement]);
