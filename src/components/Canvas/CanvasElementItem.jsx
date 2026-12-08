import React from 'react';
import { handleTextFlow } from '../../utils/gridEngine';
import { calculateSingleLineFontSize, isNewsGridType } from '../../App';
import { getBoldCssValues } from './canvasFormatting';
import { getOverlappingImages } from './canvasMediaUtils';

export default function CanvasElementItem({
  el, pageNumber, pageMaxW, pageMaxH, canvasElements, selectedElementId,
  selectedFont, fontSize, activeTool, selectedShape, isMobileView,
  editableRefs, setEditingId, setDraggingId, setDragOffset, setResizingId,
  onSelectElement, onUpdateElement, onDeleteElement, onImageFileChange, saveCurrentSelection
}) {
  const isSelected = selectedElementId === el.id;
  const isGrid = isNewsGridType(el.type);
  const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO';
  const isHeader = el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE';
  const isTextEditableBox = isGrid || isHeader;
  const overlappingImages = isGrid ? getOverlappingImages(el, canvasElements) : [];
  const isPageOne = pageNumber === 1;

  const clampedW = Math.max(60, Math.min(pageMaxW - 40, el.width || 150));
  const clampedH = Math.max(24, Math.min(pageMaxH - 40, el.height || 100));
  const clampedX = Math.max(20, Math.min(pageMaxW - clampedW - 20, el.x || 20));
  const clampedY = Math.max(20, Math.min(pageMaxH - clampedH - 20, el.y || 20));

  const linkedHeaders = isGrid
    ? canvasElements.filter(h => (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') && (h.parentRectId === el.id || Math.abs(h.x - el.x) < 25))
    : [];
  const hasLinkedHeaders = linkedHeaders.length > 0;
  const headersBottom = hasLinkedHeaders ? Math.max(...linkedHeaders.map(h => h.y + h.height)) : clampedY;
  const topOffsetForNewsText = isGrid && hasLinkedHeaders ? Math.max(4, Math.min(120, (headersBottom - clampedY) + 4)) : 4;
  const effectiveHeight = isGrid && hasLinkedHeaders ? Math.max(80, (clampedY + clampedH) - headersBottom) : clampedH;

  const activePtSize = typeof el.fontSize === 'number' ? el.fontSize : (isSelected ? fontSize : 12);
  const activeElFont = el.fontFamily || selectedFont;
  const elBoldCss = getBoldCssValues(el.boldStyle || (el.type === 'HEADLINE' ? 'EXTRA_BOLD' : (el.type === 'SUB_HEADLINE' ? 'MEDIUM_BOLD' : 'NORMAL')));
  const flowResult = (isGrid && isPageOne && el.text) ? handleTextFlow(el.text, effectiveHeight, activePtSize, 1) : { page1Content: el.text };
  const currentZoom = el.photoZoom || 1;
  const currentOffsetY = el.photoOffsetY || 0;
  const computedHeight = el.type === 'HEADLINE' ? Math.max(36, clampedH || 40) : (el.type === 'SUB_HEADLINE' ? Math.max(30, clampedH || 32) : clampedH);
  const gridBorderStyle = el.type === 'DOUBLE_COL' ? '1px solid #888' : ((el.type === 'L_SHAPE' || el.type === 'L_SHAPE_OPP') ? '1px solid #666' : (isGrid && !hasLinkedHeaders ? '1px dashed #bbb' : 'none'));

  return (
    <div
      onMouseDown={(e) => {
        if (selectedShape) return;
        if (activeTool === 'TEXT') {
          e.stopPropagation();
          if (onSelectElement) onSelectElement(el.id);
          if (isTextEditableBox) { setEditingId(el.id); setTimeout(() => editableRefs.current[el.id]?.focus(), 0); }
          return;
        }
        if (activeTool !== 'POINTER') return;
        e.stopPropagation();
        if (onSelectElement) onSelectElement(el.id);
        const rect = e.currentTarget.getBoundingClientRect();
        setDragOffset({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setDraggingId(el.id);
      }}
      onClick={(e) => {
        if (selectedShape) return;
        if (activeTool !== 'POINTER' && activeTool !== 'TEXT') return;
        e.stopPropagation();
        if (onSelectElement) onSelectElement(el.id);
        if (isTextEditableBox) { setEditingId(el.id); setTimeout(() => editableRefs.current[el.id]?.focus(), 0); }
      }}
      style={{
        position: 'absolute', left: `${clampedX}px`, top: `${clampedY}px`, width: `${clampedW}px`, height: `${computedHeight}px`, minHeight: `${computedHeight}px`,
        maxWidth: `${pageMaxW - clampedX - 20}px`, border: isSelected ? '1.5px solid #1976d2' : gridBorderStyle, background: isPhoto ? 'transparent' : (el.bgColor || 'transparent'),
        color: el.color || '#000', borderRadius: el.type === 'CIRCLE' || el.type === 'CIRCLE_PHOTO' ? '50%' : el.type === 'OVAL' ? '50% / 30%' : '0px',
        padding: '0px', margin: '0px', boxSizing: 'border-box', cursor: selectedShape ? 'crosshair' : (activeTool === 'TEXT' && isTextEditableBox ? 'text' : (activeTool === 'POINTER' ? 'move' : 'default')),
        zIndex: isPhoto ? 12 : (isHeader ? 8 : 4), overflow: 'hidden', userSelect: 'text'
      }}
    >
      
