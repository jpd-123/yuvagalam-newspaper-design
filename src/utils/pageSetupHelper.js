import { isNewsGridType } from './appLayoutHelpers';

export function getPageVerticalBounds({
  pageNum = 1,
  logoEnabled = true,
  stripY = 110,
  footerBarEnabled = true,
  rawPaperHeight = 1160
}) {
  const topLockY = pageNum === 1 && logoEnabled ? stripY + 34 : 48;
  const bottomLockY = footerBarEnabled
    ? Math.max(topLockY + 120, rawPaperHeight - 38)
    : Math.max(topLockY + 120, rawPaperHeight - 24);
  return { topLockY, bottomLockY };
}

export function getColumnBoxes({ rawPaperWidth = 820, guideLineCount = 7, marginX = 24 }) {
  const safeMarginX = Math.max(16, Number(marginX) || 24);
  const frameW = Math.max(200, rawPaperWidth - safeMarginX * 2);
  const numCols = Math.max(1, Math.min(12, Number(guideLineCount) || 7));
  const step = frameW / numCols;
  const boxes = [];
  for (let i = 0; i < numCols; i++) {
    const left = Math.round(safeMarginX + i * step + 3.5);
    const right = Math.round(safeMarginX + (i + 1) * step - 3.5);
    boxes.push({ left, right, width: Math.max(40, right - left) });
  }
  return { marginX: safeMarginX, frameW, step, maxRightX: safeMarginX + frameW, boxes };
}

export function computeFiveTouchResizeWidth({
  startX,
  curW,
  dw,
  guideLineCount = 7,
  rawPaperWidth = 820,
  marginX = 24
}) {
  const { marginX: safeMargin, step, maxRightX, boxes } = getColumnBoxes({
    rawPaperWidth,
    guideLineCount,
    marginX
  });
  const safeStartX = Math.max(safeMargin, Math.min(maxRightX - 40, startX));
  const dir = dw > 0 ? 1 : -1;
  const endX = safeStartX + curW;
  const curIdx = Math.max(0, Math.min(boxes.length - 1, Math.round((safeStartX - safeMargin) / step)));
  const boxLeft = boxes[curIdx]?.left ?? safeStartX;
  const boxRight = boxes[curIdx]?.right ?? (boxLeft + curW);
  const nextBox = boxes[curIdx + 1];
  const prevBox = boxes[curIdx - 1];

  let nextEndX = endX;
  if (dir > 0) {
    if (endX < boxRight - 2) {
      nextEndX = boxRight;
    } else if (nextBox) {
      const spanGap = Math.max(20, nextBox.left - boxRight);
      const q = spanGap / 4;
      if (endX < boxRight + q - 2) nextEndX = boxRight + q;
      else if (endX < boxRight + q * 2 - 2) nextEndX = boxRight + q * 2;
      else if (endX < boxRight + q * 3 - 2) nextEndX = boxRight + q * 3;
      else nextEndX = nextBox.right;
    } else {
      nextEndX = maxRightX;
    }
  } else {
    if (endX > boxRight + 2 && nextBox) {
      const spanGap = Math.max(20, nextBox.left - boxRight);
      const q = spanGap / 4;
      if (endX > nextBox.right - 2) nextEndX = boxRight + q * 3;
      else if (endX > boxRight + q * 2 + 2) nextEndX = boxRight + q * 2;
      else if (endX > boxRight + q + 2) nextEndX = boxRight + q;
      else nextEndX = boxRight;
    } else if (prevBox && curW > (boxes[curIdx]?.width || 80)) {
      nextEndX = boxRight;
    } else {
      nextEndX = Math.max(boxLeft + 40, boxRight);
    }
  }

  return Math.max(40, Math.min(maxRightX - safeStartX, Math.round(nextEndX - safeStartX)));
}

export function clampElementToPageBounds(el, {
  pageNum = 1,
  logoEnabled = true,
  stripY = 110,
  footerBarEnabled = true,
  rawPaperWidth = 820,
  rawPaperHeight = 1160,
  marginX = 24
}) {
  if (!el || el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar) return el;

  const minX = marginX + 2;
  const maxRightX = rawPaperWidth - marginX - 2;
  const { topLockY, bottomLockY } = getPageVerticalBounds({
    pageNum,
    logoEnabled,
    stripY,
    footerBarEnabled,
    rawPaperHeight
  });

  if (el.isAutoMasthead) {
    const w = Math.max(160, Math.min(maxRightX - minX, el.width || 520));
    const h = Math.max(50, Math.min(150, el.height || 76));
    const x = Math.max(minX, Math.min(maxRightX - w, el.x ?? Math.round((rawPaperWidth - w) / 2)));
    const y = Math.max(6, Math.min(160, el.y ?? 12));
    return { ...el, x, y, width: w, height: h };
  }

  const w = Math.max(40, Math.min(maxRightX - minX, el.width || 160));
  const x = Math.max(minX, Math.min(maxRightX - w, el.x ?? minX));

  const minY = el.isMastheadSideSlot ? 10 : topLockY;
  const maxBottomY = bottomLockY;
  const h = Math.max(24, Math.min(Math.max(40, maxBottomY - minY), el.height || 140));
  const y = Math.max(minY, Math.min(maxBottomY - h, el.y ?? minY));

  return { ...el, x, y, width: w, height: h };
}

export function computeExpandRightSafe({
  x,
  curW,
  dw,
  elements = [],
  elementId = null,
  y = 0,
  height = 140,
  guideLineCount = 5,
  rawPaperWidth = 820,
  marginX = 24,
  gap = 8
}) {
  const { marginX: safeMargin, maxRightX, boxes } = getColumnBoxes({
    rawPaperWidth,
    guideLineCount,
    marginX
  });

  const safeX = Math.max(safeMargin + 2, Math.min(maxRightX - 60, x ?? safeMargin + 2));
  const safeCurW = Math.max(40, curW || 120);
  const dir = dw >= 0 ? 1 : -1;

  const y1 = y || 0;
  const y2 = y1 + (height || 140);
  let blockingLeftX = maxRightX - 2;

  for (const other of elements) {
    if (
      !other ||
      other.id === elementId ||
      other.isGuideLine ||
      other.isAutoTopStrip ||
      other.isAutoBottomBar ||
      other.isAutoMasthead
    ) {
      continue;
    }
    const oX = other.x ?? 0;
    const oY1 = other.y ?? 0;
    const oY2 = oY1 + (other.height ?? 140);
    const overlapsY = Math.min(y2, oY2) - Math.max(y1, oY1) > 16;
    if (overlapsY && oX > safeX + safeCurW - 4) {
      blockingLeftX = Math.min(blockingLeftX, oX - gap);
    }
  }

  const rightStops = boxes
    .map((b) => b.right)
    .filter((r) => r > safeX + 50 && r <= blockingLeftX);
  rightStops.push(blockingLeftX);
  const uniqueStops = Array.from(new Set(rightStops)).sort((a, b) => a - b);

  const curRightX = safeX + safeCurW;

  if (dir > 0) {
    const nextRight = uniqueStops.find((r) => r > curRightX + 4);
    const targetRight = nextRight !== undefined ? nextRight : blockingLeftX;
    return {
      x: safeX,
      width: Math.max(40, Math.min(blockingLeftX - safeX, Math.round(targetRight - safeX)))
    };
  }

  const prevStops = uniqueStops.filter((r) => r < curRightX - 4);
  const targetRight = prevStops.length ? prevStops[prevStops.length - 1] : Math.max(safeX + 60, curRightX - 24);
  return {
    x: safeX,
    width: Math.max(40, Math.round(targetRight - safeX))
  };
}

export function computeMirrorExpandLeft({
  x,
  curW,
  dw,
  guideLineCount = 4,
  rawPaperWidth = 820,
  marginX = 24
}) {
  const { marginX: safeMargin, maxRightX, boxes } = getColumnBoxes({
    rawPaperWidth,
    guideLineCount,
    marginX
  });
  const safeCurW = Math.max(40, curW || 120);
  const rawRightX = (x ?? safeMargin) + safeCurW;
  const fixedRightX = Math.max(safeMargin + safeCurW, Math.min(maxRightX, rawRightX));
  const dir = dw >= 0 ? 1 : -1;

  let curIdx = 0;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    const score = Math.abs(b.right - fixedRightX) + Math.abs(b.left - (fixedRightX - safeCurW)) * 0.25;
    if (score < bestScore) {
      bestScore = score;
      curIdx = i;
    }
  });

  const stopsLeft = [
    ...boxes.slice(0, curIdx + 1).map((b) => b.left).reverse(),
    safeMargin + 2
  ];
  const uniqueStops = Array.from(new Set(stopsLeft)).sort((a, b) => b - a);

  const curLeftX = fixedRightX - safeCurW;

  if (dir > 0) {
    const nextLeft = uniqueStops.find((l) => l < curLeftX - 4);
    const targetLeft = nextLeft !== undefined ? nextLeft : safeMargin + 2;
    const nextX = Math.max(safeMargin + 2, Math.min(fixedRightX - 40, Math.round(targetLeft)));
    return { x: nextX, width: Math.max(40, Math.min(maxRightX - nextX, Math.round(fixedRightX - nextX))) };
  }

  const baseBoxW = boxes[curIdx]?.width || 80;
  const minLeft = Math.min(fixedRightX - 40, fixedRightX - baseBoxW);
  const prevLeft = uniqueStops.find((l) => l > curLeftX + 4 && l <= minLeft);
  const targetLeft = prevLeft !== undefined ? prevLeft : minLeft;
  const nextX = Math.max(safeMargin + 2, Math.min(fixedRightX - 40, Math.round(targetLeft)));
  return { x: nextX, width: Math.max(40, Math.round(fixedRightX - nextX)) };
}

export function reflowGridsForPaperChange(els, {
  oldWidth = 820,
  oldHeight = 1160,
  newWidth = 820,
  newHeight = 1160,
  pageNum = 1,
  logoEnabled = true,
  stripY = 110,
  footerBarEnabled = true,
  guideLineCount = 5,
  marginX = 24
}) {
  if (!Array.isArray(els) || els.length === 0) return [];
  const safeOldW = Math.max(300, oldWidth || 820);
  const safeOldH = Math.max(400, oldHeight || 1160);
  const scaleX = newWidth / safeOldW;
  const scaleY = newHeight / safeOldH;

  const { boxes } = getColumnBoxes({ rawPaperWidth: newWidth, guideLineCount, marginX });
  const { topLockY, bottomLockY } = getPageVerticalBounds({
    pageNum,
    logoEnabled,
    stripY,
    footerBarEnabled,
    rawPaperHeight: newHeight
  });
  const usableH = Math.max(160, bottomLockY - topLockY);

  return els.map((el) => {
    if (!el || el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead) {
      return el;
    }

    let nextX = Math.round((el.x ?? marginX) * scaleX);
    let nextW = Math.round((el.width ?? 160) * scaleX);
    let nextY = Math.round((el.y ?? topLockY) * scaleY);
    let nextH = Math.round((el.height ?? 140) * scaleY);

    if (isNewsGridType(el.type) && !el.isMastheadSideSlot && boxes.length > 0) {
      const approxCols = Math.max(1, Math.min(boxes.length, Math.round((el.width || 160) / (safeOldW / Math.max(1, guideLineCount)))));
      const startIdx = Math.max(0, Math.min(boxes.length - 1, Math.round(((el.x ?? marginX) - marginX) / (safeOldW / Math.max(1, guideLineCount)))));
      const endIdx = Math.max(startIdx, Math.min(boxes.length - 1, startIdx + approxCols - 1));
      nextX = boxes[startIdx].left;
      nextW = Math.max(60, boxes[endIdx].right - boxes[startIdx].left);
      nextY = Math.max(topLockY, Math.min(bottomLockY - 60, topLockY + Math.round(((el.y ?? topLockY) - 120) * scaleY)));
      nextH = Math.max(60, Math.min(usableH, nextH));
    }

    return clampElementToPageBounds(
      { ...el, x: nextX, y: nextY, width: nextW, height: nextH },
      { pageNum, logoEnabled, stripY, footerBarEnabled, rawPaperWidth: newWidth, rawPaperHeight: newHeight, marginX }
    );
  });
}
