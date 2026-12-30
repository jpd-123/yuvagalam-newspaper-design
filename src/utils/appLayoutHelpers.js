export const NEWS_GRID_TYPES = ['RECTANGLE', 'SINGLE_COL', 'DOUBLE_COL', 'L_SHAPE', 'L_SHAPE_OPP'];
export const SAVED_MASTERS_STORAGE_KEY = 'SATHVIKA_SAVED_MASTER_LAYOUTS_V1';

export const DEFAULT_PAPER_META = {
  editionName: 'యువగళం',
  place: 'ఆంధ్రప్రదేశ్',
  dateText: ''
};

export const PAPER_DIMENSIONS = {
  'బ్రాడ్ షీట్': { width: '820px', minHeight: '1160px' },
  'A3 సైజ్': { width: '700px', minHeight: '990px' },
  'మీడియం సైజ్': { width: '750px', minHeight: '1050px' },
  'జిల్లా టాబ్లెట్': { width: '650px', minHeight: '900px' }
};

export const PAGE_MARGIN_X = 24;
export const HAIRLINE_WHITE_SHADOW = '0 0 0 1px #ffffff';

export const isNewsGridType = (type) => NEWS_GRID_TYPES.includes(type);

export const isDarkHexColor = (hex) => {
  if (!hex || typeof hex !== 'string') return false;
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map((ch) => ch + ch).join('');
  }
  if (clean.length !== 6) return false;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.48;
};

export const calculateSingleLineFontSize = (text, boxWidth, isSubHeadline = false) => {
  const usableWidth = Math.max(80, (Number(boxWidth) || 260) - 24);
  const cleanText = (text || '').replace(/\s+/g, ' ').trim();
  const len = Math.max(1, cleanText.length);

  const maxPt = isSubHeadline ? 16 : 24;
  const minPt = isSubHeadline ? 9 : 10;

  const fittedPt = Math.floor(usableWidth / (len * 0.68));
  return Math.max(minPt, Math.min(maxPt, fittedPt));
};

export const calculateSubHeadlineFontSize = (text, boxWidth, lineCount = 1) => {
  const basePt = calculateSingleLineFontSize(text, boxWidth, true);
  const safeLines = Math.max(1, Number(lineCount) || 1);
  if (safeLines <= 1) return basePt;
  return Math.max(9, Math.min(15, Math.round(basePt * 0.92)));
};

export const calculateAutoExpandedGridHeight = ({
  text = '',
  width = 300,
  minHeight = 160,
  fontSize = 12,
  headersHeight = 0,
  photoHeight = 0
}) => {
  const safeW = Math.max(140, Number(width) || 300);
  const safePt = Number(fontSize) || 12;
  const charsPerLine = Math.max(18, Math.floor((safeW - 24) / (safePt * 0.72)));
  const paragraphs = String(text || '').split('\n');
  let totalLines = 0;

  paragraphs.forEach((para) => {
    const cleanPara = para.trim();
    if (!cleanPara) {
      totalLines += 1;
    } else {
      totalLines += Math.max(1, Math.ceil(cleanPara.length / charsPerLine));
    }
  });

  const textBlockHeight = Math.max(60, totalLines * (safePt * 1.45) + 24);
  const extraMediaHeight = Math.max(0, Number(headersHeight) || 0) + Math.max(0, Number(photoHeight) || 0);
  const computedHeight = textBlockHeight + extraMediaHeight + 24;

  return Math.max(Number(minHeight) || 160, Math.ceil(computedHeight));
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

  const effectiveWidth = Math.max(
    120,
    hasPhoto ? (Number(gridWidth) || 260) - 115 : (Number(gridWidth) || 260)
  );
  const safePt = Number(ptSize) || 12;
  const charsPerLine = Math.max(16, Math.floor((effectiveWidth - 16) / (safePt * 0.72)));
  const lineHeightPx = safePt * 1.38;
  const maxLines = Math.max(
    2,
    Math.floor((Math.max(70, Number(gridHeight) || 140) - 24) / lineHeightPx)
  );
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
    page1Text: firstPart + ' ... (తరువాయి 2వ పేజీలో)',
    continuedText: '(మొదటి పేజీ తరువాయి) ' + restPart,
    hasContinuation: true
  };
};

export const getPaperDimensionsFromSize = (paperSize) => {
  return PAPER_DIMENSIONS[paperSize] || PAPER_DIMENSIONS['బ్రాడ్ షీట్'];
};

export const findTargetNewsGrid = (elements, clickX, clickY) => {
  const rectGrids = (elements || []).filter((el) => isNewsGridType(el.type));
  if (rectGrids.length === 0) return null;
  const containing = rectGrids.find(
    (g) =>
      clickX >= g.x - 20 &&
      clickX <= g.x + g.width + 20 &&
      clickY >= g.y - 120 &&
      clickY <= g.y + g.height + 20
  );
  return containing || rectGrids[rectGrids.length - 1];
};

export const getColumnBoxes = ({ rawPaperWidth = 820, guideLineCount = 5, marginX = PAGE_MARGIN_X }) => {
  const cols = Math.max(1, Math.min(8, Number(guideLineCount) || 5));
  const gap = 8;
  const usableW = Math.max(200, (Number(rawPaperWidth) || 820) - marginX * 2);
  const colW = Math.max(60, Math.floor((usableW - gap * (cols - 1)) / cols));
  const boxes = [];
  for (let i = 0; i < cols; i += 1) {
    const left = marginX + i * (colW + gap);
    boxes.push({
      index: i,
      left,
      right: left + colW,
      width: colW
    });
  }
  return { cols, boxes };
};

export const getPageVerticalBounds = ({
  pageNum = 1,
  logoEnabled = true,
  stripY = 110,
  footerBarEnabled = true,
  rawPaperHeight = 1160
}) => {
  const topBound = Number(pageNum) === 1 && logoEnabled ? Math.max(118, Number(stripY) + 34) : 44;
  const bottomLockY = Math.max(topBound + 120, (Number(rawPaperHeight) || 1160) - (footerBarEnabled ? 54 : 20));
  return { topBound, bottomLockY };
};

export const clampElementToPageBounds = (el, opts = {}) => {
  if (!el) return el;
  const rawPaperWidth = Number(opts.rawPaperWidth) || 820;
  const rawPaperHeight = Number(opts.rawPaperHeight) || 1160;
  const marginX = Number(opts.marginX) || PAGE_MARGIN_X;
  const { topBound, bottomLockY } = getPageVerticalBounds({
    pageNum: opts.pageNum,
    logoEnabled: opts.logoEnabled,
    stripY: opts.stripY,
    footerBarEnabled: opts.footerBarEnabled,
    rawPaperHeight
  });

  const width = Math.max(20, Math.min(rawPaperWidth - marginX * 2, Number(el.width) || 160));
  const height = Math.max(8, Math.min(bottomLockY - topBound, Number(el.height) || 40));
  const x = Math.max(marginX, Math.min(rawPaperWidth - marginX - width, Number(el.x) || marginX));
  const y = Math.max(topBound, Math.min(Math.max(topBound, bottomLockY - height), Number(el.y) || topBound));

  return { ...el, x, y, width, height };
};

export const lockElementsWithinPageBottom = (elements = [], opts = {}) => {
  return (elements || []).map((el) => {
    if (!el || el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead) {
      return el;
    }
    return clampElementToPageBounds(el, opts);
  });
};

export const buildAutoMastheadElements = ({
  logoUrl = '',
  logoX = 190,
  logoY = 12,
  logoW = 420,
  logoH = 76,
  paperMeta = DEFAULT_PAPER_META
}) => {
  return [
    {
      id: 'auto_masthead_logo',
      type: 'IMAGE',
      isAutoMasthead: true,
      src: logoUrl,
      url: logoUrl,
      x: logoX,
      y: logoY,
      width: logoW,
      height: logoH,
      title: paperMeta?.editionName || 'యువగళం'
    }
  ];
};

export const buildAutoTopStripElement = ({
  pageNum = 1,
  stripY = 110,
  rawPaperWidth = 820,
  paperMeta = DEFAULT_PAPER_META
}) => {
  const safeStripY = Math.max(110, Number(stripY) || 110);
  return {
    id: 'auto_top_strip_' + pageNum,
    type: 'BAR',
    isAutoTopStrip: true,
    x: PAGE_MARGIN_X,
    y: Number(pageNum) === 1 ? safeStripY : 16,
    width: Math.max(200, (Number(rawPaperWidth) || 820) - PAGE_MARGIN_X * 2),
    height: 26,
    bgColor: '#0d47a1',
    textColor: '#ffffff',
    text: (paperMeta?.editionName || 'యువగళం') + ' • పేజీ ' + pageNum
  };
};

export const buildAutoBottomBarElement = ({
  pageNum = 1,
  rawPaperWidth = 820,
  rawPaperHeight = 1160,
  paperMeta = DEFAULT_PAPER_META
}) => {
  return {
    id: 'auto_bottom_bar_' + pageNum,
    type: 'BAR',
    isAutoBottomBar: true,
    x: PAGE_MARGIN_X,
    y: Math.max(100, (Number(rawPaperHeight) || 1160) - 36),
    width: Math.max(200, (Number(rawPaperWidth) || 820) - PAGE_MARGIN_X * 2),
    height: 22,
    bgColor: '#263238',
    textColor: '#eceff1',
    text: (paperMeta?.place || 'ఆంధ్రప్రదేశ్') + ' | పేజీ ' + pageNum
  };
};

export const buildVerticalDividerElements = (count = 5, rawPaperWidth = 820, rawPaperHeight = 1160, topY = 136) => {
  const { boxes } = getColumnBoxes({ rawPaperWidth, guideLineCount: count, marginX: PAGE_MARGIN_X });
  const lines = [];
  for (let i = 0; i < boxes.length - 1; i += 1) {
    const lineX = Math.round((boxes[i].right + boxes[i + 1].left) / 2);
    lines.push({
      id: 'guide_v_' + i,
      type: 'DIVIDER',
      isGuideLine: true,
      x: lineX,
      y: topY,
      width: 1,
      height: Math.max(200, (Number(rawPaperHeight) || 1160) - topY - 46),
      color: '#cfd8dc'
    });
  }
  return lines;
};

export const createDefaultPagesElements = (pageCount = 4) => {
  const count = Math.max(1, Number(pageCount) || 4);
  const pages = {};
  for (let p = 1; p <= count; p += 1) {
    const els = [
      buildAutoTopStripElement({ pageNum: p }),
      buildAutoBottomBarElement({ pageNum: p })
    ];
    if (p === 1) {
      els.unshift(...buildAutoMastheadElements({}));
    }
    pages[p] = els;
  }
  return pages;
};

export const buildMasterSnapshotFromState = (state = {}) => {
  const id = state.activeMasterId || 'master_' + Date.now();
  const count = (state.savedMasters || []).length + 1;
  return {
    id,
    name: state.name || 'మాస్టర్ లేఅవుట్ ' + count,
    savedAt: new Date().toISOString(),
    paperSize: state.paperSize || 'బ్రాడ్ షీట్',
    pageCount: state.pageCount || 4,
    logoEnabled: state.logoEnabled !== false,
    mainLogoUrl: state.mainLogoUrl || '',
    logoX: state.logoX ?? 190,
    logoY: state.logoY ?? 12,
    logoW: state.logoW ?? 420,
    logoH: state.logoH ?? 76,
    stripY: state.stripY ?? 110,
    headerBarEnabled: state.headerBarEnabled !== false,
    footerBarEnabled: state.footerBarEnabled !== false,
    guideLineCount: state.guideLineCount ?? 5,
    showGuideLines: state.showGuideLines !== false,
    paperMeta: state.paperMeta || DEFAULT_PAPER_META,
    pagesElements: state.pagesElements || {},
    savedPagesMap: state.savedPagesMap || state.pagesElements || {}
  };
};

export const parseImportedMasterPayload = (rawText) => {
  try {
    const parsed = JSON.parse(String(rawText || ''));
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.data && typeof parsed.data === 'object') return parsed.data;
    return parsed;
  } catch {
    return null;
  }
};
