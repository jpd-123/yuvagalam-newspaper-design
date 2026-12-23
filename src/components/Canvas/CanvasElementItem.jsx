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
