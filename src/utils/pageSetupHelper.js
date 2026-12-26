import { isNewsGridType } from './appLayoutHelpers';

export function getPageVerticalBounds({
  pageNum = 1,
  logoEnabled = true,
  stripY = 110,
  footerBarEnabled = true,
  rawPaperHeight = 1160
}) {
  const topLockY = pageNum === 1 && logoEnabled ? stripY + 26 : 40;
  const bottomLockY = footerBarEnabled
    ? Math.max(topLockY + 120, rawPaperHeight - 30)
    : Math.max(topLockY + 120, rawPaperHeight - 20);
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
  rawPaperWidth = 820
}) {
  const { marginX, step, maxRightX, boxes } = getColumnBoxes({ rawPaperWidth, guideLineCount });
  const safeStartX = Math.max(marginX, Math.min(maxRightX - 40, startX));
  const dir = dw > 0 ? 1 : -1;
  const endX = safeStartX + curW;
  const curIdx = Math.max(0, Math.min(boxes.length - 1, Math.round((safeStartX - marginX) / step)));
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

export function computeMirrorExpandLeft({
  x,
  curW,
  dw,
  guideLineCount = 4,
  rawPaperWidth = 820
}) {
  const { marginX, maxRightX, boxes } = getColumnBoxes({ rawPaperWidth, guideLineCount });
  const safeCurW = Math.max(40, curW || 120);
  const fixedRightX = Math.max(marginX + safeCurW, Math.min(maxRightX, (x || marginX) + safeCurW));
  const dir = dw >= 0 ? 1 : -1;

  // ప్రస్తుత బాక్స్ ఇండెక్స్ (కుడి అంచు ఆధారంగా)
  let curIdx = 0;
  let bestDist = Infinity;
  boxes.forEach((b, i) => {
    const d = Math.abs(b.right - fixedRightX);
    if (d < bestDist) {
      bestDist = d;
      curIdx = i;
    }
  });

  const stopsLeft = boxes
    .slice(0, curIdx + 1)
    .map((b) => b.left)
    .reverse();
  stopsLeft.push(marginX);

  const curLeftX = fixedRightX - safeCurW;

  if (dir > 0) {
    // ప్రతి W+ క్లిక్‌కు ఎడమవైపు తదుపరి బాక్స్ ఎడమ గీత వరకు సాగుతుంది
    const nextLeft = stopsLeft.find((l) => l < curLeftX - 4) ?? marginX;
    const nextX = Math.max(marginX, Math.min(fixedRightX - 40, Math.round(nextLeft)));
    return { x: nextX, width: Math.max(40, Math.round(fixedRightX - nextX)) };
  } else {
    // ప్రతి W- క్లిక్‌కు కుడివైపు (అసలు బాక్స్ వెడల్పు వరకు) తగ్గుతుంది
    const minW = boxes[curIdx]?.width || 80;
    const maxLeft = fixedRightX - minW;
    const prevLefts = stopsLeft.filter((l) => l > curLeftX + 4 && l <= maxLeft);
    const nextX = prevLefts.length ? prevLefts[0] : maxLeft;
    return { x: nextX, width: Math.max(minW, Math.round(fixedRightX - nextX)) };
  }
}

export function buildVerticalDividerElements({
  pNum = 1,
  cols = 7,
  rawPaperWidth = 820,
  rawPaperHeight = 1160,
  logoEnabled = true,
  footerBarEnabled = true,
  stripY = 110
}) {
  const numCols = Math.max(1, Math.min(12, Number(cols) || 7));
  const { marginX, frameW, step } = getColumnBoxes({
    rawPaperWidth,
    guideLineCount: numCols,
    marginX: 24
  });

  const topFrameY = pNum === 1 && logoEnabled ? 6 : 12;
  const bottomFrameY = footerBarEnabled
    ? Math.max(220, rawPaperHeight - 30 + 24)
    : rawPaperHeight - 16;
  const frameH = Math.max(160, bottomFrameY - topFrameY);

  const guideTopY = pNum === 1 && logoEnabled ? stripY + 26 : 40;
  const guideBottomY = footerBarEnabled
    ? Math.max(200, rawPaperHeight - 30)
    : rawPaperHeight - 20;
  const guideH = Math.max(120, guideBottomY - guideTopY);

  const lines = [
    {
      id: `frame_${pNum}`,
      type: 'RECTANGLE',
      x: marginX,
      y: topFrameY,
      width: frameW,
      height: frameH,
      color: '#455a64',
      bgColor: 'transparent',
      borderWidth: 1,
      isAutoPageFrame: true,
      isGuideLine: true,
      hideOnPdfExport: true
    }
  ];

  for (let i = 1; i < numCols; i++) {
    lines.push({
      id: `guide_${pNum}_${i}`,
      type: 'DIVIDER',
      x: Math.round(marginX + step * i - 3.5),
      y: guideTopY,
      width: 7,
      height: guideH,
      color: 'transparent',
      isAutoVerticalDivider: true,
      isGuideLine: true,
      hideOnPdfExport: true
    });
  }

  return lines;
}

export function buildMastheadSideSlotElement({
  side = 'LEFT',
  kind = 'NEWS',
  rawPaperWidth = 820,
  logoX = 150,
  logoW = 520,
  logoH = 76,
  selectedFont = 'Gidugu',
  textColor = '#000000'
}) {
  const marginX = 28;
  const slotW = Math.max(90, Math.floor((rawPaperWidth - marginX * 2 - logoW) / 2) - 8);
  const slotH = Math.max(54, logoH);
  const slotX = side === 'RIGHT'
    ? Math.min(rawPaperWidth - marginX - slotW, logoX + logoW + 8)
    : Math.max(marginX, logoX - slotW - 8);
  const id = `masthead_${side.toLowerCase()}_${kind.toLowerCase()}_${Date.now()}`;

  if (kind === 'IMAGE') {
    return {
      id,
      type: 'PICTURE',
      x: slotX,
      y: 12,
      width: slotW,
      height: slotH,
      imageUrl: '',
      objectFit: 'cover',
      isMastheadSideSlot: true
    };
  }

  return {
    id,
    type: 'SINGLE_COL',
    x: slotX,
    y: 12,
    width: slotW,
    height: slotH,
    text: '',
    fontSize: 8.5,
    manualFontSize: true,
    fontFamily: selectedFont,
    color: textColor,
    bgColor: '#ffffff',
    textAlign: 'justify',
    isMastheadSideSlot: true
  };
}

export function pushDownOverlappingGrids(els, gap = 14) {
  const isMovableGrid = (item) =>
    item &&
    !item.isAutoMasthead &&
    !item.isAutoTopStrip &&
    !item.isAutoBottomBar &&
    !item.isGuideLine &&
    !item.isMastheadSideSlot &&
    isNewsGridType(item.type);

  const next = els.map((item) => ({ ...item }));
  const grids = next.filter(isMovableGrid).sort((a, b) => (a.y || 0) - (b.y || 0));
  const yShifts = new Map();

  for (let i = 0; i < grids.length; i++) {
    const top = grids[i];
    const topX1 = top.x || 0;
    const topX2 = topX1 + (top.width || 200);
    const topY2 = (top.y || 0) + (top.height || 140);

    for (let j = i + 1; j < grids.length; j++) {
      const bot = grids[j];
      const botX1 = bot.x || 0;
      const botX2 = botX1 + (bot.width || 200);
      if (Math.min(topX2, botX2) - Math.max(topX1, botX1) <= 24) continue;

      const botY1 = bot.y || 0;
      if (botY1 < topY2 + gap) {
        const delta = topY2 + gap - botY1;
        bot.y = botY1 + delta;
        yShifts.set(bot.id, (yShifts.get(bot.id) || 0) + delta);
      }
    }
  }

  return next.map((item) => {
    if (isMovableGrid(item)) return item;
    const parentShift = item.parentRectId ? yShifts.get(item.parentRectId) : 0;
    return parentShift ? { ...item, y: (item.y || 0) + parentShift } : item;
  });
}
