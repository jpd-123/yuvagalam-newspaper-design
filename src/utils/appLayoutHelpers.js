export const DEFAULT_PAPER_META = {
  headerText: 'యువగళం దినపత్రిక   జనరల్ వార్తలు   తేదీ',
  footerText: 'యువగళం e-Paper • ఆంధ్రప్రదేశ్'
};

export const PAPER_DIMENSIONS = {
  'బ్రాడ్ షీట్': { width: '820px', minHeight: '1160px' },
  BROADSHEET: { width: '820px', minHeight: '1160px' },
  'A3 సైజ్': { width: '700px', minHeight: '990px' },
  'జిల్లా టాబ్లెట్': { width: '620px', minHeight: '900px' },
  'మీడియం సైజ్': { width: '660px', minHeight: '940px' }
};

export const PAGE_MARGIN_X = 20;

export const SAVED_MASTERS_STORAGE_KEY = 'satvika_saved_masters_v1';

export const HAIRLINE_WHITE_SHADOW =
  '0 0 1px #ffffff, 0 0 1.5px #ffffff, -0.6px -0.6px 0 #ffffff, 0.6px -0.6px 0 #ffffff, -0.6px 0.6px 0 #ffffff, 0.6px 0.6px 0 #ffffff';

const NEWS_GRID_TYPES = new Set([
  'SINGLE_COL',
  'DOUBLE_COL',
  'TRIPLE_COL',
  'FOUR_COL',
  'RECTANGLE',
  'L_SHAPE',
  'L_SHAPE_OPPOSITE',
  'NEWS_GRID'
]);

export function isNewsGridType(type) {
  return NEWS_GRID_TYPES.has(String(type || '').toUpperCase());
}

export function getColumnBoxes({ rawPaperWidth = 820, guideLineCount = 5, marginX = PAGE_MARGIN_X } = {}) {
  const cols = Math.max(1, Math.min(10, Number(guideLineCount) || 5));
  const usableW = Math.max(240, (Number(rawPaperWidth) || 820) - marginX * 2);
  const gap = 8;
  const colW = Math.max(60, (usableW - gap * (cols - 1)) / cols);
  const boxes = [];
  for (let i = 0; i < cols; i += 1) {
    const left = marginX + i * (colW + gap);
    boxes.push({ left, right: left + colW, width: colW, index: i });
  }
  return { boxes, colW, gap };
}

export function getPageVerticalBounds({
  pageNum = 1,
  logoEnabled = true,
  stripY = 110,
  footerBarEnabled = true,
  rawPaperHeight = 1160
} = {}) {
  const p = Number(pageNum) || 1;
  const baseTop = p === 1 && logoEnabled ? Math.max(142, (Number(stripY) || 110) + 34) : 56;
  const footerReserve = footerBarEnabled ? 54 : 24;
  const bottomLockY = Math.max(baseTop + 120, (Number(rawPaperHeight) || 1160) - footerReserve);
  return { topBound: baseTop, bottomLockY };
}

export function clampElementToPageBounds(el, opts = {}) {
  if (!el || el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead) {
    return el;
  }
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
  const minY = el.isMastheadSideSlot ? 10 : topBound;
  const maxRight = rawPaperWidth - marginX;
  const x = Math.max(marginX, Math.min(maxRight - 70, Number(el.x) || marginX));
  const maxW = Math.max(70, maxRight - x);
  const width = Math.min(maxW, Math.max(70, Number(el.width) || 180));
  const y = Math.max(minY, Math.min(bottomLockY - 28, Number(el.y) || minY));
  const height = Math.min(Math.max(28, bottomLockY - y), Math.max(28, Number(el.height) || 100));

  return {
    ...el,
    x,
    y,
    width,
    height,
    headline: el.headline ?? '',
    subHeadlines: el.subHeadlines ?? '',
    dateLine: el.dateLine ?? '',
    text: el.text ?? '',
    photos: Array.isArray(el.photos) ? el.photos : [],
    activePhotoId: el.activePhotoId ?? '',
    autoFitHeadline: el.autoFitHeadline !== false,
    headlineLines: el.headlineLines === 2 ? 2 : 1,
    headlineStyle: el.headlineStyle || {},
    subStyle: el.subStyle || {},
    dateStyle: el.dateStyle || {},
    bodyStyle: el.bodyStyle || {}
  };
}

export function lockElementsWithinPageBottom(elements = [], opts = {}) {
  if (!Array.isArray(elements)) return [];
  return elements.map((el) => clampElementToPageBounds(el, opts));
}

export function createDefaultPagesElements(pageCount = 4) {
  const count = Math.max(1, Number(pageCount) || 4);
  const map = {};
  for (let p = 1; p <= count; p += 1) {
    map[p] = [];
  }
  return map;
}

export function buildAutoMastheadElements({
  logoUrl = '',
  logoX = 190,
  logoY = 12,
  logoW = 420,
  logoH = 76,
  paperMeta = DEFAULT_PAPER_META
} = {}) {
  if (logoUrl) {
    return [
      {
        id: 'auto_masthead_logo',
        type: 'IMAGE',
        src: logoUrl,
        url: logoUrl,
        x: Number(logoX) || 190,
        y: Number(logoY) || 12,
        width: Number(logoW) || 420,
        height: Number(logoH) || 76,
        isAutoMasthead: true,
        zIndex: 5
      }
    ];
  }
  return [
    {
      id: 'auto_masthead_title',
      type: 'TEXT',
      text: paperMeta?.headerText || 'యువగళం దినపత్రిక',
      x: Number(logoX) || 190,
      y: Number(logoY) || 12,
      width: Number(logoW) || 420,
      height: Number(logoH) || 64,
      fontSize: 28,
      fontFamily: 'Gidugu',
      color: '#0d47a1',
      textAlign: 'center',
      isAutoMasthead: true,
      zIndex: 5
    }
  ];
}

export function buildAutoTopStripElement({
  pageNum = 1,
  stripY = 110,
  rawPaperWidth = 820,
  paperMeta = DEFAULT_PAPER_META
} = {}) {
  return {
    id: `auto_top_strip_p${pageNum}`,
    type: 'TEXT',
    text: paperMeta?.headerText || `యువగళం • పేజీ ${pageNum}`,
    x: PAGE_MARGIN_X,
    y: Number(stripY) || 110,
    width: Math.max(200, (Number(rawPaperWidth) || 820) - PAGE_MARGIN_X * 2),
    height: 26,
    bgColor: '#0d47a1',
    color: '#ffffff',
    fontSize: 11,
    textAlign: 'center',
    isAutoTopStrip: true,
    zIndex: 4
  };
}

export function buildAutoBottomBarElement({
  pageNum = 1,
  rawPaperWidth = 820,
  rawPaperHeight = 1160,
  paperMeta = DEFAULT_PAPER_META
} = {}) {
  const h = Number(rawPaperHeight) || 1160;
  return {
    id: `auto_bottom_bar_p${pageNum}`,
    type: 'TEXT',
    text: `${paperMeta?.footerText || 'యువగళం e-Paper'} • పేజీ ${pageNum}`,
    x: PAGE_MARGIN_X,
    y: Math.max(60, h - 38),
    width: Math.max(200, (Number(rawPaperWidth) || 820) - PAGE_MARGIN_X * 2),
    height: 24,
    bgColor: '#263238',
    color: '#ffffff',
    fontSize: 10,
    textAlign: 'center',
    isAutoBottomBar: true,
    zIndex: 4
  };
}

export function buildVerticalDividerElements(
  count = 5,
  rawPaperWidth = 820,
  rawPaperHeight = 1160,
  topY = 136
) {
  const cols = Math.max(1, Math.min(10, Number(count) || 5));
  const { boxes, gap } = getColumnBoxes({ rawPaperWidth, guideLineCount: cols, marginX: PAGE_MARGIN_X });
  const startY = Math.max(40, Number(topY) || 136);
  const lineH = Math.max(120, (Number(rawPaperHeight) || 1160) - startY - 48);
  const lines = [];
  for (let i = 0; i < cols - 1; i += 1) {
    lines.push({
      id: `guide_v_${i + 1}`,
      type: 'LINE',
      x: Math.round(boxes[i].right + gap / 2),
      y: startY,
      width: 1,
      height: lineH,
      color: '#90a4ae',
      isGuideLine: true,
      zIndex: 1
    });
  }
  return lines;
}

export function buildMasterSnapshotFromState(state = {}) {
  const id = state.activeMasterId || `master_${Date.now()}`;
  const pagesElements = state.pagesElements || {};
  return {
    id,
    name: state.paperMeta?.headerText?.split('  ')[0] || `మాస్టర్ ${new Date().toLocaleDateString('te-IN')}`,
    savedAt: new Date().toISOString(),
    paperSize: state.paperSize || 'బ్రాడ్ షీట్',
    pageCount: Number(state.pageCount) || Object.keys(pagesElements).length || 1,
    paperMeta: state.paperMeta || DEFAULT_PAPER_META,
    mainLogoUrl: state.mainLogoUrl || '',
    logoX: state.logoX ?? 190,
    logoY: state.logoY ?? 12,
    logoW: state.logoW ?? 420,
    logoH: state.logoH ?? 76,
    stripY: state.stripY ?? 110,
    headerBarEnabled: state.headerBarEnabled ?? true,
    footerBarEnabled: state.footerBarEnabled ?? true,
    guideLineCount: state.guideLineCount ?? 5,
    showGuideLines: state.showGuideLines ?? true,
    lockSettings: state.lockSettings || { font: false, color: false, bgColor: false, dimensions: false },
    savedPagesMap: pagesElements,
    pagesElements
  };
}

export function parseImportedMasterPayload(rawText) {
  if (!rawText) return null;
  try {
    const parsed = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
    if (!parsed || typeof parsed !== 'object') return null;
    const pagesElements = parsed.pagesElements || parsed.savedPagesMap || null;
    if (!pagesElements || typeof pagesElements !== 'object') return null;
    return {
      ...parsed,
      pagesElements,
      savedPagesMap: parsed.savedPagesMap || pagesElements
    };
  } catch (_) {
    return null;
  }
}

export function calculateSingleLineFontSize(text = '', boxWidth = 220, maxPx = 28, minPx = 10) {
  const clean = String(text || '').trim();
  if (!clean) return maxPx;
  const approxCharW = 0.56;
  const usableW = Math.max(60, (Number(boxWidth) || 220) - 12);
  const needed = Math.floor(usableW / (clean.length * approxCharW));
  return Math.max(minPx, Math.min(maxPx, needed));
}
