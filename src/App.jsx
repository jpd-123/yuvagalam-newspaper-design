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
  SAVED_MASTERS_STORAGE_KEY,
  isNewsGridType,
  calculateSingleLineFontSize,
  splitPageOneNewsAndContinuation,
  getPaperDimensionsFromSize,
  findTargetNewsGrid
} from './utils/appLayoutHelpers';
import { buildPageTwoFlowElements } from './utils/pageTwoFlowHelper';

export { isNewsGridType, calculateSingleLineFontSize } from './utils/appLayoutHelpers';

const AUTO_DRAFT_STORAGE_KEY = 'SATHVIKA_AUTO_DRAFT_V1';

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

function NewspaperStudioApp() {
  const store = typeof useMasterStore === 'function' ? useMasterStore() : {};
  const activeMode = store?.activeMode === 'DAILY' ? 'DAILY' : 'MASTER';
  const openDailyLayout = store?.openDailyLayout || (() => {});
  const setActiveMode = store?.setActiveMode || (() => {});

  const [showPdfModal, setShowPdfModal] = useState(false);
  const [paperSize, setPaperSize] = useState('BROADSHEET');
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTool, setActiveTool] = useState('POINTER');
  const [selectedShape, setSelectedShape] = useState(null);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [textColor, setTextColor] = useState('#000000');
  const [selectedFont, setSelectedFont] = useState('Gidugu');
  const [fontSize, setFontSize] = useState(12);
  const [pagesElements, setPagesElements] = useState({});
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [showMobileUploadModal, setShowMobileUploadModal] = useState(false);
  const [topTabMode, setTopTabMode] = useState('new-master');
  const [draftLoaded, setDraftLoaded] = useState(false);

  const [savedMasters, setSavedMasters] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_MASTERS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [showSavedMastersPanel, setShowSavedMastersPanel] = useState(false);
  const pageRef = useRef(null);
  const pageCardRefs = useRef({});
  const importFileInputRef = useRef(null);

  const [screenWidth, setScreenWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const isMobileView = screenWidth < 768;

  const [mobilePanel, setMobilePanel] = useState('CANVAS');
  const [zoomBoost, setZoomBoost] = useState(0);
  useEffect(() => {
    try {
      const rawDraft = localStorage.getItem(AUTO_DRAFT_STORAGE_KEY);
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft);
        if (parsed && typeof parsed === 'object') {
          if (parsed.pagesElements && typeof parsed.pagesElements === 'object') {
            setPagesElements(parsed.pagesElements);
          }
          if (parsed.paperSize) setPaperSize(parsed.paperSize);
          if (parsed.pageCount) setPageCount(Number(parsed.pageCount) || 1);
          if (parsed.currentPage) setCurrentPage(Number(parsed.currentPage) || 1);
          if (parsed.bgColor) setBgColor(parsed.bgColor);
          if (parsed.textColor) setTextColor(parsed.textColor);
          if (parsed.selectedFont) setSelectedFont(parsed.selectedFont);
          if (parsed.fontSize) setFontSize(Number(parsed.fontSize) || 12);
        }
      }
    } catch {}
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    try {
      const draftData = {
        pagesElements,
        paperSize,
        pageCount,
        currentPage,
        bgColor,
        textColor,
        selectedFont,
        fontSize,
        savedAt: Date.now()
      };
      localStorage.setItem(AUTO_DRAFT_STORAGE_KEY, JSON.stringify(draftData));
    } catch {}
  }, [
    draftLoaded,
    pagesElements,
    paperSize,
    pageCount,
    currentPage,
    bgColor,
    textColor,
    selectedFont,
    fontSize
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
    if (!isMobileView || mobilePanel !== 'CANVAS') return;
    const targetCard = pageCardRefs.current[currentPage];
    if (targetCard && typeof targetCard.scrollIntoView === 'function') {
      const timer = setTimeout(() => {
        targetCard.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [isMobileView, mobilePanel, currentPage]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_MASTERS_STORAGE_KEY, JSON.stringify(savedMasters));
    } catch {}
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
    setActiveMode('MASTER');
    setSelectedMasterId('');
    setPagesElements({});
    setCurrentPage(1);
    setSelectedElementId(null);
    setSelectedShape(null);
    setActiveTool('POINTER');
    try {
      localStorage.removeItem(AUTO_DRAFT_STORAGE_KEY);
    } catch {}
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
    try {
      const payload = {
        app: 'SATHVIKA_PUBLISHER_OFFLINE',
        exportedAt: new Date().toISOString(),
        paperSize,
        pageCount: Number(pageCount) || 1,
        currentPage,
        bgColor,
        textColor,
        selectedFont,
        fontSize,
        pagesElements,
        savedMasters
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'satvika-layout-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert('JSON ఎగుమతిలో సమస్య వచ్చింది.');
    }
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
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        if (!parsed || typeof parsed !== 'object') {
          alert('సరైన JSON ఫైల్ కాదు.');
          return;
        }
        if (parsed.paperSize) setPaperSize(parsed.paperSize);
        if (parsed.pageCount) setPageCount(Number(parsed.pageCount) || 1);
        if (parsed.currentPage) setCurrentPage(Number(parsed.currentPage) || 1);
        if (parsed.bgColor) setBgColor(parsed.bgColor);
        if (parsed.textColor) setTextColor(parsed.textColor);
        if (parsed.selectedFont) setSelectedFont(parsed.selectedFont);
        if (parsed.fontSize) setFontSize(Number(parsed.fontSize) || 12);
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
      } catch {
        alert('JSON ఫైల్ చదవడంలో లోపం జరిగింది.');
      }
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
    const finalName = (enteredName || '').trim() || defaultName;
    const record = {
      id: 'master_' + Date.now(),
      name: finalName,
      savedAt: new Date().toLocaleString('te-IN'),
      paperSize,
      pageCount: Number(pageCount) || 1,
      bgColor,
      selectedFont,
      pagesElements
    };
    setSavedMasters((prev) => [record, ...prev]);
    setSelectedMasterId(record.id);
    setTopTabMode('saved-layouts');
    setShowSavedMastersPanel(true);
    alert('"' + finalName + '" పేరుతో మాస్టర్ లేఅవుట్ సేవ్ అయింది!');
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

  const syncPageTwoFromPageOne = (nextPage1Els) => {
    const continuedItems = buildPageTwoFlowElements(nextPage1Els, rawPaperWidth);
    setPagesElements((prev) => {
      const existingPage2 = (prev[2] || []).filter(
        (el) => !el.isContinuedHeader && !el.isContinuedNews
      );
      const nextPageCount =
        continuedItems.length > 0 ? Math.max(Number(pageCount) || 1, 2) : pageCount;
      if (nextPageCount !== pageCount) setPageCount(nextPageCount);
      return {
        ...prev,
        1: nextPage1Els,
        2: [...continuedItems, ...existingPage2]
      };
    });
  };
  
