import {
  isNewsGridType,
  calculateSingleLineFontSize,
  splitPageOneNewsAndContinuation
} from './appLayoutHelpers';

export const buildPageTwoFlowElements = (page1Els, rawPaperWidth = 820) => {
  const page1Rects = (page1Els || []).filter(el => isNewsGridType(el.type));
  const page1Photos = (page1Els || []).filter(el => el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO');
  const page1Headers = (page1Els || []).filter(el => el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE');

  const flowedEls = [];
  let currentFlowY = 70;

  page1Rects.forEach((rectEl) => {
    const hasPhotoInside = page1Photos.some(
      p =>
        p.x < rectEl.x + rectEl.width &&
        p.x + p.width > rectEl.x &&
        p.y < rectEl.y + rectEl.height &&
        p.y + p.height > rectEl.y
    );

    const flowInfo = splitPageOneNewsAndContinuation(
      rectEl.text || '',
      rectEl.width,
      rectEl.height,
      rectEl.fontSize || 12,
      hasPhotoInside
    );

    if (flowInfo.hasContinuation && flowInfo.continuedText) {
      const linkedHeadlines = page1Headers.filter(
        h => h.parentRectId === rectEl.id || Math.abs(h.x - rectEl.x) < 25
      );
      const safeW = Math.min(rawPaperWidth - 60, Math.max(240, rectEl.width));

      linkedHeadlines.forEach((hEl, idx) => {
        flowedEls.push({
          ...hEl,
          id: `p2-hdr-${rectEl.id}-${hEl.id}-${idx}`,
          isContinuedHeader: true,
          x: 30,
          y: currentFlowY,
          width: safeW,
          fontSize: calculateSingleLineFontSize(hEl.text, safeW, hEl.type === 'SUB_HEADLINE')
        });
        currentFlowY += (hEl.height || 42);
      });

      flowedEls.push({
        ...rectEl,
        id: `p2-news-${rectEl.id}`,
        isContinuedNews: true,
        x: 30,
        y: currentFlowY + 4,
        width: safeW,
        height: 220,
        fontSize: rectEl.fontSize || 12,
        text: flowInfo.continuedText
      });
      currentFlowY += 245;
    }
  });

  return flowedEls;
};
