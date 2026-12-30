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
  
