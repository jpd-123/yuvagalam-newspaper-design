import React from 'react';
import { isNewsGridType, calculateSingleLineFontSize } from '../../utils/appLayoutHelpers';

function estimateSubHeadlineLines(text = '', width = 300, pt = 14) {
  const clean = String(text || '');
  const usableW = Math.max(70, (Number(width) || 300) - 14);
  const charsPerLine = Math.max(6, Math.floor(usableW / Math.max(5.5, (Number(pt) || 14) * 0.65)));
  let total = 0;
  for (const para of clean.split('\n')) {
    const len = para.trim().length;
    total += len === 0 ? 1 : Math.ceil(len / charsPerLine);
  }
  return Math.max(1, total);
}

function getBoldCssValues(boldStyle = 'NORMAL') {
  if (boldStyle === 'EXTRA_BOLD') {
    return { fontWeight: 900, webkitTextStroke: '0.4px currentColor', textShadow: '0 0 1px rgba(0,0,0,0.35)' };
  }
  if (boldStyle === 'MEDIUM_BOLD') {
    return { fontWeight: 700, webkitTextStroke: '0.2px currentColor', textShadow: 'none' };
  }
  return { fontWeight: 400, webkitTextStroke: '0px', textShadow: 'none' };
}

function combineTextShadows(a = 'none', b = 'none') {
  const parts = [a, b].filter((s) => s && s !== 'none');
  return parts.length ? parts.join(', ') : 'none';
}

function handleTextFlow(text = '', height = 180, pt = 9, pageNum = 1) {
  if (pageNum !== 1) return { page1Content: text };
  return { page1Content: text };
}

export default function CanvasElementItem({
  el, pageNumber = 1, pageMaxW = 820, pageMaxH = 1160, canvasElements = [],
  selectedElementId, selectedFont = 'Gidugu', fontSize = 12, activeTool = 'POINTER',
  selectedShape = null, isMobileView = false, editableRefs, setEditingId,
  setDraggingId, setDragOffset, setResizingId, onSelectElement,
  onUpdateElement, onDeleteElement, saveCurrentSelection, onImageFileChange
}) {
  if (!el) return null;

  const isSelected = selectedElementId === el.id;
  const isPageOne = Number(pageNumber) === 1;
  const isHeadline = el.type === 'HEADLINE';
  const isSubHeadline = el.type === 'SUB_HEADLINE';
  const isHeader = isHeadline || isSubHeadline || el.type === 'DATE_LINE';
  const isGrid = isNewsGridType(el.type);
  const isPhoto = el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO' || Boolean(el.isAutoMasthead);
  const isDivider = el.type === 'DIVIDER';
  const isTextEditableBox = !isPhoto && !isDivider;

  const clampedX = Math.max(12, Math.min(pageMaxW - 60, el.x || 20));
  const clampedY = Math.max(10, Math.min(pageMaxH - 30, el.y || 20));
  const rawClampedW = Math.max(40, Math.min(pageMaxW - clampedX - 16, el.width || 240));
  const rawClampedH = Math.max(20, Math.min(pageMaxH - clampedY - 16, el.height || 120));

  const activeElFont = el.fontFamily || selectedFont;
  const activePtSize = typeof el.fontSize === 'number' ? el.fontSize : fontSize;

  const linkedHeaders = isGrid
    ? canvasElements.filter((h) => (h.type === 'HEADLINE' || h.type === 'SUB_HEADLINE') && (h.parentRectId === el.id || (Math.abs((h.x || 0) - clampedX) < 35 && (h.y || 0) >= clampedY - 10 && (h.y || 0) <= clampedY + rawClampedH)))
    : [];
  const hasLinkedHeaders = linkedHeaders.length > 0;
  const headersBottom = hasLinkedHeaders
    ? Math.max(...linkedHeaders.map((h) => (h.y || clampedY) + (h.height || 36)))
    : clampedY;

  const dynamicSubHeadlineH = isSubHeadline && !el.singleLine
    ? Math.max(30, estimateSubHeadlineLines(el.text || '', rawClampedW, activePtSize) * Math.max(18, Math.round(activePtSize * 1.35)) + 10)
    : rawClampedH;

  const autoExpandedHeight = (() => {
    if (el.manualHeightLocked) return rawClampedH;
    if (!isGrid || !String(el.text || '').trim()) return rawClampedH;
    const cols = el.type === 'DOUBLE_COL' ? 2 : 1;
    const lines = estimateSubHeadlineLines(el.text || '', rawClampedW / cols, activePtSize);
    const totalLinesPerCol = Math.max(4, Math.ceil(lines / cols) + 1);
    const neededBodyH = totalLinesPerCol * (activePtSize * 1.45) + 28;
    const headerSpace = hasLinkedHeaders ? Math.max(0, headersBottom - clampedY + 8) : 0;
    return Math.max(rawClampedH, Math.ceil(neededBodyH + headerSpace));
  })();

  const clampedW = rawClampedW;
  const clampedH = autoExpandedHeight;
  const topOffsetForNewsText = isGrid && hasLinkedHeaders ? Math.max(4, Math.min(180, headersBottom - clampedY + 4)) : 4;
  const effectiveHeight = isGrid && hasLinkedHeaders ? Math.max(80, clampedY + clampedH - headersBottom) : clampedH;
