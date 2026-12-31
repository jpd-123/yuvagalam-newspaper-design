import { PAGE_MARGIN_X } from './appLayoutHelpers';

function isProtectedLayoutElement(el) {
  if (!el || typeof el !== 'object') return true;
  return Boolean(
    el.isGuideLine ||
    el.isAutoMasthead ||
    el.isAutoTopStrip ||
    el.isAutoBottomBar
  );
}

function getRect(el) {
  const x = Number(el?.x) || 0;
  const y = Number(el?.y) || 0;
  const w = Math.max(20, Number(el?.width) || 120);
  const h = Math.max(20, Number(el?.height) || 60);
  return {
    left: x,
    top: y,
    right: x + w,
    bottom: y + h,
    width: w,
    height: h
  };
}

function rectsOverlap(a, b, pad = 0) {
  return !(
    a.right + pad <= b.left ||
    b.right + pad <= a.left ||
    a.bottom + pad <= b.top ||
    b.bottom + pad <= a.top
  );
}

export function pushNeighborsOnResize(elements = [], resizedId = null, options = {}) {
  if (!Array.isArray(elements) || elements.length === 0 || !resizedId) {
    return Array.isArray(elements) ? elements : [];
  }

  const gutter = Math.max(2, Number(options?.gutter) || 10);
  const rawPaperWidth = Math.max(320, Number(options?.rawPaperWidth) || 820);
  const marginX = Math.max(0, Number(options?.marginX) ?? PAGE_MARGIN_X);
  const maxRight = rawPaperWidth - marginX;

  const anchor = elements.find((el) => el && el.id === resizedId);
  if (!anchor || isProtectedLayoutElement(anchor)) {
    return elements;
  }

  const next = elements.map((el) => (el ? { ...el } : el));
  const anchorIndex = next.findIndex((el) => el && el.id === resizedId);
  if (anchorIndex === -1) return elements;

  const anchorRect = getRect(next[anchorIndex]);

  for (let i = 0; i < next.length; i += 1) {
    const item = next[i];
    if (!item || item.id === resizedId || isProtectedLayoutElement(item)) continue;

    const itemRect = getRect(item);
    if (!rectsOverlap(anchorRect, itemRect, 0)) continue;

    const overlapX = Math.min(anchorRect.right, itemRect.right) - Math.max(anchorRect.left, itemRect.left);
    const overlapY = Math.min(anchorRect.bottom, itemRect.bottom) - Math.max(anchorRect.top, itemRect.top);

    const canPushRight =
      anchorRect.right + gutter + itemRect.width <= maxRight &&
      itemRect.left >= anchorRect.left + anchorRect.width * 0.35;

    if (overlapY > overlapX && canPushRight) {
      const pushedX = Math.min(maxRight - itemRect.width, Math.round(anchorRect.right + gutter));
      next[i] = { ...item, x: Math.max(marginX, pushedX) };
    } else {
      const pushedY = Math.round(anchorRect.bottom + gutter);
      next[i] = { ...item, y: Math.max(itemRect.top, pushedY) };
    }
  }

  return next;
}

export default pushNeighborsOnResize;
