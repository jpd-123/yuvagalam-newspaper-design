import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import TopPanel from './components/Panels/TopPanel';
import { LeftToolPanel } from './components/Panels/LeftToolPanel';
import { RightStylePanel } from './components/Panels/RightStylePanel';
import { BottomStyleBar } from './components/Panels/BottomStyleBar';
import MasterPageSetupPanel from './components/Panels/MasterPageSetupPanel';
import PageCanvas from './components/Canvas/PageCanvas';
import { ExportPdfModal } from './components/Modals/ExportPdfModal';
import { MobileToolbar } from './components/Toolbars/MobileToolbar';
import {
  DEFAULT_PAPER_META, PAPER_DIMENSIONS, PAGE_MARGIN_X, HAIRLINE_WHITE_SHADOW,
  isNewsGridType, getColumnBoxes, getPageVerticalBounds, clampElementToPageBounds,
  lockElementsWithinPageBottom, createDefaultPagesElements, buildAutoMastheadElements,
  buildAutoTopStripElement, buildAutoBottomBarElement, buildVerticalDividerElements,
  buildMasterSnapshotFromState, parseImportedMasterPayload
} from './utils/appLayoutHelpers';
import { loadInitialStudioState, persistStudioState, STORAGE_KEY_MASTERS } from './utils/layoutStorageHelper';
import { preserveNewsFields } from './utils/leftToolPanelHelper';

const DEFAULT_LOCK_SETTINGS = { font: false, color: false, bgColor: false, dimensions: false };
const isGuideItem = (el) => Boolean(el && (el.isGuideLine || el.isAutoVerticalDivider || el.isAutoPageFrame || el.type === 'DIVIDER'));

class PanelErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, errorMsg: '' }; }
  static getDerivedStateFromError(error) { return { hasError: true, errorMsg: error?.message || 'Panel render error' }; }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '10px', background: '#3b1d1d', color: '#ffccbc', fontSize: '11px' }}>
          <strong>{this.props.label || 'ప్యానెల్'} లోపం:</strong> {this.state.errorMsg}
          <button type="button" onClick={() => this.setState({ hasError: false, errorMsg: '' })} style={{ marginLeft: '8px' }}>రీలోడ్</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function findFreeVerticalYInColumn(els, box, preferredY, height, topBound, bottomLockY) {
  const h = Math.max(80, Math.min(260, height || 140));
  const minY = Math.max(topBound, Math.min(bottomLockY - h, preferredY));
  const overlaps = (yTop) => els.some((e) => {
    if (!e || isGuideItem(e) || e.isAutoMasthead || e.isAutoTopStrip || e.isAutoBottomBar || e.isMastheadSideSlot) return false;
    const x1 = Number(e.x) || 0, x2 = x1 + (Number(e.width) || 120);
    if (Math.min(box.right, x2) - Math.max(box.left, x1) <= 18) return false;
    const y1 = Number(e.y) || 0, y2 = y1 + (Number(e.height) || 100);
    return Math.min(yTop + h, y2) - Math.max(yTop, y1) > 12;
  });
  if (!overlaps(minY)) return minY;
  for (let y = topBound; y <= bottomLockY - h; y += 16) {
    if (!overlaps(y)) return y;
  }
  return minY;
}

function useStudioEngine() {
  const initial = useMemo(() => loadInitialStudioState(), []);
  const isInitRef = useRef(true);
  const quickNewsRef = useRef(null);

  const [state, setState] = useState(() => {
    const pCount = initial.pageCount || 4;
    const defaultPages = createDefaultPagesElements(pCount);
    const restoredPages = initial.pagesElements && typeof initial.pagesElements === 'object' && Object.keys(initial.pagesElements).length > 0
      ? { ...defaultPages, ...initial.pagesElements } : defaultPages;
    return {
      activeMode: initial.activeMode || 'MASTER', topTabMode: initial.topTabMode || 'white-paper',
      paperSize: initial.paperSize || 'బ్రాడ్ షీట్', pageCount: pCount, currentPage: initial.currentPage || 1,
      selectedFont: initial.selectedFont || 'Gidugu', fontSize: initial.fontSize || 9.5,
      bgColor: initial.bgColor || '#ffffff', textColor: initial.textColor || '#000000',
      activeTool: 'POINTER', selectedShape: null, activeField: 'H', selectedElementId: null,
      showPdfModal: false, showMasterSetupPanel: initial.showMasterSetupPanel ?? true,
      showSavedMastersPanel: false, showMobileUploadModal: false, mobilePanel: 'CANVAS',
      scrollFocusMode: false, zoomBoost: 0, mainLogoUrl: initial.mainLogoUrl || '',
      logoX: initial.logoX ?? 190, logoY: initial.logoY ?? 12, logoW: initial.logoW ?? 420, logoH: initial.logoH ?? 76,
      stripY: initial.stripY ?? 110, headerBarEnabled: initial.headerBarEnabled ?? true, footerBarEnabled: initial.footerBarEnabled ?? true,
      guideLineCount: initial.guideLineCount ?? 5, showGuideLines: initial.showGuideLines ?? true,
      pendingGridPlacement: false, paperMeta: initial.paperMeta || DEFAULT_PAPER_META,
      lockSettings: initial.lockSettings || DEFAULT_LOCK_SETTINGS,
      savedPagesMap: initial.savedPagesMap || restoredPages, savedMasters: initial.savedMasters || [],
      activeMasterId: initial.activeMasterId || null, pagesElements: restoredPages
    };
  });

  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1024));
  useEffect(() => {
    const onResize = () => setViewportWidth(typeof window !== 'undefined' ? window.innerWidth : 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isInitRef.current) { isInitRef.current = false; return; }
    persistStudioState({ ...state, logoEnabled: true });
  }, [state]);

  const patch = useCallback((updater) => {
    setState((prev) => (typeof updater === 'function' ? { ...prev, ...updater(prev) } : { ...prev, ...updater }));
  }, []);

  const dims = PAPER_DIMENSIONS[state.paperSize] || PAPER_DIMENSIONS['బ్రాడ్ షీట్'];
  const rawPaperWidth = parseInt(dims.width, 10) || 820;
  const rawPaperHeight = parseInt(dims.minHeight, 10) || 1160;
  const totalPages = Math.max(state.pageCount, Object.keys(state.pagesElements).length || 1, state.currentPage);

  const lockOpts = useMemo(() => ({
    pageNum: state.currentPage, logoEnabled: true, stripY: state.stripY,
    footerBarEnabled: state.footerBarEnabled, rawPaperWidth, rawPaperHeight, marginX: PAGE_MARGIN_X
  }), [state.currentPage, state.stripY, state.footerBarEnabled, rawPaperWidth, rawPaperHeight]);

  const currentElements = useMemo(() => {
    const raw = state.pagesElements[state.currentPage] || [];
    const guides = state.showGuideLines && !raw.some((e) => e.isAutoVerticalDivider)
      ? buildVerticalDividerElements(state.guideLineCount, rawPaperWidth, rawPaperHeight, state.stripY + 26, { marginX: PAGE_MARGIN_X, footerBarEnabled: state.footerBarEnabled }).map((g) => ({ ...g, type: 'DIVIDER', isAutoVerticalDivider: true }))
      : [];
    const merged = [...guides, ...raw.filter((e) => state.showGuideLines || !isGuideItem(e))];
    return merged.map((el) => (isGuideItem(el) || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead)
      ? el : preserveNewsFields(el, clampElementToPageBounds(el, lockOpts)));
  }, [state.pagesElements, state.currentPage, state.showGuideLines, state.guideLineCount, state.stripY, state.footerBarEnabled, rawPaperWidth, rawPaperHeight, lockOpts]);

  const selectedElement = useMemo(() => currentElements.find((el) => el.id === state.selectedElementId) || null, [currentElements, state.selectedElementId]);

  const updatePageElements = useCallback((pNum, fn) => {
    const key = Number(pNum) || 1;
    patch((prev) => {
      const cur = Array.isArray(prev.pagesElements[key]) ? prev.pagesElements[key] : [];
      const nextEls = fn(cur).filter((e) => !isGuideItem(e));
      return { pagesElements: { ...prev.pagesElements, [key]: nextEls }, savedPagesMap: { ...prev.savedPagesMap, [key]: nextEls } };
    });
  }, [patch]);

  const rebuildPage = useCallback((els, pNum, prev, opts = {}) => {
    const logoUrl = opts.mainLogoUrl ?? prev.mainLogoUrl;
    const meta = opts.paperMeta || prev.paperMeta;
    const masthead = els.find((e) => e.isAutoMasthead);
    const next = els.filter((e) => !e.isAutoMasthead && !e.isAutoTopStrip && !e.isAutoBottomBar && !isGuideItem(e));
    if (Number(pNum) === 1) {
      next.unshift(...buildAutoMastheadElements({ logoUrl, logoX: masthead?.x ?? prev.logoX, logoY: masthead?.y ?? prev.logoY, logoW: masthead?.width ?? prev.logoW, logoH: masthead?.height ?? prev.logoH, paperMeta: meta }));
    }
    if (prev.headerBarEnabled) next.push(buildAutoTopStripElement({ pageNum: pNum, stripY: prev.stripY, rawPaperWidth, paperMeta: meta, elements: next, logoY: prev.logoY, logoH: prev.logoH }));
    if (prev.footerBarEnabled) next.push(buildAutoBottomBarElement({ pageNum: pNum, rawPaperWidth, rawPaperHeight, paperMeta: meta }));
    return next;
  }, [rawPaperWidth, rawPaperHeight]);

  const resetStudioEngine = useCallback(() => {
    try { localStorage.removeItem(STORAGE_KEY_MASTERS); } catch (_) {}
    const fresh = createDefaultPagesElements(4);
    setState((prev) => ({
      ...prev, activeMode: 'MASTER', topTabMode: 'new-master', paperSize: 'బ్రాడ్ షీట్', pageCount: 4, currentPage: 1,
      selectedElementId: null, mainLogoUrl: '', bgColor: '#ffffff', savedPagesMap: fresh, pagesElements: fresh,
      activeMasterId: null, savedMasters: [], showMasterSetupPanel: true, showSavedMastersPanel: false, showMobileUploadModal: false, mobilePanel: 'CANVAS'
    }));
  }, []);

  quickNewsRef.current = (detail) => {
    if (!detail?.targetGridId) return;
    const p = Number(state.currentPage) || 1;
    const font = state.lockSettings.font ? state.selectedFont : (detail.fontFamily || state.selectedFont || 'Gidugu');
    const pt = state.paperSize === 'A3 సైజ్' ? 9.5 : 9;
    updatePageElements(p, (els) => lockElementsWithinPageBottom(els.map((item) => item.id !== detail.targetGridId ? item : preserveNewsFields(item, clampElementToPageBounds({
      ...item, headline: detail.headline ?? item.headline ?? '', subHeadlines: detail.subHeadlines ?? item.subHeadlines ?? '',
      dateLine: detail.dateLine ?? item.dateLine ?? '', text: detail.bodyText ?? item.text ?? '', fontFamily: font,
      color: detail.fontColor || '#000000', fontSize: pt, manualFontSize: true, textAlign: 'justify'
    }, lockOpts))), lockOpts));
  };
  useEffect(() => {
    const onQuick = (e) => quickNewsRef.current?.(e?.detail);
    window.addEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
    return () => window.removeEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
  }, []);

  return { state, patch, dims, rawPaperWidth, rawPaperHeight, totalPages, lockOpts, currentElements, selectedElement, viewportWidth, isMobileView: viewportWidth < 768, updatePageElements, rebuildPage, resetStudioEngine };
}
