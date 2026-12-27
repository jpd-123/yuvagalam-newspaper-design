export const NEWS_MODEL_OPTIONS = [
  ['RECTANGLE', 'చతురస్రం వార్త'],
  ['L_SHAPE', 'L-షేప్ వార్త'],
  ['L_SHAPE_OPP', 'L-షేప్ ఆపోజిట్ వార్త'],
  ['SINGLE_COL', 'సింగిల్ కాలమ్'],
  ['DOUBLE_COL', 'డబుల్ కాలమ్'],
  ['DIVIDER', 'విభజన గీత']
];

export const BULLET_OPTIONS = ['•', '▸', '▪', '❖', '—', '★'];

export const DEFAULT_BODY_PT = 9;

export function fitSingleLineFontPx(text = '', boxWidth = 220, maxPx = 17, minPx = 8.5) {
  const clean = String(text || '').trim();
  if (!clean) return maxPx;
  const approxCharW = 0.56;
  const needed = Math.floor(Math.max(60, boxWidth - 8) / (clean.length * approxCharW));
  return Math.max(minPx, Math.min(maxPx, needed));
}

export function normalizeGridPhotos(el = {}) {
  if (Array.isArray(el.photos) && el.photos.length > 0) {
    return el.photos.map((p, idx) => ({
      id: p.id || `photo_${idx}`,
      url: p.url || p.photoUrl || '',
      x: p.x ?? 10,
      y: p.y ?? 92 + idx * 18,
      width: p.width || 140,
      height: p.height || 100,
      shape: p.shape || 'RECT',
      zIndex: p.zIndex || 6 + idx
    })).filter((p) => p.url);
  }
  if (el.photoUrl) {
    return [{
      id: 'photo_0',
      url: el.photoUrl,
      x: el.photoX ?? 10,
      y: el.photoY ?? 92,
      width: el.photoWidth || 140,
      height: el.photoHeight || 100,
      shape: el.photoShape || 'RECT',
      zIndex: 6
    }];
  }
  return [];
}

export function getDefaultFieldStyles(baseFont = 'Gidugu', baseColor = '#000000') {
  return {
    headlineStyle: { color: baseColor, bgColor: 'transparent', bold: true, fontFamily: baseFont, align: 'justify' },
    subStyle: { color: '#222222', bgColor: 'transparent', bold: true, fontFamily: baseFont, align: 'left' },
    dateStyle: { color: '#444444', bgColor: 'transparent', bold: false, fontFamily: baseFont, align: 'left' },
    bodyStyle: { color: baseColor, bgColor: 'transparent', bold: false, fontFamily: baseFont, align: 'justify' }
  };
}

export function buildGridContentPatch(current = {}, patch = {}, fallback = {}) {
  const headline = patch.headline !== undefined ? patch.headline : (current.headline ?? fallback.headline ?? '');
  const subHeadlines = patch.subHeadlines !== undefined ? patch.subHeadlines : (current.subHeadlines ?? fallback.subHeadlines ?? '');
  const dateLine = patch.dateLine !== undefined ? patch.dateLine : (current.dateLine ?? fallback.dateLine ?? '');
  const bodyText = patch.bodyText !== undefined ? patch.bodyText : (current.text ?? fallback.bodyText ?? '');
  return { ...patch, headline, subHeadlines, dateLine, text: bodyText };
}

export function buildPhotoUploadPatch(element = {}, imageUrl = '') {
  const isGrid = Boolean(element?.type && element.type !== 'PICTURE');
  const existingPhotos = normalizeGridPhotos(element);
  if (isGrid) {
    const idx = existingPhotos.length;
    const newPhoto = {
      id: `photo_${Date.now()}_${idx}`,
      url: imageUrl,
      x: 10 + ((idx * 14) % 42),
      y: 96 + ((idx * 22) % 66),
      width: Math.min(165, Math.max(90, (element.width || 240) - 28)),
      height: 104,
      shape: 'RECT',
      zIndex: 6 + idx
    };
    const photos = [...existingPhotos, newPhoto];
    return {
      photos,
      activePhotoId: newPhoto.id,
      photoUrl: newPhoto.url,
      photoShape: newPhoto.shape,
      photoWidth: newPhoto.width,
      photoHeight: newPhoto.height,
      photoX: newPhoto.x,
      photoY: newPhoto.y
    };
  }
  return { imageUrl, photoUrl: imageUrl, objectFit: 'cover' };
}

export function preserveNewsFields(prevEl = {}, nextEl = {}) {
  const keys = [
    'headline', 'subHeadlines', 'dateLine', 'bodyOffsetY',
    'headlineStyle', 'subStyle', 'dateStyle', 'bodyStyle',
    'photos', 'activePhotoId',
    'photoUrl', 'photoShape', 'photoBorderRadius',
    'photoWidth', 'photoHeight', 'photoX', 'photoY'
  ];
  const merged = { ...nextEl };
  keys.forEach((k) => {
    if (merged[k] === undefined && prevEl[k] !== undefined) merged[k] = prevEl[k];
  });
  return merged;
}
