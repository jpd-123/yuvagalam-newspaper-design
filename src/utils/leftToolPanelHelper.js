export const NEWS_MODEL_OPTIONS = [
  ['RECTANGLE', 'చతురస్రం వార్త'],
  ['L_SHAPE', 'L-షేప్ వార్త'],
  ['L_SHAPE_OPP', 'L-షేప్ ఆపోజిట్ వార్త'],
  ['SINGLE_COL', 'సింగిల్ కాలమ్'],
  ['DOUBLE_COL', 'డబుల్ కాలమ్'],
  ['DIVIDER', 'విభజన గీత']
];

export function buildGridContentPatch(current = {}, patch = {}, fallback = {}) {
  const headline = patch.headline !== undefined ? patch.headline : (current.headline ?? fallback.headline ?? '');
  const subHeadlines = patch.subHeadlines !== undefined ? patch.subHeadlines : (current.subHeadlines ?? fallback.subHeadlines ?? '');
  const dateLine = patch.dateLine !== undefined ? patch.dateLine : (current.dateLine ?? fallback.dateLine ?? '');
  const bodyText = patch.bodyText !== undefined ? patch.bodyText : (current.text ?? fallback.bodyText ?? '');
  return { ...patch, headline, subHeadlines, dateLine, text: bodyText };
}

export function buildPhotoUploadPatch(element = {}, imageUrl = '') {
  const isGrid = Boolean(element?.type && element.type !== 'PICTURE');
  if (isGrid) {
    return {
      photoUrl: imageUrl,
      photoShape: element.photoShape || 'RECT',
      photoWidth: element.photoWidth || Math.min(180, (element.width || 240) - 24),
      photoHeight: element.photoHeight || 110,
      photoX: element.photoX ?? 12,
      photoY: element.photoY ?? 56
    };
  }
  return { imageUrl, photoUrl: imageUrl, objectFit: 'cover' };
}

export function preserveNewsFields(prevEl = {}, nextEl = {}) {
  const keys = [
    'headline', 'subHeadlines', 'dateLine',
    'photoUrl', 'photoShape', 'photoBorderRadius',
    'photoWidth', 'photoHeight', 'photoX', 'photoY'
  ];
  const merged = { ...nextEl };
  keys.forEach((k) => {
    if (merged[k] === undefined && prevEl[k] !== undefined) merged[k] = prevEl[k];
  });
  return merged;
}
