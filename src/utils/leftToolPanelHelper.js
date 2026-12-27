export const NEWS_MODEL_OPTIONS = [
  ['RECTANGLE', 'చతురస్రం వార్త'],
  ['L_SHAPE', 'L-షేప్ వార్త'],
  ['L_SHAPE_OPP', 'L-షేప్ ఆపోజిట్ వార్త'],
  ['SINGLE_COL', 'సింగిల్ కాలమ్'],
  ['DOUBLE_COL', 'డబుల్ కాలమ్'],
  ['DIVIDER', 'విభజన గీత']
];

export const DEFAULT_BODY_PT = 9;

export function fitSingleLineFontPx(text = '', boxWidth = 220, maxPx = 18, minPx = 8.5) {
  const clean = String(text || '').trim();
  if (!clean) return maxPx;
  const approxCharW = 0.58;
  const needed = Math.floor((Math.max(60, boxWidth - 8)) / (clean.length * approxCharW));
  return Math.max(minPx, Math.min(maxPx, needed));
}
