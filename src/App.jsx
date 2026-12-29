import React, { useState, useEffect, useRef, useMemo } from 'react';
import TopPanel from './components/Panels/TopPanel';
import { LeftToolPanel } from './components/Panels/LeftToolPanel';
import { RightStylePanel } from './components/Panels/RightStylePanel';
import BottomStyleBar from './components/Panels/BottomStyleBar';
import MasterPageSetupPanel from './components/Panels/MasterPageSetupPanel';
import PageCanvas from './components/Canvas/PageCanvas';
import { ExportPdfModal } from './components/Modals/ExportPdfModal';
import MobileToolbar from './components/Toolbars/MobileToolbar';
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

  const [logoEnabled, setLogoEnabled] = useState(initialState.logoEnabled ?? true);
  const [mainLogoUrl, setMainLogoUrl] = useState(initialState.mainLogoUrl || '');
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
  const [savedPagesMap, setSavedPagesMap] = useState(initialState.savedPagesMap || {});
  const [savedMasters, setSavedMasters] = useState(initialState.savedMasters || []);
  const [activeMasterId, setActiveMasterId] = useState(initialState.activeMasterId || null);
  const [clippingDraft, setClippingDraft] = useState(null);
  const [pagesElements, setPagesElements] = useState(() => initialState.pagesElements || createDefaultPagesElements(4));

  const isMobileView = viewportWidth < 768;
  const isSetupFocusView = isMobileView && showMasterSetupPanel && activeMode === 'MASTER';
  const dimensions = PAPER_DIMENSIONS[paperSize] || PAPER_DIMENSIONS['బ్రాడ్ షీట్'];
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;
  const paperDisplayName = paperSize === 'బ్రాడ్ షీట్' ? 'బ్రాడ్ షీట్' : 'A3 సైజ్';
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
    const useLogo = opts.logoEnabled ?? logoEnabled;
    const useLogoUrl = opts.mainLogoUrl ?? mainLogoUrl;
    const useHeader = opts.headerBarEnabled ?? headerBarEnabled;
    const useFooter = opts.footerBarEnabled ?? footerBarEnabled;
    const useStripY = opts.stripY ?? stripY;

    const existingMasthead = pageEls.find((el) => el.isAutoMasthead);
    const filtered = pageEls.filter((el) => !el.isAutoMasthead && !el.isAutoTopStrip && !el.isAutoBottomBar);
    const next = [...filtered];

    if (Number(pNum) === 1 && useLogo) {
      const mastheadEls = buildAutoMastheadElements({
        logoUrl: useLogoUrl || existingMasthead?.src || existingMasthead?.url || '',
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
  
