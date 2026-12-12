export function resolveTargetPageNumber(targetPage, totalPages) {
  const safeTotal = Math.max(1, Number(totalPages) || 1);
  const numericPage = Number(targetPage) || 1;
  return Math.max(1, Math.min(safeTotal, numericPage));
}

export function jumpToPageCard({
  targetPage,
  totalPages,
  pageCardRefs,
  onSetCurrentPage,
  isMobileView,
  onSelectCanvasMobilePanel
}) {
  const nextPage = resolveTargetPageNumber(targetPage, totalPages);
  if (typeof onSetCurrentPage === 'function') {
    onSetCurrentPage(nextPage);
  }
  if (isMobileView && typeof onSelectCanvasMobilePanel === 'function') {
    onSelectCanvasMobilePanel();
  }
  setTimeout(() => {
    const card = pageCardRefs?.current?.[nextPage];
    if (card && typeof card.scrollIntoView === 'function') {
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, 50);
  return nextPage;
}

export function scrollCanvasContainer({
  deltaY,
  scrollContainerRef,
  isMobileView,
  onSelectCanvasMobilePanel
}) {
  if (isMobileView && typeof onSelectCanvasMobilePanel === 'function') {
    onSelectCanvasMobilePanel();
  }
  const offset = Number(deltaY) || 0;
  setTimeout(() => {
    const container = scrollContainerRef?.current;
    if (container && typeof container.scrollBy === 'function') {
      container.scrollBy({ top: offset, behavior: 'smooth' });
    }
  }, 40);
}

export function isElementSelectionBlocked(isGridSelectionLocked) {
  return Boolean(isGridSelectionLocked);
}
