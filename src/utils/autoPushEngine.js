// src/utils/autoPushEngine.js
// వార్తల నిడివి, లోగో పరిమాణం, మరియు పక్క గ్రిడ్‌ల అతిక్రమణను బట్టి ఆటోమేటిక్ పుష్ ఇంజిన్

import { isNewsGridType, PAGE_MARGIN_X } from './appLayoutHelpers';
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
 * లోగో హైట్/స్థానం పెరిగినప్పుడు టాప్ బార్ (stripY) మీదకు ఎక్కకుండా కిందకు నెట్టే లెక్క
 */
export const calculateLogoSafeStripY = (logoY = 12, logoH = 76, currentStripY = 110, gap = 14) => {
  const safeY = Number(logoY) || 0;
  const safeH = Number(logoH) || 0;
  const safeStrip = Number(currentStripY) || 110;
  return Math.max(safeStrip, safeY + safeH + gap);
};

/**
 * ఎలిమెంట్ వెడల్పు/ఎత్తు పెరిగినప్పుడు పక్కన ఉన్న/కింద ఉన్న గ్రిడ్‌లను నెట్టడం
 */
export const pushNeighborsOnResize = (elements = [], activeId, options = {}) => {
  if (!Array.isArray(elements) || !activeId) return elements;
  const active = elements.find((el) => el.id === activeId);
  if (!active || active.isGuideLine || active.isAutoTopStrip || active.isAutoBottomBar) {
    return elements;
  }

  const gutter = Number(options.gutter) || 10;
  const rawPaperWidth = Number(options.rawPaperWidth) || 820;

  const aLeft = Number(active.x) || 0;
  const aRight = aLeft + (Number(active.width) || 0);
  const aTop = Number(active.y) || 0;
  const aBottom = aTop + (Number(active.height) || 0);

  const horizontallyPushed = elements.map((el) => {
    if (
      el.id === activeId ||
      el.isGuideLine ||
      el.isAutoTopStrip ||
      el.isAutoBottomBar ||
      el.isAutoMasthead
    ) {
      return el;
    }

    const eLeft = Number(el.x) || 0;
    const eRight = eLeft + (Number(el.width) || 0);
    const eTop = Number(el.y) || 0;
    const eBottom = eTop + (Number(el.height) || 0);

    const overlapsX = aLeft < eRight - 4 && aRight > eLeft + 4;
    const overlapsY = aTop < eBottom - 4 && aBottom > eTop + 4;
    if (!overlapsX || !overlapsY) return el;

    // పక్క కాలమ్‌లో ఉన్న చిన్న బాక్స్ అయితే కుడివైపుకు నెట్టడం
    const isSideSlotOrSmall = el.isMastheadSideSlot || (Number(el.width) || 0) <= rawPaperWidth * 0.35;
    if (isSideSlotOrSmall && aRight + (Number(el.width) || 120) + gutter <= rawPaperWidth - PAGE_MARGIN_X) {
      const nextX = aRight + gutter;
      return { ...el, x: nextX, xPos: nextX };
    }

    return el;
  });

  return pushDownOverlappingGrids(horizontallyPushed, gutter);
};

/**
 * పేజీలోని అన్ని వార్తా బాక్సుల ఆర్డర్‌ను బట్టి వాటి ఫ్లోను అడ్జస్ట్ చేయడం
 */
export const adjustLayoutFlow = (boxes = [], activeBoxId, newHeight, options = {}) => {
  if (!Array.isArray(boxes) || boxes.length === 0) return [];

  const {
    gutter = 14,
    pageNum = 1,
    logoEnabled = true,
    stripY = 110,
    footerBarEnabled = true,
    rawPaperHeight = 1160,
    rawPaperWidth = 820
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
    const height = isActive ? Math.max(40, Number(newHeight) || box.height || 140) : box.height || 140;
    const y = box.y ?? box.yPos ?? topLockY;
    return { ...box, y, height };
  });

  const pushed = activeBoxId
    ? pushNeighborsOnResize(normalized, activeBoxId, { gutter, rawPaperWidth })
    : pushDownOverlappingGrids(normalized, gutter);

  return pushed.map((box) => {
    if (!box || !isNewsGridType(box.type) || box.isMastheadSideSlot || box.isGuideLine) {
      return box;
    }
    const clampedY = Math.max(topLockY, Math.min(bottomLockY - 40, box.y ?? topLockY));
    const clampedH = Math.min(
      Math.max(40, bottomLockY - clampedY),
      Math.max(40, box.height || 140)
    );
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
