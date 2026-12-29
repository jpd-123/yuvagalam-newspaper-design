import { resolveGridCollisions } from "./gridEngine";

export function applyStoryOk(story, pageIndex, measuredHeight, overflowText) {
  const baseStory = Object.assign({}, story);
  const safeOverflow = typeof overflowText === "string" ? overflowText : "";

  if (pageIndex === 0) {
    return Object.assign({}, baseStory, {
      isLockedHeight: true,
      overflowToNextPage: safeOverflow.length > 0,
      continuedBody: safeOverflow,
      status: "ok"
    });
  }

  const minHeight = typeof baseStory.minH === "number" ? baseStory.minH : 60;
  const nextHeight = typeof measuredHeight === "number" ? measuredHeight : baseStory.h;

  return Object.assign({}, baseStory, {
    h: Math.max(minHeight, nextHeight),
    isLockedHeight: false,
    status: "ok"
  });
}

export function buildPage1TeaserFlow(story, targetPageIndex) {
  const nextPage = typeof targetPageIndex === "number" ? targetPageIndex : 1;
  const fullBody = typeof story.body === "string" ? story.body : "";
  const teaserBody = typeof story.teaserText === "string" ? story.teaserText : "";

  return Object.assign({}, story, {
    mode: "teaser_p1",
    showPhotoOnPage1: true,
    showHeadlineOnPage1: true,
    showSubheadOnPage1: true,
    page1Body: teaserBody,
    continuedPageIndex: nextPage,
    continuedBody: fullBody,
    overflowToNextPage: fullBody.length > 0
  });
}

export function evaluatePageCapacity(pageMetrics, stories) {
  const usableHeight = pageMetrics && typeof pageMetrics.usableHeight === "number" ? pageMetrics.usableHeight : 900;
  const gap = pageMetrics && typeof pageMetrics.gap === "number" ? pageMetrics.gap : 8;
  const smallStoryH = pageMetrics && typeof pageMetrics.smallStoryH === "number" ? pageMetrics.smallStoryH : 140;
  const largeStoryH = pageMetrics && typeof pageMetrics.largeStoryH === "number" ? pageMetrics.largeStoryH : 280;

  const usedHeight = (Array.isArray(stories) ? stories : []).reduce(function (sum, item) {
    const h = item && typeof item.h === "number" ? item.h : 0;
    return sum + h + gap;
  }, 0);

  const freeHeight = Math.max(0, Math.round(usableHeight - usedHeight));
  let suggestion = "పేజీ దాదాపు నిండింది. ఆటో పేజీ సెటప్ చేయాలా?";
  let canFitLarge = false;
  let canFitSmallPair = false;

  if (freeHeight >= largeStoryH) {
    canFitLarge = true;
    canFitSmallPair = freeHeight >= smallStoryH * 2;
    suggestion = canFitSmallPair
      ? "ఇంకా ఒక పెద్ద వార్త లేదా రెండు చిన్న వార్తలు పడతాయి. వార్త పెడతారా? ఆటో పేజీ సెటప్ చేయాలా?"
      : "ఇంకా ఒక పెద్ద వార్త పడే అవకాశం ఉంది. వార్త పెడతారా? ఆటో పేజీ సెటప్ చేయాలా?";
  } else if (freeHeight >= smallStoryH) {
    suggestion = "ఇంకా ఒక చిన్న వార్త పడే అవకాశం ఉంది. వార్త పెడతారా? ఆటో పేజీ సెటప్ చేయాలా?";
  }

  return {
    freeHeight: freeHeight,
    canFitLarge: canFitLarge,
    canFitSmallPair: canFitSmallPair,
    suggestion: suggestion
  };
}

export function applyAutoPageSetup(pageIndex, stories, pageMetrics, targetPt) {
  const safeStories = Array.isArray(stories) ? stories : [];
  const basePt = typeof targetPt === "number" ? targetPt : 10;
  const gap = pageMetrics && typeof pageMetrics.gap === "number" ? pageMetrics.gap : 8;
  const usableHeight = pageMetrics && typeof pageMetrics.usableHeight === "number" ? pageMetrics.usableHeight : 900;

  const totalCurrentH = safeStories.reduce(function (sum, s) {
    return sum + (typeof s.h === "number" ? s.h : 120);
  }, 0);

  const ratio = totalCurrentH > 0 ? usableHeight / totalCurrentH : 1;
  const clampedRatio = Math.max(0.85, Math.min(1.15, ratio));
  const balancedPt = Math.max(8.5, Math.min(12, Number((basePt * clampedRatio).toFixed(1))));

  const resizedStories = safeStories.map(function (story) {
    const copy = Object.assign({}, story);
    copy.bodyFontPt = balancedPt;

    if (pageIndex === 0 || copy.isLockedHeight) {
      return copy;
    }

    const currentH = typeof copy.h === "number" ? copy.h : 120;
    const minH = typeof copy.minH === "number" ? copy.minH : 60;
    copy.h = Math.max(minH, Math.round(currentH * clampedRatio));
    return copy;
  });

  const reflowedGrids = resolveGridCollisions(resizedStories, null, gap);

  return {
    balancedPt: balancedPt,
    stories: reflowedGrids
  };
}

