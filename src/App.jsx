import React, { useState, useRef, useEffect } from 'react';
import { useMasterStore } from './store/useMasterStore';
import { MobileToolbar } from './components/Toolbars/MobileToolbar';
import TopPanel from './components/Panels/TopPanel';
import { LeftToolPanel } from './components/Panels/LeftToolPanel';
import { RightStylePanel } from './components/Panels/RightStylePanel';
import { BottomStyleBar } from './components/Panels/BottomStyleBar';
import PageCanvas from './components/Canvas/PageCanvas';
import { ExportPdfModal } from './components/Modals/ExportPdfModal';
import {
  isNewsGridType,
  calculateSingleLineFontSize,
  splitPageOneNewsAndContinuation,
  getPaperDimensionsFromSize
} from './utils/appLayoutHelpers';
import { buildPageTwoFlowElements } from './utils/pageTwoFlowHelper';
import {
  loadSavedMastersFromStorage,
  saveSavedMastersToStorage,
  loadAutoDraftFromStorage,
  saveAutoDraftToStorage,
  clearAutoDraftFromStorage,
  exportLayoutAsJsonFile,
  parseImportedLayoutJsonText,
  createNamedMasterRecord
} from './utils/layoutStorageHelper';

export { isNewsGridType, calculateSingleLineFontSize } from './utils/appLayoutHelpers';

class PanelGuard extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            padding: '10px',
            background: '#3b1515',
            color: '#ffcdd2',
            fontSize: '12px',
            border: '1px solid #ef5350',
            margin: '4px',
            borderRadius: '4px'
          }}
        >
          <strong>{this.props.label || 'ప్యానెల్'} లోపం:</strong>{' '}
          {String(this.state.error?.message || this.state.error)}
        </div>
      );
    }
    return this.props.children;
  }
}

function estimateLinesCount(text = '', width = 300, pt = 14) {
  const clean = String(text || '');
  const usableW = Math.max(80, (Number(width) || 300) - 16);
  const charW = Math.max(5.5, (Number(pt) || 14) * 0.65);
  const charsPerLine = Math.max(8, Math.floor(usableW / charW));
  const paragraphs = clean.split('\n');
  let totalLines = 0;
  for (const para of paragraphs) {
    const len = para.trim().length;
    totalLines += len === 0 ? 1 : Math.ceil(len / charsPerLine);
  }
  return Math.max(1, totalLines);
}

function computeSubHeadlineHeight(text = '', width = 300, pt = 14) {
  const lines = estimateLinesCount(text, width, pt);
  const linePx = Math.max(18, Math.round((Number(pt) || 14) * 1.35));
  return Math.max(30, lines * linePx + 10);
}
function NewspaperStudioApp() {
  const store = typeof useMasterStore === 'function' ? useMasterStore() : {};
  const activeMode = store?.activeMode === 'DAILY' ? 'DAILY' : 'MASTER';
  const openDailyLayout = store?.openDailyLayout || (() => {});
  const setActiveMode = store?.setActiveMode || (() => {});

  const [showPdfModal, setShowPdfModal] = useState(false);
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

  const [mainLogoUrl, setMainLogoUrl] = useState('');
  const [paperMeta, setPaperMeta] = useState({
    volume: 'సంపుటి:02',
    issue: 'సంచిక:307',
    dateText: 'మంగళవారం 15 డిసెంబర్ 2026',
    priceText: 'వెల:2',
    sectionLabel: 'జనరల్ వార్తలు'
  });

  const [savedMasters, setSavedMasters] = useState(() => loadSavedMastersFromStorage());
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [showSavedMastersPanel, setShowSavedMastersPanel] = useState(false);
  const pageRef = useRef(null);
  const importFileInputRef = useRef(null);

  const [screenWidth, setScreenWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const isMobileView = screenWidth < 768;

  const [mobilePanel, setMobilePanel] = useState('CANVAS');
  const [zoomBoost, setZoomBoost] = useState(0);

  useEffect(() => {
    const parsed = loadAutoDraftFromStorage();
    if (parsed) {
      if (parsed.pagesElements && typeof parsed.pagesElements === 'object') {
        setPagesElements(parsed.pagesElements);
      }
      if (parsed.paperSize) setPaperSize(parsed.paperSize);
      if (parsed.pageCount) setPageCount(Number(parsed.pageCount) || 1);
      if (parsed.currentPage) setCurrentPage(Number(parsed.currentPage) || 1);
      if (parsed.bgColor) setBgColor(parsed.bgColor);
      if (parsed.textColor) setTextColor(parsed.textColor);
      if (parsed.selectedFont) setSelectedFont(parsed.selectedFont);
      if (parsed.fontSize) setFontSize(Number(parsed.fontSize) || 9);
      if (typeof parsed.mainLogoUrl === 'string') setMainLogoUrl(parsed.mainLogoUrl);
      if (parsed.paperMeta && typeof parsed.paperMeta === 'object') {
        setPaperMeta((prev) => ({ ...prev, ...parsed.paperMeta }));
      }
    }
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    saveAutoDraftToStorage({
      pagesElements,
      paperSize,
      pageCount,
      currentPage,
      bgColor,
      textColor,
      selectedFont,
      fontSize,
      mainLogoUrl,
      paperMeta
    });
  }, [
    draftLoaded,
    pagesElements,
    paperSize,
    pageCount,
    currentPage,
    bgColor,
    textColor,
    selectedFont,
    fontSize,
    mainLogoUrl,
    paperMeta
  ]);

  useEffect(() => {
    const recordPointer = (e) => {
      const pt = e.touches && e.touches[0] ? e.touches[0] : e;
      if (pt && typeof pt.clientX === 'number' && typeof pt.clientY === 'number') {
        window.__lastPointerClient = { x: pt.clientX, y: pt.clientY };
      }
    };
    window.addEventListener('touchstart', recordPointer, { passive: true });
    window.addEventListener('mousedown', recordPointer, { passive: true });
    return () => {
      window.removeEventListener('touchstart', recordPointer);
      window.removeEventListener('mousedown', recordPointer);
    };
  }, []);

  useEffect(() => {
    const onResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    saveSavedMastersToStorage(savedMasters);
  }, [savedMasters]);
  
  const dimensions = getPaperDimensionsFromSize(paperSize);
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;
  const fitScale = isMobileView
    ? Math.max(0.25, Math.min(1, (screenWidth - 16) / rawPaperWidth))
    : 1;
  const effectiveScale = isMobileView
    ? Math.max(0.25, Math.min(2.5, +(fitScale + zoomBoost).toFixed(2)))
    : 1;
  const totalPages = Math.max(1, Number(pageCount) || 1);

  const paperLabelMap = {
    BROADSHEET: 'బ్రాడ్ షీట్',
    'A3 సైజ్': 'A3 సైజ్',
    'మీడియం సైజ్': 'మీడియం సైజ్',
    'జిల్లా టాబ్లెట్': 'జిల్లా టాబ్లెట్'
  };
  const paperDisplayName = paperLabelMap[paperSize] || paperSize;

  const scrollCanvasBy = (dx = 0, dy = 0) => {
    if (!pageRef.current) return;
    pageRef.current.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
  };

  const moveMainLogoBy = (dx = 0) => {
    setPagesElements((prev) => {
      const p1 = Array.isArray(prev[1]) ? prev[1] : [];
      const updatedP1 = p1.map((el) => {
        if (!el.isAutoMasthead) return el;
        const maxX = Math.max(10, rawPaperWidth - (el.width || 240) - 10);
        const nextX = Math.max(10, Math.min(maxX, (el.x || 120) + dx));
        return { ...el, x: nextX };
      });
      return { ...prev, 1: updatedP1 };
    });
  };

  const handleSelectSinglePage = (pNum) => {
    const next = Math.max(1, Math.min(totalPages, Number(pNum) || 1));
    setCurrentPage(next);
    setSelectedElementId(null);
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const handleNewMasterDesign = () => {
    const hasElements = Object.values(pagesElements).some(
      (arr) => Array.isArray(arr) && arr.length > 0
    );
    if (
      hasElements &&
      typeof window !== 'undefined' &&
      !window.confirm(
        'కొత్త మాస్టర్ లేఅవుట్ మొదలుపెట్టాలా? (ప్రస్తుత పని సేవ్ చేయాలనుకుంటే ముందుగా సేవ్ చేసుకోండి)'
      )
    ) {
      return;
    }
    setTopTabMode('new-master');
    setShowSavedMastersPanel(false);
    setShowMobileUploadModal(false);
    setClippingDraft(null);
    setActiveMode('MASTER');
    setSelectedMasterId('');
    setPagesElements({});
    setCurrentPage(1);
    setSelectedElementId(null);
    setSelectedShape(null);
    setActiveTool(null);
    clearAutoDraftFromStorage();
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const handleTopPanelModeSelect = (mode) => {
    if (mode === 'new-master') {
      handleNewMasterDesign();
      return;
    }
    setTopTabMode(mode);
    if (mode === 'saved-layouts') {
      setShowMobileUploadModal(false);
      setShowSavedMastersPanel((prev) => !prev);
    } else if (mode === 'mobile-upload') {
      setShowSavedMastersPanel(false);
      setShowMobileUploadModal((prev) => !prev);
    }
  };

  const handleExportJSON = () => {
    const res = exportLayoutAsJsonFile({
      paperSize,
      pageCount,
      currentPage,
      bgColor,
      textColor,
      selectedFont,
      fontSize,
      pagesElements,
      savedMasters,
      mainLogoUrl,
      paperMeta
    });
    if (!res.ok) alert(res.error);
  };

  const handleTriggerImportJSON = () => {
    if (importFileInputRef.current) {
      importFileInputRef.current.value = '';
      importFileInputRef.current.click();
    }
  };

  const handleImportJSONFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const res = parseImportedLayoutJsonText(String(ev.target?.result || '{}'));
      if (!res.ok) {
        alert(res.error);
        return;
      }
      const parsed = res.data;
      if (parsed.paperSize) setPaperSize(parsed.paperSize);
      if (parsed.pageCount) setPageCount(Number(parsed.pageCount) || 1);
      if (parsed.currentPage) setCurrentPage(Number(parsed.currentPage) || 1);
      if (parsed.bgColor) setBgColor(parsed.bgColor);
      if (parsed.textColor) setTextColor(parsed.textColor);
      if (parsed.selectedFont) setSelectedFont(parsed.selectedFont);
      if (parsed.fontSize) setFontSize(Number(parsed.fontSize) || 9);
      if (typeof parsed.mainLogoUrl === 'string') setMainLogoUrl(parsed.mainLogoUrl);
      if (parsed.paperMeta && typeof parsed.paperMeta === 'object') {
        setPaperMeta((prev) => ({ ...prev, ...parsed.paperMeta }));
      }
      if (parsed.pagesElements && typeof parsed.pagesElements === 'object') {
        setPagesElements(parsed.pagesElements);
      }
      if (Array.isArray(parsed.savedMasters) && parsed.savedMasters.length > 0) {
        setSavedMasters((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const merged = parsed.savedMasters.filter((m) => m && !existingIds.has(m.id));
          return [...merged, ...prev];
        });
      }
      setSelectedElementId(null);
      if (isMobileView) setMobilePanel('CANVAS');
      alert('JSON డేటా విజయవంతంగా ఇంపోర్ట్ అయింది!');
    };
    reader.readAsText(file);
  };

  const handleSaveNamedMasterLayout = () => {
    const defaultName = 'మాస్టర్ లేఅవుట్ ' + (savedMasters.length + 1);
    const enteredName =
      typeof window !== 'undefined'
        ? window.prompt('ఈ మాస్టర్ లేఅవుట్‌కు ఒక పేరు పెట్టండి:', defaultName)
        : defaultName;
    if (enteredName === null) return;
    const record = createNamedMasterRecord({
      name: enteredName,
      savedMastersCount: savedMasters.length,
      paperSize,
      pageCount,
      bgColor,
      selectedFont,
      pagesElements
    });
    setSavedMasters((prev) => [record, ...prev]);
    setSelectedMasterId(record.id);
    setTopTabMode('saved-layouts');
    setShowSavedMastersPanel(true);
    alert('"' + record.name + '" పేరుతో మాస్టర్ లేఅవుట్ సేవ్ అయింది!');
  };

  const handleSelectSavedMaster = (masterObj) => {
    if (!masterObj) return;
    setSelectedMasterId(masterObj.id);
    setPaperSize(masterObj.paperSize || 'BROADSHEET');
    setPageCount(masterObj.pageCount || 1);
    setBgColor(masterObj.bgColor || '#ffffff');
    setSelectedFont(masterObj.selectedFont || 'Gidugu');
    setPagesElements(masterObj.pagesElements || {});
    setCurrentPage(1);
    setSelectedElementId(null);
    openDailyLayout(masterObj.id);
    setActiveMode('DAILY');
    setTopTabMode('saved-layouts');
    setShowSavedMastersPanel(false);
    if (isMobileView) setMobilePanel('CANVAS');
  };
  
