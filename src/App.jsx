import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  calculateSingleLineFontSize,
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
  STORAGE_KEY_MASTERS,
  STORAGE_KEY_ACTIVE_MASTER
} from './utils/layoutStorageHelper';
import { preserveNewsFields } from './utils/leftToolPanelHelper';

const DEFAULT_LOCK_SETTINGS = {
  font: false,
  color: false,
  bgColor: false,
  dimensions: false
};

class PanelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'Panel render error' };
  }
  componentDidCatch(error) {
    if (typeof console !== 'undefined' && console.error) {
      console.error('PanelErrorBoundary:', this.props.label, error);
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '10px', background: '#3b1d1d', color: '#ffccbc', border: '1px solid #ff8a65', borderRadius: '4px', fontSize: '11px' }}>
          <strong>{this.props.label || 'ప్యానెల్'} లోపం:</strong> {this.state.errorMsg}
          <button type="button" onClick={() => this.setState({ hasError: false, errorMsg: '' })} style={{ marginLeft: '8px', padding: '2px 6px', cursor: 'pointer' }}>
            రీలోడ్
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function PanelGuard({ label, children }) {
  return <PanelErrorBoundary label={label}>{children}</PanelErrorBoundary>;
}
function NewspaperStudioApp() {
  const initialState = useMemo(() => loadInitialStudioState(), []);
  const pageRef = useRef(null);
  const importFileInputRef = useRef(null);
  const isInitialMountRef = useRef(true);
  const lastAppliedMasterIdRef = useRef(null);
  const restoringMasterRef = useRef(false);

  const [activeMode, setActiveMode] = useState(initialState.activeMode || 'MASTER');
  const [topTabMode, setTopTabMode] = useState(initialState.topTabMode || 'white-paper');
  const [paperSize, setPaperSize] = useState(initialState.paperSize || 'బ్రాడ్ షీట్');
  const [pageCount, setPageCount] = useState(initialState.pageCount || 4);
  const [currentPage, setCurrentPage] = useState(initialState.currentPage || 1);
  const [selectedFont, setSelectedFont] = useState(initialState.selectedFont || 'Gidugu');
  const [fontSize, setFontSize] = useState(initialState.fontSize || 9.5);
  const [bgColor, setBgColor] = useState(initialState.bgColor || '#ffffff');
  const [textColor, setTextColor] = useState(initialState.textColor || '#000000');
  const [activeTool, setActiveTool] = useState('POINTER');
  const [selectedShape, setSelectedShape] = useState(null);
  const [activeField, setActiveField] = useState('H');
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showMasterSetupPanel, setShowMasterSetupPanel] = useState(initialState.showMasterSetupPanel ?? true);
  const [showSavedMastersPanel, setShowSavedMastersPanel] = useState(false);
  const [showMobileUploadModal, setShowMobileUploadModal] = useState(false);
  const [mobilePanel, setMobilePanel] = useState('CANVAS');
  const [scrollFocusMode, setScrollFocusMode] = useState(false);
  const [zoomBoost, setZoomBoost] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1024));

  const logoEnabled = true;
  const [mainLogoUrl, setMainLogoUrl] = useState('');
  const [logoX, setLogoX] = useState(initialState.logoX ?? 190);
  const [logoY, setLogoY] = useState(initialState.logoY ?? 12);
  const [logoW, setLogoW] = useState(initialState.logoW ?? 420);
  const [logoH, setLogoH] = useState(initialState.logoH ?? 76);
  const [stripY, setStripY] = useState(initialState.stripY ?? 110);
  const [headerBarEnabled, setHeaderBarEnabled] = useState(initialState.headerBarEnabled ?? true);
  const [footerBarEnabled, setFooterBarEnabled] = useState(initialState.footerBarEnabled ?? true);
  const [guideLineCount, setGuideLineCount] = useState(initialState.guideLineCount ?? 5);
  const [showGuideLines, setShowGuideLines] = useState(initialState.showGuideLines ?? true);
  const [pendingGridPlacement, setPendingGridPlacement] = useState(false);
  const [paperMeta, setPaperMeta] = useState(initialState.paperMeta || DEFAULT_PAPER_META);
  const [lockSettings, setLockSettings] = useState(initialState.lockSettings || DEFAULT_LOCK_SETTINGS);
  const [savedPagesMap, setSavedPagesMap] = useState({});
  const [savedMasters, setSavedMasters] = useState(initialState.savedMasters || []);
  const [activeMasterId, setActiveMasterId] = useState(null);
  const [clippingDraft, setClippingDraft] = useState(null);
  const [pagesElements, setPagesElements] = useState(() => createDefaultPagesElements(initialState.pageCount || 4));

  const isMobileView = viewportWidth < 768;
  const isSetupFocusView = isMobileView && showMasterSetupPanel && activeMode === 'MASTER';
  const dimensions = PAPER_DIMENSIONS[paperSize] || PAPER_DIMENSIONS['బ్రాడ్ షీట్'];
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;
  const paperDisplayName = paperSize === 'బ్రాడ్ షీట్' ? 'బ్రాడ్ షీట్' : paperSize;
  const totalPages = Math.max(pageCount, Object.keys(pagesElements).length || 1, currentPage);

  useEffect(() => {
    const onResize = () => setViewportWidth(typeof window !== 'undefined' ? window.innerWidth : 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isInitialMountRef.current) { isInitialMountRef.current = false; return; }
    persistStudioState({
      activeMode, topTabMode, paperSize, pageCount, currentPage, selectedFont, fontSize, bgColor, textColor,
      showMasterSetupPanel, logoEnabled, mainLogoUrl, logoX, logoY, logoW, logoH, stripY, headerBarEnabled,
      footerBarEnabled, guideLineCount, showGuideLines, paperMeta, lockSettings, savedPagesMap, savedMasters,
      activeMasterId, pagesElements
    });
  }, [
    activeMode, topTabMode, paperSize, pageCount, currentPage, selectedFont, fontSize, bgColor, textColor,
    showMasterSetupPanel, logoEnabled, mainLogoUrl, logoX, logoY, logoW, logoH, stripY, headerBarEnabled,
    footerBarEnabled, guideLineCount, showGuideLines, paperMeta, lockSettings, savedPagesMap, savedMasters,
    activeMasterId, pagesElements
  ]);
  
  const lockOpts = useMemo(() => ({
    pageNum: currentPage, logoEnabled, stripY, footerBarEnabled, rawPaperWidth, rawPaperHeight, marginX: PAGE_MARGIN_X
  }), [currentPage, logoEnabled, stripY, footerBarEnabled, rawPaperWidth, rawPaperHeight]);

  const currentCanvasElements = useMemo(() => {
    const raw = pagesElements[currentPage] || [];
    return raw.map((el) => {
      if (el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead) return el;
      return preserveNewsFields(el, clampElementToPageBounds(el, lockOpts));
    });
  }, [pagesElements, currentPage, lockOpts]);

  const selectedElementObj = useMemo(
    () => currentCanvasElements.find((el) => el.id === selectedElementId) || null,
    [currentCanvasElements, selectedElementId]
  );

  const activeStyleKey = activeField === 'H' ? 'headlineStyle' : activeField === 'Sub' ? 'subStyle' : activeField === 'Date' ? 'dateStyle' : 'bodyStyle';
  const activeDisplayFontSize = selectedElementObj?.[activeStyleKey]?.fontSize || selectedElementObj?.fontSize || fontSize || 9.5;

  const headlineFitState = useMemo(() => {
    if (!selectedElementObj || !isNewsGridType(selectedElementObj.type)) return null;
    const hlStyle = selectedElementObj.headlineStyle || {};
    return {
      id: selectedElementObj.id,
      autoFitHeadline: selectedElementObj.autoFitHeadline !== false,
      headlineLines: selectedElementObj.headlineLines === 2 ? 2 : 1,
      headlinePt: hlStyle.fontSize || ''
    };
  }, [selectedElementObj]);

  const effectiveScale = useMemo(() => {
    const availW = isMobileView ? Math.max(210, viewportWidth - (showMasterSetupPanel ? 175 : (mobilePanel === 'STYLE' ? 190 : 178))) : Math.max(360, viewportWidth - 520);
    const baseScale = Math.min(1.0, Math.max(0.22, availW / rawPaperWidth));
    return Math.max(0.18, Math.min(2.2, +(baseScale + zoomBoost).toFixed(2)));
  }, [isMobileView, viewportWidth, showMasterSetupPanel, mobilePanel, rawPaperWidth, zoomBoost]);

  const rightPanelProps = {
    selectedFont, fontSize, bgColor, textColor, activeField, selectedElement: selectedElementObj,
    lockSettings, paperMeta, logoEnabled, mainLogoUrl, guideLineCount, showGuideLines
  };

  const updateElementsOnPage = (pageNum, updater) => {
    const key = Number(pageNum) || 1;
    setPagesElements((prev) => {
      const existing = Array.isArray(prev[key]) ? prev[key] : [];
      const next = typeof updater === 'function' ? updater(existing) : updater;
      return { ...prev, [key]: Array.isArray(next) ? next : existing };
    });
  };

  const updateElementsOnCurrentPage = (updater) => updateElementsOnPage(currentPage, updater);

  const handleUpdateSingleElement = (elId, patch) => {
    if (!elId || !patch) return;
    updateElementsOnCurrentPage((els) =>
      els.map((el) => {
        if (el.id !== elId) return el;
        const merged = { ...el, ...patch };
        if (Array.isArray(patch.photos)) {
          merged.photos = patch.photos;
          merged.activePhotoId = patch.activePhotoId ?? el.activePhotoId;
          merged.activePhotoModel = patch.activePhotoModel ?? el.activePhotoModel;
        }
        return preserveNewsFields(el, clampElementToPageBounds(merged, lockOpts));
      })
    );
  };

  const rebuildPageBarsAndMasthead = (pageEls, pNum, opts = {}) => {
    const useLogoUrl = opts.mainLogoUrl ?? mainLogoUrl;
    const useHeader = opts.headerBarEnabled ?? headerBarEnabled;
    const useFooter = opts.footerBarEnabled ?? footerBarEnabled;
    const useStripY = opts.stripY ?? stripY;

    const existingMasthead = pageEls.find((el) => el.isAutoMasthead);
    const filtered = pageEls.filter((el) => !el.isAutoMasthead && !el.isAutoTopStrip && !el.isAutoBottomBar);
    const next = [...filtered];

    if (Number(pNum) === 1) {
      const mastheadEls = buildAutoMastheadElements({
        logoUrl: useLogoUrl || '',
        logoX: existingMasthead?.x ?? logoX,
        logoY: existingMasthead?.y ?? logoY,
        logoW: existingMasthead?.width ?? logoW,
        logoH: existingMasthead?.height ?? logoH,
        paperMeta: opts.paperMeta || paperMeta
      });
      next.unshift(...mastheadEls);
    }
    if (useHeader) {
      next.push(buildAutoTopStripElement({ pageNum: pNum, stripY: useStripY, rawPaperWidth, paperMeta: opts.paperMeta || paperMeta }));
    }
    if (useFooter) {
      next.push(buildAutoBottomBarElement({ pageNum: pNum, rawPaperWidth, rawPaperHeight, paperMeta: opts.paperMeta || paperMeta }));
    }
    return next;
  };
  
  const startFreshMasterDesign = (nextSize = paperSize) => {
    const count = Math.max(1, Number(pageCount) || 4);
    const freshPages = createDefaultPagesElements(count);
    freshPages[1] = rebuildPageBarsAndMasthead([], 1, { mainLogoUrl: '' });
    setActiveMasterId(null);
    setMainLogoUrl('');
    setBgColor('#ffffff');
    setSelectedElementId(null);
    setPendingGridPlacement(false);
    setSavedPagesMap({});
    setPagesElements(freshPages);
    setCurrentPage(1);
    setPaperSize(nextSize);
  };

  const handlePaperSizeChange = (nextSize) => {
    const mappedSize = nextSize === 'BROADSHEET' ? 'బ్రాడ్ షీట్' : nextSize;
    setPaperSize(mappedSize);
    if (activeMode === 'MASTER') {
      const freshPages = createDefaultPagesElements(pageCount);
      freshPages[1] = rebuildPageBarsAndMasthead([], 1, { mainLogoUrl });
      setSavedPagesMap({});
      setPagesElements(freshPages);
      setCurrentPage(1);
      setSelectedElementId(null);
    }
  };

  const handleSelectSinglePage = (pNum) => {
    const target = Math.max(1, Number(pNum) || 1);
    setCurrentPage(target);
    setSelectedElementId(null);
    setPagesElements((prev) => {
      if (prev[target]) return prev;
      const base = rebuildPageBarsAndMasthead([], target);
      return { ...prev, [target]: base };
    });
  };

  const handleAddExtraPage = () => {
    const nextNum = totalPages + 1;
    setPageCount(nextNum);
    setCurrentPage(nextNum);
    setPagesElements((prev) => ({ ...prev, [nextNum]: rebuildPageBarsAndMasthead([], nextNum) }));
  };

  const handleUploadMainLogo = (url) => {
    setMainLogoUrl(url || '');
    updateElementsOnPage(1, (els) => rebuildPageBarsAndMasthead(els, 1, { mainLogoUrl: url || '' }));
  };

  const moveMainLogoBy = (dx, dy) => {
    const nextX = Math.max(20, Math.min(rawPaperWidth - logoW - 20, logoX + dx));
    const nextY = Math.max(6, Math.min(260, logoY + dy));
    setLogoX(nextX); setLogoY(nextY);
    updateElementsOnPage(1, (els) => els.map((el) => (el.isAutoMasthead ? { ...el, x: nextX, y: nextY } : el)));
  };

  const resizeMainLogoBy = (dw, dh) => {
    const nextW = Math.max(120, Math.min(rawPaperWidth - 40, logoW + dw));
    const nextH = Math.max(40, Math.min(180, logoH + dh));
    setLogoW(nextW); setLogoH(nextH);
    updateElementsOnPage(1, (els) => els.map((el) => (el.isAutoMasthead ? { ...el, width: nextW, height: nextH } : el)));
  };

  const handleAddMastheadSideSlot = (side, slotType) => {
    const isRight = side === 'RIGHT';
    const slotW = 136;
    const slotH = Math.max(64, Math.min(logoH, 92));
    const slotX = isRight ? Math.max(24, rawPaperWidth - slotW - 24) : 24;
    const slotEl = {
      id: 'masthead_slot_' + side.toLowerCase() + '_' + Date.now(),
      type: slotType === 'NEWS' ? 'SINGLE_COL' : 'IMAGE',
      isMastheadSideSlot: true,
      x: slotX,
      y: logoY,
      width: slotW,
      height: slotH,
      text: slotType === 'REPORTERS_AD' ? 'విలేకరులు కావలెను' : slotType === 'NEWS' ? 'చిన్న వార్త' : '',
      bgColor: slotType === 'REPORTERS_AD' ? '#b71c1c' : '#ffffff',
      color: slotType === 'REPORTERS_AD' ? '#ffffff' : '#000000',
      border: '1px solid #90a4ae'
    };
    updateElementsOnPage(1, (els) => [...els.filter((e) => !(e.isMastheadSideSlot && Math.abs(e.x - slotX) < 12)), slotEl]);
  };

  const handleToggleGuideLines = () => {
    const nextShow = !showGuideLines;
    setShowGuideLines(nextShow);
    updateElementsOnCurrentPage((els) => {
      const withoutGuides = els.filter((e) => !e.isGuideLine);
      if (!nextShow) return withoutGuides;
      return [...withoutGuides, ...buildVerticalDividerElements(guideLineCount, rawPaperWidth, rawPaperHeight, stripY + 26)];
    });
  };

  const handleAddVerticalDividers = (count, targetPage = currentPage) => {
    const n = Math.max(1, Math.min(8, Number(count) || guideLineCount));
    setGuideLineCount(n); setShowGuideLines(true);
    updateElementsOnPage(targetPage, (els) => [
      ...els.filter((e) => !e.isGuideLine),
      ...buildVerticalDividerElements(n, rawPaperWidth, rawPaperHeight, stripY + 26)
    ]);
  };

  const handleArmNewsGridPlacement = () => {
    setSelectedShape(null); setActiveTool('POINTER'); setPendingGridPlacement(true);
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const handleMoveSelectedElement = (dx, dy) => {
    if (!selectedElementObj) return;
    handleUpdateSingleElement(selectedElementObj.id, {
      x: (selectedElementObj.x || 24) + dx,
      y: (selectedElementObj.y || 120) + dy
    });
  };

  const handleResizeSelectedElement = (dw, dh) => {
    if (!selectedElementObj) return;
    handleUpdateSingleElement(selectedElementObj.id, {
      width: Math.max(70, (selectedElementObj.width || 180) + dw),
      height: Math.max(36, (selectedElementObj.height || 120) + dh)
    });
  };

  const handleSaveCurrentPageAndNext = () => {
    const snap = currentCanvasElements.map((el) => ({ ...el }));
    const nextMap = { ...savedPagesMap, [currentPage]: snap };
    setSavedPagesMap(nextMap);
    const nextPage = currentPage < totalPages ? currentPage + 1 : 1;
    setCurrentPage(nextPage);
    setSelectedElementId(null);
  };

  const handleSaveFinalMasterDesign = () => {
    const mergedPages = { ...pagesElements, [currentPage]: currentCanvasElements };
    const p1Els = mergedPages[1] || [];
    const p1Logo = p1Els.find((e) => e.isAutoMasthead);
    const resolvedLogoUrl = p1Logo?.src || p1Logo?.url || mainLogoUrl || '';

    const snapshot = buildMasterSnapshotFromState({
      activeMasterId, savedMasters, paperSize, pageCount: totalPages,
      logoEnabled: true, mainLogoUrl: resolvedLogoUrl, logoX, logoY, logoW, logoH,
      stripY, headerBarEnabled, footerBarEnabled, guideLineCount, showGuideLines,
      paperMeta, pagesElements: mergedPages, savedPagesMap
    });
    const nextMasters = [snapshot, ...savedMasters.filter((m) => m.id !== snapshot.id)];
    setSavedMasters(nextMasters);
    setActiveMasterId(snapshot.id);
    setSavedPagesMap(snapshot.savedPagesMap || mergedPages);
    setShowMasterSetupPanel(false);
    setShowSavedMastersPanel(true);
    if (typeof window !== 'undefined') window.alert('మాస్టర్ లేఅవుట్ సేవ్ అయింది: ' + snapshot.name);
  };

  const handleSelectSavedMaster = (masterObj) => {
    if (!masterObj) return;
    restoringMasterRef.current = true;
    lastAppliedMasterIdRef.current = masterObj.id;
    setActiveMasterId(masterObj.id);
    if (masterObj.paperSize) setPaperSize(masterObj.paperSize);
    if (masterObj.pageCount) setPageCount(masterObj.pageCount);
    if (masterObj.paperMeta) setPaperMeta(masterObj.paperMeta);
    if (typeof masterObj.stripY === 'number') setStripY(masterObj.stripY);
    if (typeof masterObj.headerBarEnabled === 'boolean') setHeaderBarEnabled(masterObj.headerBarEnabled);
    if (typeof masterObj.footerBarEnabled === 'boolean') setFooterBarEnabled(masterObj.footerBarEnabled);
    if (typeof masterObj.guideLineCount === 'number') setGuideLineCount(masterObj.guideLineCount);
    if (typeof masterObj.showGuideLines === 'boolean') setShowGuideLines(masterObj.showGuideLines);

    const restoredMap = { ...(masterObj.savedPagesMap || {}), ...(masterObj.pagesElements || {}) };
    const p1Raw = Array.isArray(restoredMap[1]) ? restoredMap[1] : [];
    const p1Masthead = p1Raw.find((e) => e.isAutoMasthead);
    const restoredLogoUrl = masterObj.mainLogoUrl || p1Masthead?.src || p1Masthead?.url || '';

    setMainLogoUrl(restoredLogoUrl);
    if (p1Masthead) {
      setLogoX(p1Masthead.x ?? logoX);
      setLogoY(p1Masthead.y ?? logoY);
      setLogoW(p1Masthead.width ?? logoW);
      setLogoH(p1Masthead.height ?? logoH);
    }

    const normalizedPages = {};
    Object.keys(restoredMap).forEach((k) => {
      const pNum = Number(k) || 1;
      const els = Array.isArray(restoredMap[k]) ? restoredMap[k] : [];
      const cleanEls = pNum === 1 ? els : els.filter((e) => !e.isAutoMasthead);
      normalizedPages[pNum] = rebuildPageBarsAndMasthead(cleanEls, pNum, {
        mainLogoUrl: restoredLogoUrl,
        paperMeta: masterObj.paperMeta || paperMeta
      });
    });
    if (!normalizedPages[1]) {
      normalizedPages[1] = rebuildPageBarsAndMasthead([], 1, { mainLogoUrl: restoredLogoUrl });
    }

    setPagesElements(normalizedPages);
    setSavedPagesMap(normalizedPages);
    setCurrentPage(1);
    setSelectedElementId(null);
    setShowMasterSetupPanel(false);
    setShowSavedMastersPanel(false);
    setActiveMode('DAILY');
    if (isMobileView) setMobilePanel('CANVAS');
    setTimeout(() => { restoringMasterRef.current = false; }, 120);
  };

  const handleDeleteSavedMaster = (masterId) => {
    const next = savedMasters.filter((m) => m.id !== masterId);
    setSavedMasters(next);
    if (activeMasterId === masterId) setActiveMasterId(null);
    try { localStorage.setItem(STORAGE_KEY_MASTERS, JSON.stringify(next)); } catch (_) {}
  };
  
  const handleExportJSON = () => {
    const payload = {
      type: 'SATHVIKA_MASTER_PACKAGE', version: 2, exportedAt: new Date().toISOString(),
      activeMasterId, paperSize, pageCount: totalPages, logoEnabled, mainLogoUrl,
      logoX, logoY, logoW, logoH, stripY, headerBarEnabled, footerBarEnabled,
      guideLineCount, showGuideLines, paperMeta, pagesElements, savedPagesMap, savedMasters
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'satvika-master-' + Date.now() + '.json'; a.click();
    URL.revokeObjectURL(url);
  };

  const handleTriggerImportJSON = () => importFileInputRef.current?.click();

  const handleImportJSONFileChange = (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const parsed = parseImportedMasterPayload(ev.target?.result);
      if (!parsed) return;
      if (parsed.savedMasters?.length) setSavedMasters(parsed.savedMasters);
      if (parsed.pagesElements) handleSelectSavedMaster({ ...parsed, id: parsed.activeMasterId || 'imported_' + Date.now() });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleToggleLockSetting = (key) => setLockSettings((prev) => ({ ...prev, [key]: !prev[key] }));

  const applyStyleToActiveField = (patch) => {
    if (!selectedElementId || !selectedElementObj) return;
    if (!isNewsGridType(selectedElementObj.type)) {
      handleUpdateSingleElement(selectedElementId, patch);
      return;
    }
    const curStyle = selectedElementObj[activeStyleKey] || {};
    const nextPatch = { [activeStyleKey]: { ...curStyle, ...patch } };
    if (activeField === 'Body' && 'fontSize' in patch) nextPatch.fontSize = patch.fontSize;
    if ('color' in patch) nextPatch.color = patch.color;
    if ('bgColor' in patch) nextPatch.bgColor = patch.bgColor;
    handleUpdateSingleElement(selectedElementId, nextPatch);
  };

  const handleSelectElement = (elId) => {
    setSelectedElementId(elId);
    const el = currentCanvasElements.find((item) => item.id === elId);
    if (el && isNewsGridType(el.type)) {
      if (typeof el.headline === 'string') setActiveField('H');
    }
  };

  const handleTopPanelModeSelect = (mode) => {
    setTopTabMode(mode);
    if (mode === 'master-design') {
      setActiveMode('MASTER');
      setShowMasterSetupPanel(true);
      setShowSavedMastersPanel(false);
      startFreshMasterDesign(paperSize);
      if (isMobileView) setMobilePanel('SETUP');
    } else if (mode === 'saved-masters') {
      setShowMasterSetupPanel(false);
      setShowSavedMastersPanel(true);
    } else if (mode === 'mobile-upload') {
      setShowMobileUploadModal(true);
    } else if (mode === 'white-paper') {
      setShowSavedMastersPanel(false);
      setShowMasterSetupPanel(false);
      if (isMobileView) setMobilePanel('CANVAS');
    } else if (mode === 'tools-grids') {
      setShowSavedMastersPanel(false);
      setShowMasterSetupPanel(false);
      if (isMobileView) setMobilePanel('TOOLS');
    } else if (mode === 'right-panel') {
      setShowSavedMastersPanel(false);
      setShowMasterSetupPanel(false);
      if (isMobileView) setMobilePanel('STYLE');
    }
  };

  const scrollCanvasBy = (dx, dy) => {
    const holder = pageRef.current?.querySelector('div[style*="overflow: auto"]');
    if (holder) { holder.scrollLeft += dx; holder.scrollTop += dy; }
  };

  const alignGridsInColumn = (side) => {
    const { boxes } = getColumnBoxes({ rawPaperWidth, guideLineCount, marginX: PAGE_MARGIN_X });
    updateElementsOnCurrentPage((els) => els.map((el) => {
      if (!isNewsGridType(el.type)) return el;
      const box = boxes.find((b) => el.x >= b.left - 24 && el.x <= b.right + 24) || boxes[0];
      if (!box) return el;
      const targetX = side === 'RIGHT' ? Math.max(box.left, box.right - (el.width || box.width)) : box.left;
      return clampElementToPageBounds({ ...el, x: targetX, width: Math.min(el.width || box.width, box.width) }, lockOpts);
    }));
  };

  const placeQuickNewsPayloadOnCurrentPage = (detail) => {
    if (!detail) return;
    const targetPage = Number(currentPage) || 1;
    const chosenFont = lockSettings.font ? selectedFont : (detail.fontFamily || selectedFont || 'Gidugu');
    const bodyPt = paperSize === 'A3 సైజ్' ? 9.5 : 9;

    setPagesElements((prev) => {
      const existingEls = Array.isArray(prev[targetPage]) ? [...prev[targetPage]] : [];
      const targetGrid = detail.targetGridId ? existingEls.find((g) => g.id === detail.targetGridId) : null;
      if (!targetGrid) return prev;
      const nextEls = existingEls.map((item) => item.id !== targetGrid.id ? item : preserveNewsFields(item, clampElementToPageBounds({
        ...item,
        headline: detail.headline ?? item.headline ?? '',
        subHeadlines: detail.subHeadlines ?? item.subHeadlines ?? '',
        dateLine: detail.dateLine ?? item.dateLine ?? '',
        text: detail.bodyText ?? item.text ?? '',
        fontFamily: chosenFont, color: '#000000', fontSize: bodyPt, manualFontSize: true, textAlign: 'justify'
      }, lockOpts)));
      return { ...prev, [targetPage]: lockElementsWithinPageBottom(nextEls, lockOpts) };
    });
    if (clippingDraft) setClippingDraft(null);
  };

  useEffect(() => {
    const onQuick = (e) => placeQuickNewsPayloadOnCurrentPage(e?.detail);
    window.addEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
    return () => window.removeEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
  });

  const handleSelectShapeWithContext = (shapeName) => {
    setPendingGridPlacement(false); setSelectedShape(shapeName);
    if (!shapeName) { setActiveTool('POINTER'); return; }
    setActiveTool('SHAPE');
    if (isMobileView) setMobilePanel(showMasterSetupPanel ? 'SETUP' : 'CANVAS');
  };

  const handleCanvasClickOnPage = (e, targetPageNum = currentPage) => {
    const activePage = Number(targetPageNum) || 1;
    if (currentPage !== activePage) setCurrentPage(activePage);
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleFactor = rect.width ? rect.width / rawPaperWidth : effectiveScale || 1;
    const rawX = (e.clientX - rect.left) / scaleFactor;
    const rawY = (e.clientY - rect.top) / scaleFactor;

    const pageEls = pagesElements[activePage] || [];
    const mastheadEl = activePage === 1 && logoEnabled ? pageEls.find((el) => el.isAutoMasthead) : null;
    const mastheadBottom = mastheadEl ? (mastheadEl.y || 12) + (mastheadEl.height || logoH) + 8 : 12;
    const topStripEl = pageEls.find((el) => el.isAutoTopStrip);
    const topStripBottom = topStripEl ? (topStripEl.y || stripY) + (topStripEl.height || 26) + 8 : (activePage === 1 && logoEnabled ? stripY + 34 : 44);
    const { bottomLockY } = getPageVerticalBounds({ pageNum: activePage, logoEnabled, stripY: Math.max(stripY, mastheadBottom), footerBarEnabled, rawPaperHeight });

    const minSafeTop = Math.max(mastheadBottom, topStripBottom, 44);
    const { boxes } = getColumnBoxes({ rawPaperWidth, guideLineCount, marginX: PAGE_MARGIN_X });
    const matchedBox = boxes.find((b) => rawX >= b.left - 10 && rawX <= b.right + 10)
      || boxes[Math.max(0, Math.min(boxes.length - 1, Math.floor((rawX - PAGE_MARGIN_X) / Math.max(1, (rawPaperWidth - PAGE_MARGIN_X * 2) / Math.max(1, boxes.length)))))]
      || { left: PAGE_MARGIN_X + 4, width: Math.max(80, rawPaperWidth - PAGE_MARGIN_X * 2 - 8) };

    const snappedX = matchedBox.left;
    const defaultGridW = matchedBox.width;
    const defaultGridH = 140;
    const sameColGrids = pageEls.filter((el) => !el.isGuideLine && !el.isAutoTopStrip && !el.isAutoBottomBar && !el.isAutoMasthead && Math.abs((el.x || 0) - snappedX) < 24);
    const lowestBottom = sameColGrids.reduce((maxB, el) => Math.max(maxB, (el.y || 0) + (el.height || 0) + 10), minSafeTop);
    const baseY = sameColGrids.length > 0 ? lowestBottom : Math.round(rawY);
    const clickY = Math.max(minSafeTop, Math.min(Math.max(minSafeTop, bottomLockY - defaultGridH), baseY));
    const bodyPt = paperSize === 'A3 సైజ్' ? 9.5 : 9;
    const activeLockOpts = { pageNum: activePage, logoEnabled, stripY, footerBarEnabled, rawPaperWidth, rawPaperHeight, marginX: PAGE_MARGIN_X };

    if (pendingGridPlacement) {
      const newId = 'grid_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const newGrid = {
        id: newId, type: 'SINGLE_COL', x: snappedX, y: clickY,
        width: defaultGridW, height: Math.min(defaultGridH, Math.max(70, bottomLockY - clickY)),
        text: '', fontSize: bodyPt, manualFontSize: true, fontFamily: selectedFont,
        color: '#000000', bgColor: 'transparent', textAlign: 'justify', isNewsGrid: true
      };
      updateElementsOnPage(activePage, (els) => [...els, clampElementToPageBounds(newGrid, activeLockOpts)]);
      setSelectedElementId(newId);
      setPendingGridPlacement(false);
      return;
    }

    if (!selectedShape && activeTool !== 'TEXT') return;
    const newId = 'el_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const isGridShape = isNewsGridType(selectedShape);
    const newEl = selectedShape
      ? { id: newId, type: selectedShape, x: snappedX, y: clickY, width: selectedShape === 'DIVIDER' ? 320 : isGridShape ? defaultGridW : 180, height: selectedShape === 'DIVIDER' ? 4 : isGridShape ? defaultGridH : 44, text: isGridShape ? '' : 'కొత్త అంశం', fontSize: isGridShape ? bodyPt : 16, manualFontSize: true, fontFamily: selectedFont, color: '#000000', bgColor: 'transparent', textAlign: isGridShape ? 'justify' : 'left', isNewsGrid: isGridShape }
      : { id: newId, type: 'TEXT', x: snappedX, y: clickY, width: defaultGridW, height: 48, text: 'ఇక్కడ టెక్స్ట్ రాయండి', fontSize: fontSize || 12, manualFontSize: true, fontFamily: selectedFont, color: '#000000', bgColor: 'transparent', textAlign: 'left' };
    updateElementsOnPage(activePage, (els) => [...els, clampElementToPageBounds(newEl, activeLockOpts)]);
    setSelectedElementId(newId); setSelectedShape(null); setActiveTool('POINTER');
  };
  
  const renderRightStylePanelContent = () => (
    <RightStylePanel
      {...rightPanelProps}
      bgColor={bgColor}
      onBgColorChange={(c) => { setBgColor(c); applyStyleToActiveField({ bgColor: c }); }}
      textColor={textColor}
      onTextColorChange={(c) => { setTextColor(c); applyStyleToActiveField({ color: c }); }}
      onFontChange={(f) => { setSelectedFont(f); applyStyleToActiveField({ fontFamily: f }); }}
      fontSize={activeDisplayFontSize}
      onFontSizeChange={(n) => { const v = Math.max(6, Math.min(200, Number(n) || 9)); setFontSize(v); applyStyleToActiveField({ fontSize: v, manualFontSize: true }); }}
      selectedElement={selectedElementObj}
      onUpdateSelectedElement={(patch) => selectedElementId && handleUpdateSingleElement(selectedElementId, patch)}
      onDeleteSelectedElement={() => { if (selectedElementId) { updateElementsOnCurrentPage((els) => els.filter((el) => el.id !== selectedElementId)); setSelectedElementId(null); } }}
      onClearCanvas={() => { if (typeof window !== 'undefined' && window.confirm('పేజీ ' + currentPage + 'లోని అంశాలన్నీ తొలగించాలా?')) { updateElementsOnCurrentPage(() => []); setSelectedElementId(null); } }}
    />
  );

  const isDailyDesignMode = activeMode === 'DAILY';
  const canShowPageSetup = !isDailyDesignMode;
  const isMobileStyleSplit = isMobileView && !isSetupFocusView && mobilePanel === 'STYLE';

  const handleHeadlineFitAction = (action) => {
    const targetId = headlineFitState?.id || selectedElementId;
    if (!targetId) return;
    const targetEl = currentCanvasElements.find((el) => el.id === targetId);
    if (!targetEl || !isNewsGridType(targetEl.type)) return;
    const hlStyle = targetEl.headlineStyle || {};
    const curPt = Number(hlStyle.fontSize) || 24;
    if (action === 'AUTO') handleUpdateSingleElement(targetId, { autoFitHeadline: true });
    else if (action === 'PLUS') handleUpdateSingleElement(targetId, { autoFitHeadline: false, headlineStyle: { ...hlStyle, fontSize: curPt + 2 } });
    else if (action === 'MINUS') handleUpdateSingleElement(targetId, { autoFitHeadline: false, headlineStyle: { ...hlStyle, fontSize: Math.max(10, curPt - 2) } });
    else if (action === 'TOGGLE_LINES') handleUpdateSingleElement(targetId, { headlineLines: targetEl.headlineLines === 2 ? 1 : 2 });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', overflowX: 'clip', background: '#1e1e1e' }}>
      <input ref={importFileInputRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={handleImportJSONFileChange} />
      {!isSetupFocusView && (
        <PanelGuard label="టాప్ ప్యానెల్">
          <TopPanel
            activeMode={topTabMode} onSelectMode={handleTopPanelModeSelect} savedLayoutsCount={savedMasters.length}
            isMobileView={isMobileView}
            activeMobileSection={topTabMode === 'tools-grids' ? 'tools-grids' : topTabMode === 'right-panel' ? 'right-panel' : topTabMode === 'white-paper' ? 'white-paper' : ''}
            onSelectMobileSection={(sec) => {
              setTopTabMode(sec); setShowSavedMastersPanel(false); setShowMobileUploadModal(false);
              if (sec === 'white-paper') setMobilePanel('CANVAS');
              else if (sec === 'tools-grids') { setShowMasterSetupPanel(false); setMobilePanel('TOOLS'); }
              else if (sec === 'right-panel') { setShowMasterSetupPanel(false); setMobilePanel('STYLE'); }
            }}
            renderMobileRightPanelContent={renderRightStylePanelContent} onExportJSON={handleExportJSON} onImportJSON={handleTriggerImportJSON}
          />
        </PanelGuard>
      )}
      <div style={{ background: '#1c1c1c', color: '#ddd', padding: '6px 10px', borderBottom: '1px solid #333', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span>పేపర్: <strong style={{ color: '#ffcc80' }}>{paperDisplayName}</strong> | మొత్తం: <strong style={{ color: '#80cbc4' }}>{totalPages}</strong> | పేజీ <strong>{currentPage}</strong></span>
          <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
            {canShowPageSetup && (
              <button type="button" onClick={() => setShowMasterSetupPanel((prev) => { const next = !prev; if (isMobileView) setMobilePanel(next ? 'SETUP' : 'CANVAS'); return next; })} style={{ padding: '3px 9px', background: showMasterSetupPanel ? '#ef6c00' : '#37474f', color: '#fff', border: '1px solid #ffcc80', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>📐 పేజీ సెటప్</button>
            )}
            {!isSetupFocusView && <button type="button" onClick={() => { if (isMobileView) setMobilePanel('CANVAS'); setScrollFocusMode((p) => !p); }} style={{ padding: '3px 8px', background: scrollFocusMode ? '#2e7d32' : '#424242', color: '#fff', border: '1px solid #90caf9', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>↕↔ స్క్రోల్/జూమ్</button>}
            <button type="button" onClick={() => setZoomBoost((z) => Math.max(-0.5, +(z - 0.15).toFixed(2)))}>-</button>
            <span>{Math.round(effectiveScale * 100)}%</span>
            <button type="button" onClick={() => setZoomBoost((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}>+</button>
            <button type="button" onClick={() => setZoomBoost(0)}>Fit</button>
            {isSetupFocusView && (
              <>
                <button type="button" onClick={() => alignGridsInColumn('LEFT')} style={{ padding: '3px 7px', background: '#263238', color: '#7bed9f', border: '1px solid #7bed9f', borderRadius: '3px', cursor: 'pointer' }}>↕ లెఫ్ట్ లైన్</button>
                <button type="button" onClick={() => alignGridsInColumn('RIGHT')} style={{ padding: '3px 7px', background: '#263238', color: '#70a1ff', border: '1px solid #70a1ff', borderRadius: '3px', cursor: 'pointer' }}>↕ రైట్ లైన్</button>
              </>
            )}
          </div>
        </div>
        {!isSetupFocusView && scrollFocusMode && (
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', background: '#263238', padding: '4px 6px', borderRadius: '4px' }}>
            <button type="button" onClick={() => scrollCanvasBy(-140, 0)}>← ఎడమ</button>
            <button type="button" onClick={() => scrollCanvasBy(140, 0)}>కుడి →</button>
            <button type="button" onClick={() => scrollCanvasBy(0, -180)}>↑ పైకి</button>
            <button type="button" onClick={() => scrollCanvasBy(0, 180)}>↓ కిందకి</button>
          </div>
        )}
        {!isSetupFocusView && (
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}>
            {[...Array(totalPages)].map((_, idx) => {
              const pNum = idx + 1;
              return <button key={pNum} type="button" onClick={() => handleSelectSinglePage(pNum)} style={{ padding: '4px 10px', background: currentPage === pNum ? '#1976d2' : '#2c2c2c', color: '#fff', border: '1px solid #555', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', flexShrink: 0 }}>పేజీ {pNum}</button>;
            })}
            <button type="button" onClick={handleAddExtraPage} style={{ padding: '4px 10px', background: '#2e7d32', color: '#fff', border: '1px solid #a5d6a7', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', flexShrink: 0 }}>+ యాడ్ పేజీ</button>
          </div>
        )}
      </div>
      {showSavedMastersPanel && (
        <div style={{ background: '#263238', color: '#fff', padding: '10px', fontSize: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><strong>మాస్టర్ లేఅవుట్‌లు:</strong><button type="button" onClick={() => setShowSavedMastersPanel(false)}>✕</button></div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {savedMasters.map((m) => (
              <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#37474f', padding: '4px 6px', borderRadius: '4px' }}>
                <button type="button" onClick={() => handleSelectSavedMaster(m)} style={{ background: '#1565c0', color: '#fff', border: 'none', borderRadius: '3px', padding: '4px 8px', cursor: 'pointer' }}>{m.name}</button>
                <button type="button" onClick={() => handleDeleteSavedMaster(m.id, m.name)} style={{ background: '#c62828', color: '#fff', border: 'none', borderRadius: '3px', padding: '4px 6px', cursor: 'pointer' }} title="డిలీట్">🗑</button>
              </div>
            ))}
          </div>
        </div>
      )}
      {showMobileUploadModal && <div style={{ background: '#fff', padding: '10px' }}><MobileToolbar onUploadClick={() => { setShowMobileUploadModal(false); if (isMobileView) setMobilePanel('CANVAS'); }} /></div>}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', flexDirection: 'row' }}>
        {showMasterSetupPanel && canShowPageSetup && (
          <PanelGuard label="మాస్టర్ పేజీ సెటప్">
            <div style={{ width: isMobileView ? '156px' : '270px', height: '100%', overflowY: 'auto', flexShrink: 0 }}>
              <MasterPageSetupPanel
                paperSize={paperSize} onPageSizeChange={handlePaperSizeChange} pageCount={pageCount} onPageCountChange={setPageCount}
                currentPage={currentPage} totalPages={totalPages} onSelectPage={handleSelectSinglePage} savedPagesMap={savedPagesMap}
                mainLogoUrl={mainLogoUrl} onUploadMainLogo={handleUploadMainLogo}
                onClearMainLogo={() => handleUploadMainLogo('')} onMoveMainLogo={moveMainLogoBy} onResizeMainLogo={resizeMainLogoBy}
                onAddMastheadSideSlot={handleAddMastheadSideSlot} paperMeta={paperMeta} onUpdatePaperMeta={(patch) => setPaperMeta((prev) => ({ ...prev, ...patch }))}
                headerBarEnabled={headerBarEnabled} onToggleHeaderBarEnabled={() => setHeaderBarEnabled((p) => !p)}
                footerBarEnabled={footerBarEnabled} onToggleFooterBarEnabled={() => setFooterBarEnabled((p) => !p)}
                onAddVerticalDividers={(n) => handleAddVerticalDividers(n, currentPage)} guideLineCount={guideLineCount} onGuideLineCountChange={setGuideLineCount}
                showGuideLines={showGuideLines} onToggleGuideLines={handleToggleGuideLines} pendingGridPlacement={pendingGridPlacement}
                onArmNewsGridPlacement={handleArmNewsGridPlacement} hasSelectedElement={Boolean(selectedElementId)}
                onMoveSelectedElement={handleMoveSelectedElement}
                onResizeSelectedElement={handleResizeSelectedElement}
                onToggleSelectedGridCols={() => { if (!selectedElementObj || !isNewsGridType(selectedElementObj.type)) return; handleUpdateSingleElement(selectedElementObj.id, { type: selectedElementObj.type === 'DOUBLE_COL' ? 'SINGLE_COL' : 'DOUBLE_COL' }); }}
                onDeleteSelectedElement={() => { if (selectedElementId) { updateElementsOnCurrentPage((els) => els.filter((el) => el.id !== selectedElementId)); setSelectedElementId(null); } }}
                onSaveCurrentPageAndNext={handleSaveCurrentPageAndNext} onSaveFinalMasterDesign={handleSaveFinalMasterDesign}
                selectedShape={selectedShape} onSelectShape={handleSelectShapeWithContext}
                onClose={() => { setPendingGridPlacement(false); setShowMasterSetupPanel(false); if (isMobileView) setMobilePanel('CANVAS'); }} compact={isMobileView}
              />
            </div>
          </PanelGuard>
        )}
        {!showMasterSetupPanel && (!isMobileView || mobilePanel === 'TOOLS') && (
          <PanelGuard label="లెఫ్ట్ సైడ్ ప్యానెల్">
            <div style={{ height: isMobileView ? '100%' : 'auto', overflowY: 'auto' }}>
              <LeftToolPanel
                isMobileView={isMobileView} activeTool={activeTool} selectedShape={selectedShape} selectedElement={selectedElementObj}
                activeField={activeField} onSelectField={setActiveField}
                totalPages={totalPages} savedLayoutsCount={savedMasters.length} lockSettings={lockSettings} onToggleLockSetting={handleToggleLockSetting}
                onAddPage={handleAddExtraPage} onOpenSavedMasters={() => { setShowMasterSetupPanel(false); setShowSavedMastersPanel(true); if (isMobileView) setMobilePanel('CANVAS'); }}
                onOpenPdfModal={() => setShowPdfModal(true)} onSelectTool={setActiveTool} onSelectShape={handleSelectShapeWithContext}
                onClearSelection={() => setSelectedElementId(null)} onUpdateSelectedElement={(patch) => selectedElementId && handleUpdateSingleElement(selectedElementId, patch)}
                headlineFitState={headlineFitState} onHeadlineFitAction={handleHeadlineFitAction}
                onAutoPageSetup={() => {}} onMirrorGridSetupFromPageTwo={() => {}}
              />
            </div>
          </PanelGuard>
        )}
        {isMobileStyleSplit && (
          <PanelGuard label="కలర్ & స్టైల్ ప్యానెల్">
            <div style={{ width: '168px', height: '100%', overflowY: 'auto', flexShrink: 0, background: '#fff' }}>
              {renderRightStylePanelContent()}
            </div>
          </PanelGuard>
        )}
        {(showMasterSetupPanel || !isMobileView || mobilePanel === 'CANVAS' || mobilePanel === 'TOOLS' || mobilePanel === 'STYLE') && (
          <div ref={pageRef} style={{ flex: 1, minWidth: isMobileView ? '190px' : 0, minHeight: '360px', overflow: 'auto', background: '#3a3a3a', padding: '6px' }}>
            <div style={{ color: '#ffcc80', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>పేజీ {currentPage} / {totalPages} ({paperDisplayName})</div>
            <div style={{ width: Math.round(rawPaperWidth * effectiveScale) + 'px', minHeight: Math.round(rawPaperHeight * effectiveScale) + 'px', position: 'relative' }}>
              <div style={{ width: rawPaperWidth + 'px' }}>
                <PageCanvas
                  pageNumber={currentPage} bgColor={bgColor} selectedFont={selectedFont} dimensions={dimensions} scale={effectiveScale}
                  onCanvasClick={(e) => handleCanvasClickOnPage(e, currentPage)} canvasElements={currentCanvasElements}
                  onUpdateElement={(elId, patch) => updateElementsOnPage(currentPage, (els) => {
                    const updated = els.map((el) => el.id === elId ? preserveNewsFields(el, clampElementToPageBounds({ ...el, ...patch }, lockOpts)) : el);
                    return (patch && ('y' in patch || 'height' in patch)) ? lockElementsWithinPageBottom(updated, lockOpts) : updated;
                  })}
                  onDeleteElement={(id) => { updateElementsOnPage(currentPage, (els) => els.filter((el) => el.id !== id)); if (selectedElementId === id) setSelectedElementId(null); }}
                  selectedElementId={selectedElementId} onSelectElement={handleSelectElement} fontSize={activeDisplayFontSize}
                  isMasterDesignMode={activeMode === 'MASTER'} activeTool={activeTool || 'POINTER'} selectedShape={selectedShape}
                  onClearShape={() => setSelectedShape(null)} isMobileView={isMobileView}
                />
              </div>
            </div>
          </div>
        )}
        {!isMobileView && <PanelGuard label="రైట్ స్టైల్ ప్యానెల్"><div style={{ overflowY: 'auto' }}>{renderRightStylePanelContent()}</div></PanelGuard>}
      </div>
      {!isSetupFocusView && (
        <BottomStyleBar
          fontSize={activeDisplayFontSize}
          setFontSize={(nextSize) => {
            setFontSize(nextSize);
            applyStyleToActiveField({ fontSize: nextSize, manualFontSize: true });
          }}
          activeTool={activeTool || 'POINTER'}
          selectedElementId={selectedElementId}
          onBoldStyle={(v) => applyStyleToActiveField({ boldStyle: v, bold: v !== 'NORMAL' })}
          onUnderline={() => applyStyleToActiveField({ underline: !selectedElementObj?.[activeStyleKey]?.underline })}
          onAlign={(a) => applyStyleToActiveField({ textAlign: a === 'justifyCenter' ? 'center' : a === 'justifyRight' ? 'right' : 'left' })}
        />
      )}
      {showPdfModal && <ExportPdfModal pageRef={pageRef} onClose={() => setShowPdfModal(false)} />}
    </div>
  );
}

export default function App() {
  return <PanelGuard label="మెయిన్ యాప్"><NewspaperStudioApp /></PanelGuard>;
}
