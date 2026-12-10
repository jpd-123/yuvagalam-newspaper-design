import {
  isNewsGridType,
  calculateSingleLineFontSize,
  calculateSubHeadlineFontSize,
  splitPageOneNewsAndContinuation
} from './appLayoutHelpers';

export const buildPageTwoFlowElements = (page1Els, rawPaperWidth = 820) => {
  const list = Array.isArray(page1Els) ? page1Els : [];
  const page1Rects = list.filter(el => isNewsGridType(el.type));
  const page1Photos = list.filter(el => el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO');
  const page1Headers = list.filter(el => el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE');

  const flowedEls = [];
  let currentFlowY = 72;

  page1Rects.forEach((rectEl) => {
    const hasPhotoInside = page1Photos.some(
      p =>
        p.x < rectEl.x + rectEl.width &&
        p.x + p.width > rectEl.x &&
        p.y < rectEl.y + rectEl.height &&
        p.y + p.height > rectEl.y
    );

    const gridPt = rectEl.fontSize || 12;
    const flowInfo = splitPageOneNewsAndContinuation(
      rectEl.text || '',
      rectEl.width,
      rectEl.height,
      gridPt,
      hasPhotoInside
    );

    if (flowInfo.hasContinuation && flowInfo.continuedText) {
      const linkedHeaders = page1Headers.filter(
        h => h.parentRectId === rectEl.id || Math.abs((h.x || 0) - (rectEl.x || 0)) < 25
      );
      const safeW = Math.min(Math.max(240, rawPaperWidth - 60), Math.max(240, rectEl.width || 300));

      linkedHeaders.forEach((hEl, idx) => {
        const isSub = hEl.type === 'SUB_HEADLINE';
        const hFontSize = isSub
          ? calculateSubHeadlineFontSize(hEl.text, safeW, 1)
          : calculateSingleLineFontSize(hEl.text, safeW, false);
        const hHeight = Math.max(28, hEl.height || (isSub ? 32 : 42));

        flowedEls.push({
          ...hEl,
          id: `p2-hdr-${rectEl.id}-${hEl.id}-${idx}`,
          isContinuedHeader: true,
          x: 30,
          y: currentFlowY,
          width: safeW,
          height: hHeight,
          fontSize: hFontSize,
          manualFontSize: true,
          singleLine: !isSub
        });
        currentFlowY += hHeight + 4;
      });

      const charsPerLine = Math.max(20, Math.floor((safeW - 20) / (gridPt * 0.72)));
      const linesNeeded = Math.max(4, Math.ceil(flowInfo.continuedText.length / charsPerLine) + 2);
      const bodyHeight = Math.max(160, linesNeeded * (gridPt * 1.42) + 28);

      flowedEls.push({
        ...rectEl,
        id: `p2-news-${rectEl.id}`,
        isContinuedNews: true,
        x: 30,
        y: currentFlowY + 4,
        width: safeW,
        height: bodyHeight,
        fontSize: gridPt,
        text: flowInfo.continuedText
      });

      currentFlowY += bodyHeight + 24;
    }
  });

  return flowedEls;
};
