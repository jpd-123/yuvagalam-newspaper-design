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
  const cols = Math.max(1, Math.min(12, Number(guideLineCount) || 5));
  const safeMargin = Math.max(16, Number(marginX) || PAGE_MARGIN_X);
  const usableW = Math.max(240, (Number(rawPaperWidth) || 820) - safeMargin * 2);
  const gap = 8;
  const colW = Math.max(48, (usableW - gap * (cols - 1)) / cols);
  const boxes = [];
  for (let i = 0; i < cols; i += 1) {
    const left = Math.round(safeMargin + i * (colW + gap));
    const right = Math.round(left + colW);
    boxes.push({ left, right, width: right - left, index: i });
  }
  return { boxes, colW, gap, marginX: safeMargin, frameW: usableW, maxRightX: safeMargin + usableW };
}

export function computeMastheadBottomY(elements = [], fallbackLogoY = 12, fallbackLogoH = 76) {
  let maxBottom = (Number(fallbackLogoY) || 12) + (Number(fallbackLogoH) || 76);
  if (!Array.isArray(elements)) return maxBottom;

  for (const el of elements) {
    if (!el) continue;
    if (el.isAutoMasthead || el.isMastheadSideSlot || el.isTopNewsGrid) {
      const y = Number(el.y) || 0;
      const h = Number(el.height) || 0;
      if (y + h > maxBottom) maxBottom = y + h;
    }
  }
  return maxBottom;
}

export function getEffectiveStripY(stripY = 110, elements = [], logoY = 12, logoH = 76) {
  const baseStripY = Number(stripY) || 110;
  const mastheadBottom = computeMastheadBottomY(elements, logoY, logoH);
  const requiredStripY = mastheadBottom + 10;
  return Math.max(baseStripY, requiredStripY);
}

export function getPageVerticalBounds({
  pageNum = 1,
  logoEnabled = true,
  stripY = 110,
  footerBarEnabled = true,
  rawPaperHeight = 1160,
  elements = [],
  logoY = 12,
  logoH = 76
} = {}) {
  const p = Number(pageNum) || 1;
  const effectiveStripY =
    p === 1 && logoEnabled
      ? getEffectiveStripY(stripY, elements, logoY, logoH)
      : Number(stripY) || 110;
  const baseTop = p === 1 && logoEnabled ? Math.max(142, effectiveStripY + 34) : 56;
  const footerReserve = footerBarEnabled ? 54 : 24;
  const bottomLockY = Math.max(baseTop + 120, (Number(rawPaperHeight) || 1160) - footerReserve);
  return { topBound: baseTop, topLockY: baseTop, bottomLockY, effectiveStripY };
}

export function clampElementToPageBounds(el, opts = {}) {
  if (!el || el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar) {
    return el;
  }
  const rawPaperWidth = Number(opts.rawPaperWidth) || 820;
  const rawPaperHeight = Number(opts.rawPaperHeight) || 1160;
  const marginX = Number(opts.marginX) || PAGE_MARGIN_X;
  const { topBound, bottomLockY, effectiveStripY } = getPageVerticalBounds({
    pageNum: opts.pageNum,
    logoEnabled: opts.logoEnabled,
    stripY: opts.stripY,
    footerBarEnabled: opts.footerBarEnabled,
    rawPaperHeight,
    elements: opts.elements,
    logoY: opts.logoY,
    logoH: opts.logoH
  });

  if (el.isAutoMasthead || el.isMastheadSideSlot) {
    const maxRight = rawPaperWidth - marginX;
    const width = Math.min(maxRight - marginX, Math.max(70, Number(el.width) || 180));
    const x = Math.max(marginX, Math.min(maxRight - width, Number(el.x) || marginX));
    const y = Math.max(6, Number(el.y) || 12);
    const maxAllowedH = Math.max(44, effectiveStripY - 12 - y);
    const height = Math.max(36, Math.min(maxAllowedH, Number(el.height) || 76));
    return { ...el, x, y, width, height };
  }

  const minY = el.isTopNewsGrid ? Math.max(12, effectiveStripY - 40) : topBound;
  const maxY = el.isTopNewsGrid ? Math.max(minY, effectiveStripY - 8) : bottomLockY - 28;
  const maxRight = rawPaperWidth - marginX;
  const x = Math.max(marginX, Math.min(maxRight - 70, Number(el.x) || marginX));
  const maxW = Math.max(70, maxRight - x);
  const width = Math.min(maxW, Math.max(70, Number(el.width) || 180));
  const y = Math.max(minY, Math.min(maxY, Number(el.y) || minY));
  const maxH = el.isTopNewsGrid
    ? Math.max(24, effectiveStripY - 6 - y)
    : Math.max(28, bottomLockY - y);
  const height = Math.min(maxH, Math.max(28, Number(el.height) || 100));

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
  return elements.map((el) => clampElementToPageBounds(el, { ...opts, elements }));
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
  paperMeta = DEFAULT_PAPER_META,
  elements = [],
  logoY = 12,
  logoH = 76
} = {}) {
  const finalY =
    Number(pageNum) === 1
      ? getEffectiveStripY(stripY, elements, logoY, logoH)
      : Number(stripY) || 110;

  return {
    id: `auto_top_strip_p${pageNum}`,
    type: 'TEXT',
    text: paperMeta?.headerText || `యువగళం • పేజీ ${pageNum}`,
    x: PAGE_MARGIN_X,
    y: finalY,
    width: Math.max(200, (Number(rawPaperWidth) || 820) - PAGE_MARGIN_X * 2),
    height: 26,
    bgColor: '#0d47a1',
    color: '#ffffff',
    fontSize: 11,
    textAlign: 'center',
    isAutoTopStrip: true,
    zIndex: 8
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
    zIndex: 8
  };
}

export function buildVerticalDividerElements(
  count = 5,
  rawPaperWidth = 820,
  rawPaperHeight = 1160,
  topY = 136,
  options = {}
) {
  const cols = Math.max(1, Math.min(12, Number(count) || 5));
  const marginX = Number(options.marginX) || PAGE_MARGIN_X;
  const { boxes, gap } = getColumnBoxes({ rawPaperWidth, guideLineCount: cols, marginX });
  const footerReserve = options.footerBarEnabled === false ? 24 : 48;
  const startY = Math.max(40, Number(topY) || 136);
  const lineH = Math.max(120, (Number(rawPaperHeight) || 1160) - startY - footerReserve);
  const lines = [];

  for (let i = 0; i < cols - 1; i += 1) {
    const centerX = Math.round(boxes[i].right + gap / 2);
    lines.push({
      id: `guide_v_${i + 1}`,
      type: 'LINE',
      x: centerX,
      y: startY,
      width: 1.5,
      height: lineH,
      color: '#78909c',
      opacity: 0.85,
      isAutoVerticalDivider: true,
      isGuideLine: true,
      hideOnPdfExport: true,
      zIndex: 3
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
