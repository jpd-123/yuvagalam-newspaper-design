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
    const safeY = Math.max(20, Math.min(pageMaxH - 40, el.y || 20));
    const maxH = Math.max(28, pageMaxH - 24 - safeY);
    const safeH = Math.min(el.height || 120, maxH);
    return { ...el, x: safeX, y: safeY, width: safeW, height: safeH };
  };

  // ఒత్తి పట్టి + వేలు నిజంగా కదిలిన తర్వాతే పొజిషన్ మారేలా లాక్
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

  const updateElementPositionOrSize = (clientX, clientY) => {
    recordPointer(clientX, clientY);
    if (!canvasRef.current || activeTool === 'TEXT' || selectedShape) return;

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
        const targetEl = canvasElements.find(el => el.id === sess.id);
        const elW = Math.min(targetEl?.width || 120, innerRightLimit - 20);
        const elH = targetEl?.height || 60;
        const newX = Math.max(20, Math.min(innerRightLimit - elW, pointerX - sess.offsetX));
        const newY = Math.max(20, Math.min(pageMaxH - elH - 20, pointerY - sess.offsetY));
        if (onUpdateElement) onUpdateElement(sess.id, { x: newX, y: newY, width: elW });
      }
      return;
    }

    if (resizingId) {
      const rect = canvasRef.current.getBoundingClientRect();
      const pointerX = (clientX - rect.left) / safeScale;
      const pointerY = (clientY - rect.top) / safeScale;
      const targetEl = canvasElements.find(el => el.id === resizingId);
      if (!targetEl) return;
      const parentGrid = (targetEl.type === 'HEADLINE' || targetEl.type === 'SUB_HEADLINE')
        ? canvasElements.find(g => isNewsGridType(g.type) && (g.id === targetEl.parentRectId || Math.abs(g.x - targetEl.x) < 25))
        : null;
      const maxAllowedWidth = parentGrid
        ? Math.min(parentGrid.width, innerRightLimit - targetEl.x)
        : Math.max(70, innerRightLimit - targetEl.x);
      const newWidth = Math.max(70, Math.min(maxAllowedWidth, pointerX - targetEl.x));
      const newHeight = Math.max(28, Math.min(Math.max(30, pageMaxH - 24 - targetEl.y), pointerY - targetEl.y));
      if (targetEl.type === 'CIRCLE_PHOTO' || targetEl.type === 'CIRCLE') {
        const size = Math.max(60, Math.min(newWidth, newHeight, maxAllowedWidth, Math.max(30, pageMaxH - 24 - targetEl.y)));
        if (onUpdateElement) onUpdateElement(resizingId, { width: size, height: size });
      } else if (onUpdateElement) {
        onUpdateElement(resizingId, { width: newWidth, height: newHeight });
      }
    }
  };

  const handleMouseMove = (e) => updateElementPositionOrSize(e.clientX, e.clientY);

  const handleTouchMove = (e) => {
    if (e.touches && e.touches.length > 1) {
      stopDragOrResize();
      return;
    }
    const touch = e.touches && e.touches[0];
    if (!touch) return;
    updateElementPositionOrSize(touch.clientX, touch.clientY);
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
      onTouchStart={(e) => {
        const t = e.touches?.[0];
        if (t) recordPointer(t.clientX, t.clientY);
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={stopDragOrResize}
      onTouchMove={handleTouchMove}
      onTouchEnd={stopDragOrResize}
      onTouchCancel={stopDragOrResize}
      style={{
        flex: 1,
        width: '100%',
        background: '#444',
        overflow: 'auto',
        padding: '4px',
        boxSizing: 'border-box',
        WebkitOverflowScrolling: 'touch'
      }}
    >
      <div
        style={{
          width: `${scaledOuterW}px`,
          height: `${scaledOuterH}px`,
          minHeight: `${scaledOuterH}px`,
          position: 'relative',
          flexShrink: 0
        }}
      >
        <div
          ref={canvasRef}
          onClick={(e) => {
            recordPointer(e.clientX, e.clientY);
            if (selectedShape) {
              if (onCanvasClick) onCanvasClick(e);
              if (onClearShape) onClearShape();
              return;
            }
            if (activeTool === 'TEXT' || editingId !== null) return;
            if (activeTool === 'POINTER') setEditingId(null);
            if (onCanvasClick) onCanvasClick(e);
          }}
          style={{
            width: `${pageMaxW}px`,
            minHeight: `${pageMaxH}px`,
            background: bgColor,
            boxShadow: '0 0 12px rgba(0,0,0,0.5)',
            padding: '20px',
            fontFamily: selectedFont,
            boxSizing: 'border-box',
            position: 'relative',
            transform: `scale(${safeScale})`,
            transformOrigin: 'top left',
            cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' ? 'text' : 'default'),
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
          {boundedElements.map((el) => (
            <CanvasElementItem
              key={el.id} el={el} pageNumber={pageNumber} pageMaxW={pageMaxW} pageMaxH={pageMaxH}
              canvasElements={boundedElements} selectedElementId={selectedElementId} selectedFont={selectedFont}
              fontSize={fontSize} activeTool={activeTool} selectedShape={selectedShape} isMobileView={isMobileView}
              editableRefs={editableRefs} setEditingId={setEditingId}
              setDraggingId={(id) => {
                if (id) armDragForElement(id);
                else {
                  clearDragSession();
                  setDraggingId(null);
                }
              }}
              setDragOffset={setDragOffset}
              setResizingId={(id) => {
                if (id) clearDragSession();
                setResizingId(id);
              }}
              onSelectElement={onSelectElement}
              onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement} saveCurrentSelection={saveCurrentSelection}
              onImageFileChange={(e, targetEl) => processUploadedImage(e.target.files[0], targetEl, boundedElements, pageMaxW, pageMaxH, onUpdateElement)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
