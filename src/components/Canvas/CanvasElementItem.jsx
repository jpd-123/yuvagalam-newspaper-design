import React from 'react';
import { handleTextFlow } from '../../utils/gridEngine';
import { calculateSingleLineFontSize, isNewsGridType } from '../../App';
import { getBoldCssValues } from './canvasFormatting';
import { getOverlappingImages } from './canvasMediaUtils';

function estimateSubHeadlineLines(text = '', width = 260, pt = 14) {
  const clean = String(text || '');
  const usableW = Math.max(80, (Number(width) || 260) - 16);
  const charW = Math.max(5.5, (Number(pt) || 14) * 0.65);
  const charsPerLine = Math.max(8, Math.floor(usableW / charW));
  const lines = clean.split('\n');
  let count = 0;
  for (const line of lines) {
    const len = line.trim().length;
    count += len === 0 ? 1 : Math.ceil(len / charsPerLine);
  }
  return Math.max(1, count);
}

function combineTextShadows(baseShadow = '', extraShadow = '') {
  const parts = [];
  if (extraShadow && extraShadow !== 'none') parts.push(extraShadow.trim());
  if (baseShadow && baseShadow !== 'none') parts.push(baseShadow.trim());
  return parts.length > 0 ? parts.join(', ') : 'none';
}

export default function CanvasElementItem({
  el, pageNumber, pageMaxW, pageMaxH, canvasElements, selectedElementId,
  selectedFont, fontSize, activeTool, selectedShape, isMobileView,
  editableRefs, setEditingId, setDraggingId, setDragOffset, setResizingId,
  onSelectElement, onUpdateElement, onDeleteElement, onImageFileChange, saveCurrentSelection
}) {
  const isSelected = selectedElementId === el.id;
  const isGrid = isNewsGridType(el.type);
  const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO';
  const isHeadline = el.type === 'HEADLINE';
  const isSubHeadline = el.type === 'SUB_HEADLINE';
  const isHeader = isHeadline || isSubHeadline;
  const isTextEditableBox = isGrid || isHeader || el.type === 'DATE_LINE';
  const overlappingImages = isGrid ? getOverlappingImages(el, canvasElements) : [];
  const isPageOne = pageNumber === 1;

  const clampedW = Math.max(60, Math.min(pageMaxW - 40, el.width || 150));

  const activePtSize =
    typeof el.fontSize === 'number'
      ? el.fontSize
      : isSelected
        ? fontSize
        : isHeadline
          ? 18
          : isSubHeadline
            ? 14
            : 12;
  const activeElFont = el.fontFamily || selectedFont;

  const subHeadlineLineCount = isSubHeadline
    ? estimateSubHeadlineLines(el.text || '', clampedW, activePtSize)
    : 1;
  const dynamicSubHeadlineH = isSubHeadline
    ? Math.max(30, subHeadlineLineCount * Math.max(18, Math.round(activePtSize * 1.35)) + 10)
    : null;

  const baseElementHeight = dynamicSubHeadlineH || el.height || (isHeadline ? 40 : 100);
  const rawClampedH = Math.max(24, Math.min(pageMaxH - 40, baseElementHeight));

  const parentGridForThis =
    !isGrid && el.parentRectId
      ? canvasElements.find((g) => g.id === el.parentRectId && isNewsGridType(g.type))
      : null;

  const rawClampedX = Math.max(20, Math.min(pageMaxW - clampedW - 20, el.x || 20));
  const clampedX = parentGridForThis
    ? Math.max(
        parentGridForThis.x + 4,
        Math.min(parentGridForThis.x + parentGridForThis.width - clampedW - 4, rawClampedX)
      )
    : rawClampedX;

  const linkedHeaders = isGrid
    ? canvasElements.filter(
        (h) =>
          (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') &&
          (h.parentRectId === el.id || Math.abs((h.x || 0) - (el.x || 0)) < 25)
      )
    : [];
  const hasLinkedHeaders = linkedHeaders.length > 0;
  const headersBottom = hasLinkedHeaders
    ? Math.max(
        ...linkedHeaders.map((h) => {
          const hPt = typeof h.fontSize === 'number' ? h.fontSize : 14;
          const hLines =
            h.type === 'SUB_HEADLINE'
              ? estimateSubHeadlineLines(h.text || '', h.width || clampedW, hPt)
              : 1;
          const hEffH =
            h.type === 'SUB_HEADLINE'
              ? Math.max(30, hLines * Math.max(18, Math.round(hPt * 1.35)) + 10)
              : h.height || 36;
          return (h.y || 0) + hEffH;
        })
      )
    : 0;

  const minPhotoTopBelowHeaders =
    isPhoto && !el.parentRectId
      ? (() => {
          const parentGrid = canvasElements.find(
            (g) =>
              isNewsGridType(g.type) &&
              clampedX >= g.x - 15 &&
              clampedX <= g.x + g.width + 15
          );
          if (!parentGrid) return 20;
          const gridHeaders = canvasElements.filter(
            (h) =>
              (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') &&
              (h.parentRectId === parentGrid.id || Math.abs((h.x || 0) - (parentGrid.x || 0)) < 25)
          );
          if (!gridHeaders.length) return 20;
          return Math.max(...gridHeaders.map((h) => (h.y || 0) + (h.height || 36))) + 6;
        })()
      : 20;

  const baseY = Math.max(20, Math.min(pageMaxH - rawClampedH - 20, el.y || 20));
  const clampedY = isPhoto ? Math.max(baseY, minPhotoTopBelowHeaders) : baseY;

  const autoExpandedHeight = (() => {
    if (!isGrid || isPageOne) return rawClampedH;
    const cols = el.type === 'DOUBLE_COL' ? 2 : 1;
    const colW = Math.max(110, (clampedW - 16 - (cols - 1) * 12) / cols);
    const charsPerLine = Math.max(14, Math.floor(colW / (activePtSize * 0.72)));
    const lines = Math.ceil((el.text || '').length / charsPerLine);
    const totalLinesPerCol = Math.max(4, Math.ceil(lines / cols) + 1);
    const neededBodyH = totalLinesPerCol * (activePtSize * 1.45) + 28;
    const headerSpace = hasLinkedHeaders ? Math.max(0, headersBottom - clampedY + 8) : 0;
    return Math.max(rawClampedH, Math.ceil(neededBodyH + headerSpace));
  })();

  const clampedH = autoExpandedHeight;
  const topOffsetForNewsText =
    isGrid && hasLinkedHeaders ? Math.max(4, Math.min(180, headersBottom - clampedY + 4)) : 4;
  const effectiveHeight =
    isGrid && hasLinkedHeaders ? Math.max(80, clampedY + clampedH - headersBottom) : clampedH;

  const elBoldCss = getBoldCssValues(
    el.boldStyle || (isHeadline ? 'EXTRA_BOLD' : isSubHeadline ? 'MEDIUM_BOLD' : 'NORMAL')
  );

  const autoHeaderShadow = isHeadline
    ? '1px 1px 2px rgba(0, 0, 0, 0.38), 0 0 1px rgba(0, 0, 0, 0.28)'
    : isSubHeadline
      ? '0 1px 1.5px rgba(0, 0, 0, 0.32)'
      : 'none';

  const effectiveTextShadow =
    el.hasTextShadow === false
      ? elBoldCss.textShadow || 'none'
      : combineTextShadows(elBoldCss.textShadow, el.textShadow || autoHeaderShadow);

  const flowResult =
    isGrid && isPageOne && el.text
      ? handleTextFlow(el.text, effectiveHeight, activePtSize, 1)
      : { page1Content: el.text };
  const currentZoom = el.photoZoom || 1;
  const currentOffsetY = el.photoOffsetY || 0;
  const computedHeight = isHeadline
    ? Math.max(36, clampedH || 40)
    : isSubHeadline
      ? Math.max(30, dynamicSubHeadlineH || clampedH || 32)
      : clampedH;
  const gridBorderStyle =
    el.type === 'DOUBLE_COL'
      ? '1px solid #888'
      : el.type === 'L_SHAPE' || el.type === 'L_SHAPE_OPP'
        ? '1px solid #666'
        : isGrid && !hasLinkedHeaders
          ? '1px dashed #bbb'
          : 'none';

  const handleGridModelSwitch = (nextType) => {
    if (!onUpdateElement) return;
    const nextWidth =
      nextType === 'SINGLE_COL'
        ? Math.max(180, Math.min(pageMaxW - 40, clampedW))
        : nextType === 'DOUBLE_COL' || nextType === 'L_SHAPE' || nextType === 'L_SHAPE_OPP'
          ? Math.max(320, Math.min(pageMaxW - 40, clampedW))
          : clampedW;
    const nextX = Math.max(20, Math.min(pageMaxW - nextWidth - 20, clampedX));
    onUpdateElement(el.id, { type: nextType, width: nextWidth, x: nextX });
  };

  const startDragAtClientPoint = (clientX, clientY, targetNode) => {
    if (onSelectElement) onSelectElement(el.id);
    setEditingId(null);
    const rect = targetNode.getBoundingClientRect();
    setDragOffset({ x: clientX - rect.left, y: clientY - rect.top });
    setDraggingId(el.id);
  };
