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
  DEFAULT_PAPER_META,
  PAPER_DIMENSIONS,
  PAGE_MARGIN_X,
  HAIRLINE_WHITE_SHADOW,
  isNewsGridType,
  getColumnBoxes,
  getPageVerticalBounds,
  clampElementToPageBounds,
  lockElementsWithinPageBottom,
  createDefaultPagesElements,
  buildAutoMastheadElements,
  buildAutoTopStripElement,
  buildAutoBottomBarElement,
  buildVerticalDividerElements,
  buildMasterSnapshotFromState,
  parseImportedMasterPayload
} from './utils/appLayoutHelpers';
import {
  loadInitialStudioState,
  persistStudioState,
  STORAGE_KEY_MASTERS
} from './utils/layoutStorageHelper';
import { preserveNewsFields } from './utils/leftToolPanelHelper';

const DEFAULT_LOCK_SETTINGS = { font: false, color: false, bgColor: false, dimensions: false };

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
function useStudioEngine() {
  const initial = useMemo(() => loadInitialStudioState(), []);
  const isInitRef = useRef(true);
  const quickNewsRef = useRef(null);

  const [state, setState] = useState(() => {
    const pCount = initial.pageCount || 4;
    const defaultPages = createDefaultPagesElements(pCount);
    const restoredPages =
      initial.pagesElements && typeof initial.pagesElements === 'object' && Object.keys(initial.pagesElements).length > 0
        ? { ...defaultPages, ...initial.pagesElements }
        : defaultPages;

    return {
      activeMode: initial.activeMode || 'MASTER',
      topTabMode: initial.topTabMode || 'white-paper',
      paperSize: initial.paperSize || 'బ్రాడ్ షీట్',
      pageCount: pCount,
      currentPage: initial.currentPage || 1,
      selectedFont: initial.selectedFont || 'Gidugu',
      fontSize: initial.fontSize || 9.5,
      bgColor: initial.bgColor || '#ffffff',
      textColor: initial.textColor || '#000000',
      activeTool: 'POINTER',
      selectedShape: null,
      activeField: 'H',
      selectedElementId: null,
      showPdfModal: false,
      showMasterSetupPanel: initial.showMasterSetupPanel ?? true,
      showSavedMastersPanel: false,
      showMobileUploadModal: false,
      mobilePanel: 'CANVAS',
      scrollFocusMode: false,
      zoomBoost: 0,
      mainLogoUrl: initial.mainLogoUrl || '',
      logoX: initial.logoX ?? 190,
      logoY: initial.logoY ?? 12,
      logoW: initial.logoW ?? 420,
      logoH: initial.logoH ?? 76,
      stripY: initial.stripY ?? 110,
      headerBarEnabled: initial.headerBarEnabled ?? true,
      footerBarEnabled: initial.footerBarEnabled ?? true,
      guideLineCount: initial.guideLineCount ?? 5,
      showGuideLines: initial.showGuideLines ?? true,
      pendingGridPlacement: false,
      paperMeta: initial.paperMeta || DEFAULT_PAPER_META,
      lockSettings: initial.lockSettings || DEFAULT_LOCK_SETTINGS,
      savedPagesMap: initial.savedPagesMap || restoredPages,
      savedMasters: initial.savedMasters || [],
      activeMasterId: initial.activeMasterId || null,
      pagesElements: restoredPages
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
    return raw.map((el) => (el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead)
      ? el : preserveNewsFields(el, clampElementToPageBounds(el, lockOpts)));
  }, [state.pagesElements, state.currentPage, lockOpts]);

  const selectedElement = useMemo(
    () => currentElements.find((el) => el.id === state.selectedElementId) || null,
    [currentElements, state.selectedElementId]
  );

  const updatePageElements = useCallback((pNum, fn) => {
    const key = Number(pNum) || 1;
    patch((prev) => {
      const cur = Array.isArray(prev.pagesElements[key]) ? prev.pagesElements[key] : [];
      const nextEls = fn(cur);
      return {
        pagesElements: { ...prev.pagesElements, [key]: nextEls },
        savedPagesMap: { ...prev.savedPagesMap, [key]: nextEls }
      };
    });
  }, [patch]);

  const rebuildPage = useCallback((els, pNum, prev, opts = {}) => {
    const logoUrl = opts.mainLogoUrl ?? prev.mainLogoUrl;
    const meta = opts.paperMeta || prev.paperMeta;
    const masthead = els.find((e) => e.isAutoMasthead);
    const next = els.filter((e) => !e.isAutoMasthead && !e.isAutoTopStrip && !e.isAutoBottomBar);
    if (Number(pNum) === 1) {
      next.unshift(...buildAutoMastheadElements({
        logoUrl, logoX: masthead?.x ?? prev.logoX, logoY: masthead?.y ?? prev.logoY,
        logoW: masthead?.width ?? prev.logoW, logoH: masthead?.height ?? prev.logoH, paperMeta: meta
      }));
    }
    if (prev.headerBarEnabled) next.push(buildAutoTopStripElement({ pageNum: pNum, stripY: prev.stripY, rawPaperWidth, paperMeta: meta }));
    if (prev.footerBarEnabled) next.push(buildAutoBottomBarElement({ pageNum: pNum, rawPaperWidth, rawPaperHeight, paperMeta: meta }));
    return next;
  }, [rawPaperWidth, rawPaperHeight]);

  const resetStudioEngine = useCallback(() => {
    try { localStorage.removeItem(STORAGE_KEY_MASTERS); } catch (_) {}
    const fresh = createDefaultPagesElements(4);
    setState((prev) => ({
      ...prev, activeMode: 'MASTER', topTabMode: 'new-master', paperSize: 'బ్రాడ్ షీట్',
      pageCount: 4, currentPage: 1, selectedElementId: null, mainLogoUrl: '',
      bgColor: '#ffffff', savedPagesMap: fresh, pagesElements: fresh, activeMasterId: null,
      savedMasters: [], showMasterSetupPanel: true, showSavedMastersPanel: false,
      showMobileUploadModal: false, mobilePanel: 'CANVAS'
    }));
  }, []);

  quickNewsRef.current = (detail) => {
    if (!detail?.targetGridId) return;
    const p = Number(state.currentPage) || 1;
    const font = state.lockSettings.font ? state.selectedFont : (detail.fontFamily || state.selectedFont || 'Gidugu');
    const pt = state.paperSize === 'A3 సైజ్' ? 9.5 : 9;
    updatePageElements(p, (els) => lockElementsWithinPageBottom(els.map((item) => item.id !== detail.targetGridId ? item : preserveNewsFields(item, clampElementToPageBounds({
      ...item, headline: detail.headline ?? item.headline ?? '', subHeadlines: detail.subHeadlines ?? item.subHeadlines ?? '',
      dateLine: detail.dateLine ?? item.dateLine ?? '', text: detail.bodyText ?? item.text ?? '',
      fontFamily: font, color: detail.fontColor || '#000000', fontSize: pt, manualFontSize: true, textAlign: 'justify'
    }, lockOpts))), lockOpts));
  };

  useEffect(() => {
    const onQuick = (e) => quickNewsRef.current?.(e?.detail);
    window.addEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
    return () => window.removeEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
  }, []);

  return {
    state, patch, dims, rawPaperWidth, rawPaperHeight, totalPages, lockOpts,
    currentElements, selectedElement, viewportWidth, isMobileView: viewportWidth < 768,
    updatePageElements, rebuildPage, resetStudioEngine
  };
}
export default function App() {
  const engine = useStudioEngine();
  const { state, patch, dims, rawPaperWidth, rawPaperHeight, totalPages, lockOpts, currentElements, selectedElement, isMobileView, updatePageElements, rebuildPage, resetStudioEngine } = engine;
  const pageRef = useRef(null);
  const importRef = useRef(null);

  const isWhitePaperMode = state.topTabMode === 'white-paper' || (!isMobileView && state.mobilePanel === 'CANVAS');
  const isSetupFocusView = isMobileView && state.showMasterSetupPanel && state.activeMode === 'MASTER';
  const activeStyleKey = state.activeField === 'H' ? 'headlineStyle' : state.activeField === 'Sub' ? 'subStyle' : state.activeField === 'Date' ? 'dateStyle' : 'bodyStyle';
  const activeFontSize = selectedElement?.[activeStyleKey]?.fontSize || selectedElement?.fontSize || state.fontSize || 9.5;
  const effectiveScale = useMemo(() => {
    const availW = isMobileView ? Math.max(210, engine.viewportWidth - (state.showMasterSetupPanel ? 175 : 178)) : Math.max(360, engine.viewportWidth - 520);
    return Math.max(0.18, Math.min(2.2, +(Math.min(1, Math.max(0.22, availW / rawPaperWidth)) + state.zoomBoost).toFixed(2)));
  }, [isMobileView, engine.viewportWidth, state.showMasterSetupPanel, rawPaperWidth, state.zoomBoost]);

  const updateEl = useCallback((id, p) => {
    updatePageElements(state.currentPage, (els) => els.map((e) => e.id === id ? preserveNewsFields(e, clampElementToPageBounds({ ...e, ...p }, lockOpts)) : e));
  }, [updatePageElements, state.currentPage, lockOpts]);

  const deleteEl = useCallback((id) => {
    updatePageElements(state.currentPage, (els) => els.filter((e) => e.id !== id));
    if (state.selectedElementId === id) patch({ selectedElementId: null });
  }, [updatePageElements, state.currentPage, state.selectedElementId, patch]);

  const applyStyle = (p) => {
    if (!selectedElement) return;
    if (!isNewsGridType(selectedElement.type)) return updateEl(selectedElement.id, p);
    const cur = selectedElement[activeStyleKey] || {};
    updateEl(selectedElement.id, { [activeStyleKey]: { ...cur, ...p }, ...(state.activeField === 'Body' && 'fontSize' in p ? { fontSize: p.fontSize } : {}) });
  };

  const handleMoveMainLogo = useCallback((dx, dy) => {
    const nextX = Math.max(PAGE_MARGIN_X, (Number(state.logoX) || 190) + dx);
    const nextY = Math.max(6, (Number(state.logoY) || 12) + dy);
    patch({ logoX: nextX, logoY: nextY });
    updatePageElements(1, (els) => els.map((e) => e.isAutoMasthead ? { ...e, x: nextX, y: nextY } : e));
  }, [state.logoX, state.logoY, patch, updatePageElements]);

  const handleResizeMainLogo = useCallback((dw, dh) => {
    const nextW = Math.max(120, (Number(state.logoW) || 420) + dw);
    const nextH = Math.max(36, (Number(state.logoH) || 76) + dh);
    patch({ logoW: nextW, logoH: nextH });
    updatePageElements(1, (els) => els.map((e) => e.isAutoMasthead ? { ...e, width: nextW, height: nextH } : e));
  }, [state.logoW, state.logoH, patch, updatePageElements]);

  const handleAddMastheadSideSlot = useCallback((side, kind) => {
    const isLeft = side === 'LEFT';
    const slotW = kind === 'REPORTERS_AD' ? 165 : 150;
    const slotH = kind === 'REPORTERS_AD' ? 84 : 76;
    const x = isLeft ? PAGE_MARGIN_X : Math.max(PAGE_MARGIN_X, rawPaperWidth - PAGE_MARGIN_X - slotW);
    const y = Math.max(12, Number(state.logoY) || 12);
    const id = `masthead_slot_${side.toLowerCase()}_${kind.toLowerCase()}_${Date.now()}`;
    const slotEl = kind === 'REPORTERS_AD'
      ? { id, type: 'TEXT', text: 'విలేకరులు కావలెను\nమండల / నియోజకవర్గ రిపోర్టర్లు సంప్రదించండి', x, y, width: slotW, height: slotH, bgColor: '#b71c1c', color: '#ffffff', fontSize: 11, textAlign: 'center', isMastheadSideSlot: true, zIndex: 6 }
      : kind === 'NEWS'
        ? { id, type: 'TEXT', text: 'చిన్న వార్త\nముఖ్య సమాచారం ఇక్కడ నమోదు చేయండి', x, y, width: slotW, height: slotH, bgColor: '#fff8e1', color: '#111111', fontSize: 10.5, textAlign: 'left', isMastheadSideSlot: true, zIndex: 6 }
        : { id, type: 'IMAGE', src: '', url: '', x, y, width: slotW, height: slotH, bgColor: '#eceff1', color: '#37474f', text: 'ఇమేజ్ స్లాట్', isMastheadSideSlot: true, zIndex: 6 };

    updatePageElements(1, (els) => [...els.filter((e) => e.id !== id), slotEl]);
    patch({ currentPage: 1, selectedElementId: id });
  }, [rawPaperWidth, state.logoY, updatePageElements, patch]);

  const isSelectedNewsGrid = Boolean(selectedElement && (selectedElement.isNewsGrid || isNewsGridType(selectedElement.type)));

  const headlineFitState = useMemo(() => {
    if (!isSelectedNewsGrid || !selectedElement) return null;
    return {
      id: selectedElement.id,
      autoFitHeadline: selectedElement.autoFitHeadline !== false,
      headlineLines: selectedElement.headlineLines === 2 ? 2 : 1,
      headlinePt: selectedElement.headlineStyle?.fontSize || ''
    };
  }, [isSelectedNewsGrid, selectedElement]);

  const handleHeadlineFitAction = useCallback((action) => {
    if (!isSelectedNewsGrid || !selectedElement) return;
    const hlStyle = selectedElement.headlineStyle || {};
    const curPt = Number(hlStyle.fontSize) || 24;
    if (action === 'AUTO') {
      updateEl(selectedElement.id, { autoFitHeadline: true });
    } else if (action === 'PLUS') {
      updateEl(selectedElement.id, { autoFitHeadline: false, headlineStyle: { ...hlStyle, fontSize: Math.min(72, curPt + 2) } });
    } else if (action === 'MINUS') {
      updateEl(selectedElement.id, { autoFitHeadline: false, headlineStyle: { ...hlStyle, fontSize: Math.max(10, curPt - 2) } });
    } else if (action === 'TOGGLE_LINES') {
      updateEl(selectedElement.id, { headlineLines: selectedElement.headlineLines === 2 ? 1 : 2 });
    }
  }, [isSelectedNewsGrid, selectedElement, updateEl]);
  
  const handleSaveMaster = () => {
    const mergedPages = {};
    const keys = new Set([
      ...Object.keys(state.savedPagesMap || {}),
      ...Object.keys(state.pagesElements || {}),
      String(state.currentPage)
    ]);
    keys.forEach((k) => {
      const p = Number(k) || 1;
      mergedPages[p] = p === Number(state.currentPage)
        ? currentElements
        : (state.pagesElements[p] || state.savedPagesMap[p] || []);
    });

    const snap = buildMasterSnapshotFromState({
      ...state,
      pageCount: Math.max(totalPages, keys.size),
      logoEnabled: true,
      pagesElements: mergedPages,
      savedPagesMap: mergedPages
    });
    const next = [snap, ...state.savedMasters.filter((m) => m.id !== snap.id)];
    patch({
      savedMasters: next,
      activeMasterId: snap.id,
      pagesElements: mergedPages,
      savedPagesMap: mergedPages,
      showMasterSetupPanel: false,
      showSavedMastersPanel: true,
      topTabMode: 'saved-layouts'
    });
  };

  const handleSelectMaster = (m) => {
    if (!m) return;
    const map = { ...(m.savedPagesMap || {}), ...(m.pagesElements || {}) };
    const logoUrl = m.mainLogoUrl || map[1]?.find((e) => e.isAutoMasthead)?.src || '';
    const norm = {};
    Object.keys(map).forEach((k) => {
      const p = Number(k) || 1;
      const pageEls = Array.isArray(map[k]) ? map[k] : [];
      const hasCustomLayout = pageEls.some((e) => !e.isGuideLine && !e.isAutoMasthead && !e.isAutoTopStrip && !e.isAutoBottomBar);
      norm[p] = hasCustomLayout || p === 1
        ? rebuildPage(pageEls, p, { ...state, ...m, mainLogoUrl: logoUrl }, { mainLogoUrl: logoUrl })
        : pageEls;
    });
    if (!norm[1]) norm[1] = rebuildPage([], 1, { ...state, mainLogoUrl: logoUrl }, { mainLogoUrl: logoUrl });

    patch({
      activeMasterId: m.id,
      paperSize: m.paperSize || state.paperSize,
      pageCount: Math.max(Number(m.pageCount) || 1, Object.keys(norm).length),
      paperMeta: m.paperMeta || state.paperMeta,
      mainLogoUrl: logoUrl,
      pagesElements: norm,
      savedPagesMap: norm,
      currentPage: 1,
      selectedElementId: null,
      showMasterSetupPanel: false,
      showSavedMastersPanel: false,
      showMobileUploadModal: false,
      activeMode: 'DAILY',
      topTabMode: 'white-paper',
      mobilePanel: 'TOOLS'
    });
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify({ type: 'SATHVIKA_MASTER_PACKAGE', version: 2, ...state, pageCount: totalPages, logoEnabled: true }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'satvika-master-' + Date.now() + '.json'; a.click(); URL.revokeObjectURL(url);
  };

  const handleImportFile = (e) => {
    const file = e.target?.files?.[0]; if (e.target) e.target.value = ''; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { const parsed = parseImportedMasterPayload(ev.target?.result); if (parsed?.pagesElements) handleSelectMaster({ ...parsed, id: parsed.activeMasterId || 'imp_' + Date.now() }); };
    reader.readAsText(file);
  };

  const handleCanvasClick = (e, pNum = state.currentPage) => {
    const activePage = Number(pNum) || 1;
    const rect = e.currentTarget.getBoundingClientRect();
    const s = rect.width ? rect.width / rawPaperWidth : effectiveScale;
    const rawX = (e.clientX - rect.left) / s;
    const { boxes } = getColumnBoxes({ rawPaperWidth, guideLineCount: state.guideLineCount, marginX: PAGE_MARGIN_X });
    const box = boxes.find((b) => rawX >= b.left - 10 && rawX <= b.right + 10) || boxes[0] || { left: PAGE_MARGIN_X + 4, width: 160 };
    const { topBound, bottomLockY } = getPageVerticalBounds({ pageNum: activePage, logoEnabled: true, stripY: state.stripY, footerBarEnabled: state.footerBarEnabled, rawPaperHeight });
    if (state.pendingGridPlacement) {
      const id = 'grid_' + Date.now();
      updatePageElements(activePage, (els) => [...els, clampElementToPageBounds({ id, type: 'SINGLE_COL', x: box.left, y: topBound, width: box.width, height: Math.min(140, bottomLockY - topBound), text: '', fontSize: state.paperSize === 'A3 సైజ్' ? 9.5 : 9, fontFamily: state.selectedFont, color: '#000', textAlign: 'justify', isNewsGrid: true }, lockOpts)]);
      patch({ selectedElementId: id, pendingGridPlacement: false }); return;
    }
    if (!state.selectedShape && state.activeTool !== 'TEXT') return;
    const id = 'el_' + Date.now();
    const isGrid = isNewsGridType(state.selectedShape);
    updatePageElements(activePage, (els) => [...els, clampElementToPageBounds({ id, type: state.selectedShape || 'TEXT', x: box.left, y: topBound, width: isGrid ? box.width : 180, height: isGrid ? 140 : 48, text: isGrid ? '' : 'కొత్త అంశం', fontSize: state.fontSize || 12, fontFamily: state.selectedFont, color: '#000', textAlign: isGrid ? 'justify' : 'left', isNewsGrid: isGrid }, lockOpts)]);
    patch({ selectedElementId: id, selectedShape: null, activeTool: 'POINTER' });
  };

  const renderStylePanel = () => (
    <RightStylePanel
      selectedFont={state.selectedFont} fontSize={activeFontSize} bgColor={isWhitePaperMode ? '#ffffff' : state.bgColor} textColor={state.textColor}
      activeField={state.activeField} selectedElement={selectedElement} lockSettings={state.lockSettings}
      paperMeta={state.paperMeta} logoEnabled mainLogoUrl={state.mainLogoUrl} guideLineCount={state.guideLineCount} showGuideLines={state.showGuideLines}
      onBgColorChange={(c) => { patch({ bgColor: c }); applyStyle({ bgColor: c }); }}
      onTextColorChange={(c) => { patch({ textColor: c }); applyStyle({ color: c }); }}
      onFontChange={(f) => { patch({ selectedFont: f }); applyStyle({ fontFamily: f }); }}
      onFontSizeChange={(n) => { const v = Math.max(6, Math.min(200, Number(n) || 9)); patch({ fontSize: v }); applyStyle({ fontSize: v, manualFontSize: true }); }}
      onUpdateSelectedElement={(p) => selectedElement && updateEl(selectedElement.id, p)}
      onDeleteSelectedElement={() => selectedElement && deleteEl(selectedElement.id)}
      onClearCanvas={() => { updatePageElements(state.currentPage, () => []); patch({ selectedElementId: null }); }}
    />
  );

  const topPanelActiveMode = state.showMasterSetupPanel
    ? 'new-master'
    : state.showSavedMastersPanel
      ? 'saved-layouts'
      : state.showMobileUploadModal
        ? 'mobile-upload'
        : state.topTabMode;

  const topPanelMobileSection = state.mobilePanel === 'TOOLS'
    ? 'tools-grids'
    : state.mobilePanel === 'RIGHT'
      ? 'right-panel'
      : 'white-paper';
  
  return (
    <PanelErrorBoundary label="మెయిన్ యాప్">
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', background: '#1e1e1e' }}>
        <input ref={importRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={handleImportFile} />
        {!isSetupFocusView && (
          <TopPanel
            activeMode={topPanelActiveMode}
            activeMobileSection={topPanelMobileSection}
            savedLayoutsCount={state.savedMasters.length}
            isMobileView={isMobileView}
            onExportJSON={handleExportJSON}
            onImportJSON={() => importRef.current?.click()}
            renderMobileRightPanelContent={renderStylePanel}
            onSelectMode={(m) => {
              if (m === 'saved-layouts') {
                patch({
                  topTabMode: 'saved-layouts',
                  showSavedMastersPanel: true,
                  showMasterSetupPanel: false,
                  showMobileUploadModal: false
                });
                return;
              }
              if (m === 'mobile-upload') {
                patch({
                  topTabMode: 'mobile-upload',
                  showMobileUploadModal: true,
                  showSavedMastersPanel: false,
                  showMasterSetupPanel: false
                });
                return;
              }
              patch({
                topTabMode: 'new-master',
                activeMode: 'MASTER',
                showMasterSetupPanel: true,
                showSavedMastersPanel: false,
                showMobileUploadModal: false,
                mobilePanel: 'CANVAS'
              });
            }}
            onSelectMobileSection={(section) => {
              if (section === 'tools-grids') {
                patch({
                  showMasterSetupPanel: false,
                  showSavedMastersPanel: false,
                  showMobileUploadModal: false,
                  mobilePanel: 'TOOLS'
                });
              } else if (section === 'right-panel') {
                patch({
                  showMasterSetupPanel: false,
                  showMobileUploadModal: false,
                  mobilePanel: 'RIGHT'
                });
              } else {
                patch({
                  topTabMode: 'white-paper',
                  showMasterSetupPanel: false,
                  showSavedMastersPanel: false,
                  showMobileUploadModal: false,
                  mobilePanel: 'CANVAS'
                });
              }
            }}
          />
        )}
        <div style={{ background: '#1c1c1c', color: '#ddd', padding: '6px 10px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', fontSize: '11px' }}>
          <span>పేపర్: <strong>{state.paperSize}</strong> | పేజీ <strong>{state.currentPage}</strong>/{totalPages}</span>
          <button type="button" onClick={resetStudioEngine} style={{ background: '#6d1b1b', color: '#fff', border: '1px solid #ef9a9a', borderRadius: '3px', padding: '2px 7px' }}>రీసెట్</button>
          <button type="button" onClick={() => patch((p) => ({ showMasterSetupPanel: !p.showMasterSetupPanel, showSavedMastersPanel: false }))}>📐 పేజీ సెటప్</button>
          <button type="button" onClick={() => patch((p) => ({ zoomBoost: Math.max(-0.5, +(p.zoomBoost - 0.15).toFixed(2)) }))}>-</button>
          <span>{Math.round(effectiveScale * 100)}%</span>
          <button type="button" onClick={() => patch((p) => ({ zoomBoost: Math.min(2, +(p.zoomBoost + 0.15).toFixed(2)) }))}>+</button>
          {[...Array(totalPages)].map((_, i) => (
            <button key={i + 1} type="button" onClick={() => patch({ currentPage: i + 1, selectedElementId: null })} style={{ background: state.currentPage === i + 1 ? '#1976d2' : '#2c2c2c', color: '#fff' }}>పేజీ {i + 1}</button>
          ))}
          <button type="button" onClick={() => { const n = totalPages + 1; patch((p) => ({ pageCount: n, currentPage: n, pagesElements: { ...p.pagesElements, [n]: rebuildPage([], n, p) } })); }}>+ యాడ్ పేజీ</button>
        </div>
        {state.showSavedMastersPanel && (
          <div style={{ background: '#263238', color: '#fff', padding: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            {state.savedMasters.length === 0 ? (
              <span style={{ fontSize: '12px', color: '#cfd8dc' }}>సేవ్ చేసిన మాస్టర్ లేఅవుట్‌లు లేవు.</span>
            ) : (
              state.savedMasters.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMaster(m)}
                  style={{ padding: '6px 10px', borderRadius: '4px', background: '#0288d1', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                >
                  {m.name}
                </button>
              ))
            )}
          </div>
        )}
        {state.showMobileUploadModal && <MobileToolbar onUploadClick={() => patch({ showMobileUploadModal: false })} />}
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {state.showMasterSetupPanel && state.activeMode !== 'DAILY' && (
            <div style={{ width: isMobileView ? '156px' : '270px', overflowY: 'auto' }}>
              <MasterPageSetupPanel
                paperSize={state.paperSize} onPageSizeChange={(s) => patch({ paperSize: s === 'BROADSHEET' ? 'బ్రాడ్ షీట్' : s })}
                pageCount={state.pageCount} onPageCountChange={(c) => patch({ pageCount: c })} currentPage={state.currentPage} totalPages={totalPages}
                onSelectPage={(p) => patch({ currentPage: p, selectedElementId: null })} savedPagesMap={state.savedPagesMap}
                mainLogoUrl={state.mainLogoUrl}
                onUploadMainLogo={(u) => { patch({ mainLogoUrl: u || '' }); updatePageElements(1, (els) => rebuildPage(els, 1, { ...state, mainLogoUrl: u || '' }, { mainLogoUrl: u || '' })); }}
                onClearMainLogo={() => { patch({ mainLogoUrl: '' }); updatePageElements(1, (els) => rebuildPage(els, 1, { ...state, mainLogoUrl: '' }, { mainLogoUrl: '' })); }}
                onMoveMainLogo={handleMoveMainLogo}
                onResizeMainLogo={handleResizeMainLogo}
                onAddMastheadSideSlot={handleAddMastheadSideSlot}
                paperMeta={state.paperMeta} onUpdatePaperMeta={(m) => patch((p) => ({ paperMeta: { ...p.paperMeta, ...m } }))}
                headerBarEnabled={state.headerBarEnabled} onToggleHeaderBarEnabled={() => patch((p) => ({ headerBarEnabled: !p.headerBarEnabled }))}
                footerBarEnabled={state.footerBarEnabled} onToggleFooterBarEnabled={() => patch((p) => ({ footerBarEnabled: !p.footerBarEnabled }))}
                onAddVerticalDividers={(n) => { const c = Math.max(1, Math.min(8, Number(n) || 5)); patch({ guideLineCount: c, showGuideLines: true }); updatePageElements(state.currentPage, (els) => [...els.filter((e) => !e.isGuideLine), ...buildVerticalDividerElements(c, rawPaperWidth, rawPaperHeight, state.stripY + 26)]); }}
                guideLineCount={state.guideLineCount} onGuideLineCountChange={(c) => patch({ guideLineCount: c })} showGuideLines={state.showGuideLines}
                onToggleGuideLines={() => patch((p) => ({ showGuideLines: !p.showGuideLines }))} pendingGridPlacement={state.pendingGridPlacement}
                onArmNewsGridPlacement={() => patch({ selectedShape: null, activeTool: 'POINTER', pendingGridPlacement: true })}
                hasSelectedElement={Boolean(selectedElement)}
                onMoveSelectedElement={(dx, dy) => selectedElement && updateEl(selectedElement.id, { x: (Number(selectedElement.x) || 0) + dx, y: (Number(selectedElement.y) || 0) + dy })}
                onResizeSelectedElement={(dw, dh) => selectedElement && updateEl(selectedElement.id, { width: Math.max(40, (Number(selectedElement.width) || 120) + dw), height: Math.max(24, (Number(selectedElement.height) || 60) + dh) })}
                onSaveCurrentPageAndNext={() => patch((p) => ({ savedPagesMap: { ...p.savedPagesMap, [p.currentPage]: currentElements }, currentPage: p.currentPage < totalPages ? p.currentPage + 1 : 1 }))}
                onSaveFinalMasterDesign={handleSaveMaster} selectedShape={state.selectedShape} onSelectShape={(s) => patch({ selectedShape: s, activeTool: s ? 'SHAPE' : 'POINTER' })}
                onClose={() => patch({ showMasterSetupPanel: false, pendingGridPlacement: false })} compact={isMobileView}
              />
            </div>
          )}
          {!state.showMasterSetupPanel && (!isMobileView || state.mobilePanel === 'TOOLS') && (
            <LeftToolPanel
              isMobileView={isMobileView} activeTool={state.activeTool} selectedShape={state.selectedShape} selectedElement={selectedElement}
              activeField={state.activeField} onSelectField={(f) => patch({ activeField: f })} totalPages={totalPages} savedLayoutsCount={state.savedMasters.length}
              lockSettings={state.lockSettings} onToggleLockSetting={(k) => patch((p) => ({ lockSettings: { ...p.lockSettings, [k]: !p.lockSettings[k] } }))}
              onAddPage={() => { const n = totalPages + 1; patch((p) => ({ pageCount: n, currentPage: n })); }}
              onOpenSavedMasters={() => patch({ showMasterSetupPanel: false, showSavedMastersPanel: true, topTabMode: 'saved-layouts' })}
              onOpenPdfModal={() => patch({ showPdfModal: true })}
              onSelectTool={(t) => patch({ activeTool: t })} onSelectShape={(s) => patch({ selectedShape: s })} onClearSelection={() => patch({ selectedElementId: null })}
              onUpdateSelectedElement={(p) => selectedElement && updateEl(selectedElement.id, p)}
              headlineFitState={headlineFitState} onHeadlineFitAction={handleHeadlineFitAction}
            />
          )}
          
          <div ref={pageRef} style={{ flex: 1, overflow: 'auto', background: '#3a3a3a', padding: '6px' }}>
            <PageCanvas
              pageNumber={state.currentPage} bgColor={state.bgColor} selectedFont={state.selectedFont} dimensions={dims} scale={effectiveScale}
              onCanvasClick={(e) => handleCanvasClick(e, state.currentPage)} canvasElements={currentElements}
              onUpdateElement={(id, p) => updatePageElements(state.currentPage, (els) => {
                const next = els.map((e) => e.id === id ? preserveNewsFields(e, clampElementToPageBounds({ ...e, ...p }, lockOpts)) : e);
                return p && ('y' in p || 'height' in p) ? lockElementsWithinPageBottom(next, lockOpts) : next;
              })}
              onDeleteElement={deleteEl} selectedElementId={state.selectedElementId} onSelectElement={(id) => patch({ selectedElementId: id })}
              fontSize={activeFontSize} isMasterDesignMode={state.activeMode === 'MASTER'} isWhitePaperMode={isWhitePaperMode} activeTool={state.activeTool}
              selectedShape={state.selectedShape} onClearShape={() => patch({ selectedShape: null })} isMobileView={isMobileView}
            />
          </div>
          {!isMobileView && renderStylePanel()}
          {isMobileView && state.mobilePanel === 'RIGHT' && renderStylePanel()}
        </div>
        {!isSetupFocusView && (
          <BottomStyleBar
            fontSize={activeFontSize} setFontSize={(v) => { patch({ fontSize: v }); applyStyle({ fontSize: v, manualFontSize: true }); }}
            activeTool={state.activeTool} selectedElementId={state.selectedElementId}
            onBoldStyle={(v) => applyStyle({ boldStyle: v, bold: v !== 'NORMAL' })}
            onUnderline={() => applyStyle({ underline: !selectedElement?.[activeStyleKey]?.underline })}
            onAlign={(a) => applyStyle({ textAlign: a === 'justifyCenter' ? 'center' : a === 'justifyRight' ? 'right' : 'left' })}
          />
        )}
        {state.showPdfModal && <ExportPdfModal pageRef={pageRef} onClose={() => patch({ showPdfModal: false })} />}
      </div>
    </PanelErrorBoundary>
  );
}

export { HAIRLINE_WHITE_SHADOW };
