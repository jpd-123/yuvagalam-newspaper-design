import { create } from "zustand";
import { stepGridToNextGuide, resolveGridCollisions } from "../layout/gridEngine";
import {
  applyStoryOk,
  buildPage1TeaserFlow,
  evaluatePageCapacity,
  applyAutoPageSetup
} from "../layout/storyFlow";

export const usePublisherLayoutStore = create(function (set, get) {
  return {
    // 1. కొత్త కంట్రోల్ స్టేట్స్ (పాత వాటిని డిస్టర్బ్ చేయవు)
    isMoveMode: false,
    selectedGridId: null,
    autoSetupPopup: null,

    // 2. Move Grid బటన్ ఆన్/ఆఫ్
    toggleMoveMode: function () {
      set(function (state) {
        return { isMoveMode: !state.isMoveMode };
      });
    },

    selectGrid: function (gridId) {
      set({ selectedGridId: gridId });
    },

    // 3. W+ / W- / H+ / H- క్లిక్ చేసినప్పుడు గైడ్‌లకు స్నాప్ చేసి, ఓవర్‌లాప్ లేకుండా నెట్టడం
    resizeSelectedGrid: function (grids, axis, direction, colGuidesX, rowGuidesY, pageBounds) {
      const activeId = get().selectedGridId;
      if (!activeId) {
        return grids;
      }

      const updated = grids.map(function (g) {
        if (g.id !== activeId) {
          return g;
        }
        const nextSize = stepGridToNextGuide(g, axis, direction, colGuidesX, rowGuidesY, pageBounds);
        return Object.assign({}, g, nextSize);
      });

      return resolveGridCollisions(updated, activeId, 8);
    },

    // 4. వార్త గ్రిడ్ Move (డ్రాగ్) చేసినప్పుడు ఓవర్‌లాప్ కాకుండా సర్దడం
    moveGridTo: function (grids, gridId, newX, newY) {
      const updated = grids.map(function (g) {
        if (g.id !== gridId) {
          return g;
        }
        return Object.assign({}, g, { x: newX, y: newY });
      });

      return resolveGridCollisions(updated, gridId, 8);
    },

    // 5. వార్త OK బటన్ (Page 1 ఫిక్స్‌డ్ vs Page 2+ ఫ్లెక్సిబుల్)
    confirmStoryOk: function (story, pageIndex, measuredHeight, overflowText) {
      return applyStoryOk(story, pageIndex, measuredHeight, overflowText);
    },

    // 6. మొదటి పేజీలో హెడ్‌లైన్ + ఫోటో మాత్రమే ఉంచి, మిగిలినది 2వ పేజీకి పంపడం
    sendRemainingToPage2: function (story) {
      return buildPage1TeaserFlow(story, 1);
    },

    // 7. ఆటో పేజీ సెటప్ క్లిక్ చేసినప్పుడు ముందుగా పాప్-అప్ మెసేజ్ సిద్ధం చేయడం
    checkPageBeforeAutoSetup: function (pageMetrics, stories) {
      const result = evaluatePageCapacity(pageMetrics, stories);
      set({ autoSetupPopup: result });
      return result;
    },

    closeAutoSetupPopup: function () {
      set({ autoSetupPopup: null });
    },

    // 8. పాప్-అప్‌లో యూజర్ OK కొడితే పేజీలోని అన్ని వార్తల బాడీ pt సమానంగా మార్చడం
    runAutoPageSetup: function (pageIndex, stories, pageMetrics, targetPt) {
      set({ autoSetupPopup: null });
      return applyAutoPageSetup(pageIndex, stories, pageMetrics, targetPt);
    }
  };
});

