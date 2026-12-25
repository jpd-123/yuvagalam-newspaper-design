// src/utils/autoPushEngine.js
// వార్తల నిడివిని బట్టి ఆటోమేటిక్‌గా గ్యాప్ సర్దుబాటు చేసే డైనమిక్ పుష్/పుల్ ఇంజిన్

import { isNewsGridType } from './appLayoutHelpers';
import { pushDownOverlappingGrids, getPageVerticalBounds } from './pageSetupHelper';

/**
 * వార్తా బాక్స్ ఎత్తు (Height) మారినప్పుడు తదుపరి బాక్స్‌ల పొజిషన్‌ను లెక్కించడం
 */
export const calculateDynamicPushPull = (currentBoxHeight, defaultHeight, gutter = 14) => {
  const safeCurrent = Number(currentBoxHeight) || 0;
  const safeDefault = Number(defaultHeight) || safeCurrent;
  const heightDifference = safeCurrent - safeDefault;

  return {
    isPushed: heightDifference > 0,
    offset: heightDifference + gutter
  };
};

/**
 * పేజీలోని అన్ని వార్తా బాక్సుల ఆర్డర్‌ను బట్టి వాటి ఫ్లోను అడ్జస్ట్ చేయడం
 * (సమాంతర/పక్కపక్క కాలమ్‌లలోని బాక్సులను అనవసరంగా నెట్టకుండా pageSetupHelper లోని లాజిక్‌ను వాడుతుంది)
 */
export const adjustLayoutFlow = (boxes = [], activeBoxId, newHeight, options = {}) => {
  if (!Array.isArray(boxes) || boxes.length === 0) return [];

  const {
    gutter = 14,
    pageNum = 1,
    logoEnabled = true,
    stripY = 110,
    footerBarEnabled = true,
    rawPaperHeight = 1160
  } = options;

  const { topLockY, bottomLockY } = getPageVerticalBounds({
    pageNum,
    logoEnabled,
    stripY,
    footerBarEnabled,
    rawPaperHeight
  });

  const normalized = boxes.map((box) => {
    const isActive = box.id === activeBoxId;
    const height = isActive ? Math.max(40, Number(newHeight) || box.height || 140) : (box.height || 140);
    const y = box.y ?? box.yPos ?? topLockY;
    return { ...box, y, height };
  });

  const pushed = pushDownOverlappingGrids(normalized, gutter);

  return pushed.map((box) => {
    if (!box || !isNewsGridType(box.type) || box.isMastheadSideSlot || box.isGuideLine) {
      return box;
    }
    const clampedY = Math.max(topLockY, Math.min(bottomLockY - 40, box.y ?? topLockY));
    const clampedH = Math.min(Math.max(40, bottomLockY - clampedY), Math.max(40, box.height || 140));
    const { isPushed, offset } = calculateDynamicPushPull(
      clampedH,
      box.defaultHeight || clampedH,
      gutter
    );

    return {
      ...box,
      y: clampedY,
      yPos: clampedY,
      height: clampedH,
      dynamicOffset: isPushed ? offset : 0
    };
  });
};
