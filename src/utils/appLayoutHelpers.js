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

export const calculateSingleLineFontSize = (text, boxWidth, isSubHeadline = false) => {
  const usableWidth = Math.max(60, (boxWidth || 260) - 20);
  const cleanText = (text || '').replace(/\s+/g, ' ').trim();
  const cleanLength = Math.max(1, cleanText.length);
  const maxAllowed = isSubHeadline ? 18 : 24;
  const minAllowed = isSubHeadline ? 8 : 9;
  const estimatedPt = Math.floor((usableWidth / cleanLength) * 1.0);
  return Math.max(minAllowed, Math.min(maxAllowed, estimatedPt));
};

export const splitPageOneNewsAndContinuation = (fullText, gridWidth, gridHeight, ptSize = 12, hasPhoto = false) => {
  const text = fullText || '';
  if (!text.trim()) return { page1Text: '', continuedText: '', hasContinuation: false };

  const effectiveWidth = Math.max(110, hasPhoto ? (gridWidth - 110) : gridWidth);
  const charsPerLine = Math.max(18, Math.floor((effectiveWidth - 12) / ((ptSize || 12) * 0.78)));
  const lineHeightPx = (ptSize || 12) * 1.38;
  const maxLines = Math.max(3, Math.floor((Math.max(70, gridHeight || 140) - 24) / lineHeightPx));
  const maxChars = charsPerLine * maxLines;

  if (text.length <= maxChars) return { page1Text: text, continuedText: '', hasContinuation: false };

  const sliceAt = text.lastIndexOf(' ', maxChars);
  const cutIndex = sliceAt > Math.floor(maxChars * 0.6) ? sliceAt : maxChars;
  const firstPart = text.slice(0, cutIndex).trim();
  const restPart = text.slice(cutIndex).trim();
  if (!restPart) return { page1Text: text, continuedText: '', hasContinuation: false };

  return {
    page1Text: `${firstPart} ... (తరువాయి భాగం 2 లో)`,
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
    g => clickX >= g.x - 20 && clickX <= g.x + g.width + 20 && clickY >= g.y - 120 && clickY <= g.y + g.height + 20
  );
  return containing || rectGrids[rectGrids.length - 1];
};
                                   
