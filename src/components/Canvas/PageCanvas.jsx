import React, { useState, useRef, useEffect } from 'react';
import { getNewspaperDate } from '../../utils/dateEngine';
import { isNewsGridType } from '../../utils/appLayoutHelpers';
import { applyExternalFormatAction, getSelectionRange } from './canvasFormatting';
import { processUploadedImage } from './canvasMediaUtils';
import CanvasElementItem from './CanvasElementItem';

const HOLD_DELAY_MS = 380;
const DRAG_START_THRESHOLD_PX = 8;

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

  const pageMaxW = parseInt(dimensions?.width, 10) || 820;
  const pageMaxH = parseInt(dimensions?.minHeight, 10) || 1160;
  const innerRightLimit = Math.max(120, pageMaxW - 24);
  const safeScale = Number.isFinite(scale) && scale > 0.1 ? scale : 1;

  const [draggingId, setDraggingId] = useState(null);
  const [resizingId, setResizingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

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
  };

  useEffect(() => () => clearDragSession(), []);

  useEffect(() => {
    if (activeTool === 'POINTER' && !selectedShape) setEditingId(null);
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
      const currentText = boxNode.innerText || '';
      const cleanBullet = bulletChar.trim();
      const prefixedText = currentText.startsWith(cleanBullet) ? currentText : `${cleanBullet} ${currentText}`;
      boxNode.innerText = prefixedText;
      if (onUpdateElement && targetId) onUpdateElement(targetId, { text: prefixedText });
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
    const maxW = Math.max(70, innerRightLimit - safeX);
    const safeW = Math.min(el.width || 240, maxW);
    const safeY = Math.max(6, Math.min(pageMaxH - 24, el.y || 20));
    const maxH = Math.max(28, pageMaxH - 12 - safeY);
    const safeH = Math.min(el.height || 120, maxH);
    return { ...el, x: safeX, y: safeY, width: safeW, height: safeH };
  };

  const armDragForElement = (id) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!id || !canvasRef.current) {
      setDraggingId(null);
      dragSessionRef.current = null;
      return;
    }
    const targetEl = canvasElements.find(el => el.id === id);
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
      origElX: targetEl.x || 20,
      origElY: targetEl.y || 20,
      offsetX: Math.max(0, pointerX - (targetEl.x || 20)),
      offsetY: Math.max(0, pointerY - (targetEl.y || 20)),
      holdReady: false,
      dragActive: false
    };

    holdTimerRef.current = setTimeout(() => {
      if (dragSessionRef.current && dragSessionRef.current.id === id) {
        dragSessionRef.current.holdReady = true;
      }
      holdTimerRef.current = null;
    }, HOLD_DELAY_MS);
  };
