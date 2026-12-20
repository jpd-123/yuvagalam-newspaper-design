import React, { useState, useRef, useEffect } from 'react';
import { useMasterStore } from './store/useMasterStore';
import { MobileToolbar } from './components/Toolbars/MobileToolbar';
import TopPanel from './components/Panels/TopPanel';
import { LeftToolPanel } from './components/Panels/LeftToolPanel';
import { MasterPageSetupPanel } from './components/Panels/MasterPageSetupPanel';
import { RightStylePanel } from './components/Panels/RightStylePanel';
import { BottomStyleBar } from './components/Panels/BottomStyleBar';
import PageCanvas from './components/Canvas/PageCanvas';
import { ExportPdfModal } from './components/Modals/ExportPdfModal';
import {
  isNewsGridType, calculateSingleLineFontSize,
  splitPageOneNewsAndContinuation, getPaperDimensionsFromSize
} from './utils/appLayoutHelpers';
import { buildPageTwoFlowElements } from './utils/pageTwoFlowHelper';
import {
  loadSavedMastersFromStorage, saveSavedMastersToStorage,
  loadAutoDraftFromStorage, saveAutoDraftToStorage, clearAutoDraftFromStorage,
  exportLayoutAsJsonFile, parseImportedLayoutJsonText, createNamedMasterRecord
} from './utils/layoutStorageHelper';

export { isNewsGridType, calculateSingleLineFontSize } from './utils/appLayoutHelpers';

class PanelGuard extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '10px', background: '#3b1515', color: '#ffcdd2', fontSize: '12px', border: '1px solid #ef5350', margin: '4px', borderRadius: '4px' }}>
          <strong>{this.props.label || 'ప్యానెల్'} లోపం:</strong> {String(this.state.error?.message || this.state.error)}
        </div>
      );
    }
    return this.props.children;
  }
}

function estimateLinesCount(text = '', width = 300, pt = 14) {
  const clean = String(text || '');
  const usableW = Math.max(80, (Number(width) || 300) - 16);
  const charsPerLine = Math.max(8, Math.floor(usableW / Math.max(5.5, (Number(pt) || 14) * 0.65)));
  let totalLines = 0;
  for (const para of clean.split('\n')) {
    const len = para.trim().length;
    totalLines += len === 0 ? 1 : Math.ceil(len / charsPerLine);
  }
  return Math.max(1, totalLines);
}

function computeSubHeadlineHeight(text = '', width = 300, pt = 14) {
  return Math.max(30, estimateLinesCount(text, width, pt) * Math.max(18, Math.round((Number(pt) || 14) * 1.35)) + 10);
}
function NewspaperStudioApp() {
  const store = typeof useMasterStore === 'function' ? useMasterStore() : {};
  const activeMode = store?.activeMode === 'DAILY' ? 'DAILY' : 'MASTER';
  const openDailyLayout = store?.openDailyLayout || (() => {});
  const setActiveMode = store?.setActiveMode || (() => {});

  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showMasterSetupPanel, setShowMasterSetupPanel] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [paperSize, setPaperSize] = useState('BROADSHEET');
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTool, setActiveTool] = useState(null);
  const [selectedShape, setSelectedShape] = useState(null);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [textColor, setTextColor] = useState('#000000');
  const [selectedFont, setSelectedFont] = useState('Gidugu');
  const [fontSize, setFontSize] = useState(9);
  const [pagesElements, setPagesElements] = useState({});
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [showMobileUploadModal, setShowMobileUploadModal] = useState(false);
  const [clippingDraft, setClippingDraft] = useState(null);
  const [topTabMode, setTopTabMode] = useState('');
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [scrollFocusMode, setScrollFocusMode] = useState(false);

  const [guideLineCount, setGuideLineCount] = useState(4);
  const [showGuideLines, setShowGuideLines] = useState(true);
  const [lockSettings, setLockSettings] = useState({
    bgColor: false, photo: false, font: false, dimensions: false
  });

  const [mainLogoUrl, setMainLogoUrl] = useState('');
  const [paperMeta, setPaperMeta] = useState({
    volume: 'సంపుటి:02', issue: 'సంచిక:307',
    dateText: 'మంగళవారం 15 డిసెంబర్ 2026', priceText: 'వెల:2', sectionLabel: 'జనరల్ వార్తలు'
  });

  const [savedMasters, setSavedMasters] = useState(() => loadSavedMastersFromStorage());
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [showSavedMastersPanel, setShowSavedMastersPanel] = useState(false);
  const pageRef = useRef(null);
  const importFileInputRef = useRef(null);

  const [screenWidth, setScreenWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);
  const isMobileView = screenWidth < 768;
  const [mobilePanel, setMobilePanel] = useState('CANVAS');
  const [zoomBoost, setZoomBoost] = useState(0);

  useEffect(() => {
    const parsed = loadAutoDraftFromStorage();
    if (parsed) {
      if (parsed.pagesElements && typeof parsed.pagesElements === 'object') setPagesElements(parsed.pagesElements);
      if (parsed.paperSize) setPaperSize(parsed.paperSize);
      if (parsed.pageCount) setPageCount(Number(parsed.pageCount) || 1);
      if (parsed.currentPage) setCurrentPage(Number(parsed.currentPage) || 1);
      if (parsed.bgColor) setBgColor(parsed.bgColor);
      if (parsed.textColor) setTextColor(parsed.textColor);
      if (parsed.selectedFont) setSelectedFont(parsed.selectedFont);
      if (parsed.fontSize) setFontSize(Number(parsed.fontSize) || 9);
      if (typeof parsed.mainLogoUrl === 'string') setMainLogoUrl(parsed.mainLogoUrl);
      if (parsed.paperMeta && typeof parsed.paperMeta === 'object') setPaperMeta((prev) => ({ ...prev, ...parsed.paperMeta }));
      if (typeof parsed.guideLineCount === 'number') setGuideLineCount(parsed.guideLineCount);
      if (typeof parsed.showGuideLines === 'boolean') setShowGuideLines(parsed.showGuideLines);
      if (parsed.lockSettings && typeof parsed.lockSettings === 'object') setLockSettings((prev) => ({ ...prev, ...parsed.lockSettings }));
    }
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    saveAutoDraftToStorage({ pagesElements, paperSize, pageCount, currentPage, bgColor, textColor, selectedFont, fontSize, mainLogoUrl, paperMeta, guideLineCount, showGuideLines, lockSettings });
  }, [draftLoaded, pagesElements, paperSize, pageCount, currentPage, bgColor, textColor, selectedFont, fontSize, mainLogoUrl, paperMeta, guideLineCount, showGuideLines, lockSettings]);

  useEffect(() => {
    const onResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => { saveSavedMastersToStorage(savedMasters); }, [savedMasters]);
  
  const dimensions = getPaperDimensionsFromSize(paperSize);
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;
  const isSplitSetupMobile = isMobileView && showMasterSetupPanel;
  const canvasBoxWidth = isSplitSetupMobile ? Math.max(180, screenWidth - 165) : screenWidth - 16;
  const fitScale = isMobileView ? Math.max(0.22, Math.min(1, canvasBoxWidth / rawPaperWidth)) : 1;
  const effectiveScale = isMobileView ? Math.max(0.22, Math.min(2.5, +(fitScale + zoomBoost).toFixed(2))) : 1;
  const totalPages = Math.max(1, Number(pageCount) || 1);

  const paperLabelMap = { BROADSHEET: 'బ్రాడ్ షీట్', 'A3 సైజ్': 'A3 సైజ్', 'మీడియం సైజ్': 'మీడియం సైజ్', 'జిల్లా టాబ్లెట్': 'జిల్లా టాబ్లెట్' };
  const paperDisplayName = paperLabelMap[paperSize] || paperSize;

  const handleToggleLockSetting = (key) => {
    setLockSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleGuideLines = () => {
    setShowGuideLines((prev) => !prev);
  };

  const moveMainLogoBy = (dx = 0) => {
    setPagesElements((prev) => {
      const p1 = Array.isArray(prev[1]) ? prev[1] : [];
      return {
        ...prev,
        1: p1.map((el) => {
          if (!el.isAutoMasthead) return el;
          const maxX = Math.max(10, rawPaperWidth - (el.width || 240) - 10);
          return { ...el, x: Math.max(10, Math.min(maxX, (el.x || 120) + dx)) };
        })
      };
    });
  };

  const resizeMainLogoBy = (dw = 0, dh = 0) => {
    setPagesElements((prev) => {
      const p1 = Array.isArray(prev[1]) ? prev[1] : [];
      return {
        ...prev,
        1: p1.map((el) => {
          if (!el.isAutoMasthead) return el;
          const nextW = Math.max(140, Math.min(rawPaperWidth - 40, (el.width || 360) + dw));
          const nextH = Math.max(48, Math.min(160, (el.height || 76) + dh));
          return { ...el, width: nextW, height: nextH };
        })
      };
    });
  };

  const handleAddExtraPage = () => {
    const nextTotal = totalPages + 1;
    setPageCount(nextTotal); setCurrentPage(nextTotal); setSelectedElementId(null);
    if (isMobileView) { setShowMasterSetupPanel(false); setMobilePanel('CANVAS'); }
  };

  const scrollCanvasBy = (dx = 0, dy = 0) => {
    if (pageRef.current) pageRef.current.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
  };

  const handleSelectSinglePage = (pNum) => {
    setCurrentPage(Math.max(1, Math.min(totalPages, Number(pNum) || 1)));
    setSelectedElementId(null);
    if (isMobileView && !showMasterSetupPanel) setMobilePanel('CANVAS');
  };

  const handleNewMasterDesign = () => {
    const hasElements = Object.values(pagesElements).some((arr) => Array.isArray(arr) && arr.length > 0);
    if (hasElements && typeof window !== 'undefined' && !window.confirm('కొత్త మాస్టర్ లేఅవుట్ మొదలుపెట్టాలా?')) return;
    setTopTabMode('new-master'); setShowSavedMastersPanel(false); setShowMobileUploadModal(false);
    setShowMasterSetupPanel(true); setClippingDraft(null); setActiveMode('MASTER');
    setSelectedMasterId(''); setPagesElements({}); setCurrentPage(1);
    setSelectedElementId(null); setSelectedShape(null); setActiveTool(null);
    clearAutoDraftFromStorage();
    if (isMobileView) setMobilePanel('SETUP');
  };

  const handleTopPanelModeSelect = (mode) => {
    if (mode === 'new-master') return handleNewMasterDesign();
    setTopTabMode(mode);
    if (isMobileView) setShowMasterSetupPanel(false);
    if (mode === 'saved-layouts') { setShowMobileUploadModal(false); setShowSavedMastersPanel((p) => !p); }
    else if (mode === 'mobile-upload') { setShowSavedMastersPanel(false); setShowMobileUploadModal((p) => !p); }
  };
  
