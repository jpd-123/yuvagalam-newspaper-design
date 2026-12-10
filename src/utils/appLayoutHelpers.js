export const NEWS_GRID_TYPES = ['RECTANGLE', 'SINGLE_COL', 'DOUBLE_COL', 'L_SHAPE', 'L_SHAPE_OPP'];
export const SAVED_MASTERS_STORAGE_KEY = 'SATHVIKA_SAVED_MASTER_LAYOUTS_V1';

export const isNewsGridType = (type) => NEWS_GRID_TYPES.includes(type);

export const isDarkHexColor = (hex) => {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.48;
};

// హెడ్‌లైన్ / సబ్-హెడ్‌లైన్ విడ్త్ ఆధారంగా సింగిల్-లైన్/తగిన pt సైజ్ లెక్కింపు
export const calculateSingleLineFontSize = (text, boxWidth, isSubHeadline = false) => {
  const usableWidth = Math.max(80, (Number(boxWidth) || 260) - 24);
  const cleanText = (text || '').replace(/\s+/g, ' ').trim();
  const len = Math.max(1, cleanText.length);

  const maxPt = isSubHeadline ? 16 : 24;
  const minPt = isSubHeadline ? 9 : 10;

  // తెలుగు అక్షరాలకు సగటు వెడల్పు గుణకం (pt * 0.68px) ఆధారంగా విడ్త్‌లో సరిపోయే సైజ్
  const fittedPt = Math.floor(usableWidth / (len * 0.68));
  return Math.max(minPt, Math.min(maxPt, fittedPt));
};

// సబ్-హెడ్‌లైన్ కోసం బహుళ లైన్లు ఉన్నా లేదా ఒకే లైన్ ఉన్నా తగిన pt సైజ్
export const calculateSubHeadlineFontSize = (text, boxWidth, lineCount = 1) => {
  const basePt = calculateSingleLineFontSize(text, boxWidth, true);
  const safeLines = Math.max(1, Number(lineCount) || 1);
  if (safeLines <= 1) return basePt;
  return Math.max(9, Math.min(15, Math.round(basePt * 0.92)));
};

export const splitPageOneNewsAndContinuation = (
  fullText,
  gridWidth,
  gridHeight,
  ptSize = 12,
  hasPhoto = false
) => {
  const text = (fullText || '').trim();
  if (!text) {
    return { page1Text: '', continuedText: '', hasContinuation: false };
  }

  const effectiveWidth = Math.max(120, hasPhoto ? (Number(gridWidth) || 260) - 115 : (Number(gridWidth) || 260));
  const safePt = Number(ptSize) || 12;
  const charsPerLine = Math.max(16, Math.floor((effectiveWidth - 16) / (safePt * 0.72)));
  const lineHeightPx = safePt * 1.38;
  const maxLines = Math.max(2, Math.floor((Math.max(70, Number(gridHeight) || 140) - 24) / lineHeightPx));
  const maxChars = charsPerLine * maxLines;

  if (text.length <= maxChars) {
    return { page1Text: text, continuedText: '', hasContinuation: false };
  }

  const sliceAt = text.lastIndexOf(' ', maxChars);
  const cutIndex = sliceAt > Math.floor(maxChars * 0.55) ? sliceAt : maxChars;
  const firstPart = text.slice(0, cutIndex).trim();
  const restPart = text.slice(cutIndex).trim();

  if (!restPart) {
    return { page1Text: text, continuedText: '', hasContinuation: false };
  }

  return {
    page1Text: `${firstPart} ... (తరువాయి 2వ పేజీలో)`,
    continuedText: `(మొదటి పేజీ తరువాయి) ${restPart}`,
    hasContinuation: true
  };
};

export const getPaperDimensionsFromSize = (paperSize) => {
  switch (paperSize) {
    case 'A3 సైజ్': return { width: '700px', minHeight: '990px' };
    case 'మీడియం సైజ్': return { width: '750px', minHeight: '1050px' };
    case 'జిల్లా టాబ్లెట్': return { width: '650px', minHeight: '900px' };
    default: return { width: '820px', minHeight: '1160px' };
  }
};

export const findTargetNewsGrid = (elements, clickX, clickY) => {
  const rectGrids = (elements || []).filter(el => isNewsGridType(el.type));
  if (rectGrids.length === 0) return null;
  const containing = rectGrids.find(
    g =>
      clickX >= g.x - 20 &&
      clickX <= g.x + g.width + 20 &&
      clickY >= g.y - 120 &&
      clickY <= g.y + g.height + 20
  );
  return containing || rectGrids[rectGrids.length - 1];
};
