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
