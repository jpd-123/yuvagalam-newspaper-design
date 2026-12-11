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
  const [topTabMode, setTopTabMode] = useState('new-master'); // 'new-master' | 'saved-layouts' | 'mobile-upload'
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
  const getPageElements = (pageNum) => {
    if (pageNum === 1) {
      return (pagesElements[1] || []).map((el) => {
        if (!isNewsGridType(el.type)) return el;
        const gridPt = el.fontSize || 12;
        const hasPhotoInside = (pagesElements[1] || []).some(
          (p) =>
            (p.type === 'PICTURE' || p.type === 'CIRCLE_PHOTO') &&
            p.x < el.x + el.width &&
            p.x + p.width > el.x &&
            p.y < el.y + el.height &&
            p.y + p.height > el.y
        );
        const info = splitPageOneNewsAndContinuation(
          el.text || '',
          el.width,
          el.height,
          gridPt,
          hasPhotoInside
        );
        return {
          ...el,
          fontSize: gridPt,
          text: info.hasContinuation ? info.page1Text : el.text
        };
      });
    }
    return pagesElements[pageNum] || [];
  };

  const currentCanvasElements = getPageElements(currentPage);

  const selectedElementObj =
    currentCanvasElements.find((el) => el.id === selectedElementId) || null;
  const activeDisplayFontSize =
    selectedElementObj && typeof selectedElementObj.fontSize === 'number'
      ? selectedElementObj.fontSize
      : fontSize;
  const activeDisplayFont =
    selectedElementObj && selectedElementObj.fontFamily
      ? selectedElementObj.fontFamily
      : selectedFont;

  const updateElementsOnPage = (pageNum, updaterFn) => {
    setPagesElements((prev) => {
      const nextEls = updaterFn(prev[pageNum] || []);
      if (pageNum === 1) {
        const continuedItems = buildPageTwoFlowElements(nextEls, rawPaperWidth);
        const existingPage2 = (prev[2] || []).filter(
          (el) => !el.isContinuedHeader && !el.isContinuedNews
        );
        return { ...prev, 1: nextEls, 2: [...continuedItems, ...existingPage2] };
      }
      return { ...prev, [pageNum]: nextEls };
    });
  };

  const updateElementsOnCurrentPage = (updaterFn) =>
    updateElementsOnPage(currentPage, updaterFn);

  const handleUpdateSingleElement = (elementId, patch) =>
    updateElementsOnCurrentPage((els) =>
      els.map((el) => (el.id === elementId ? { ...el, ...patch } : el))
    );

  const handleSelectElement = (id) => {
    setSelectedElementId(id);
    const found = (pagesElements[currentPage] || []).find((el) => el.id === id);
    if (found) {
      if (typeof found.fontSize === 'number') setFontSize(found.fontSize);
      if (found.fontFamily) setSelectedFont(found.fontFamily);
    }
  };

  const handleAutoPageSetup = () => {
    const pageEls = pagesElements[currentPage] || [];
    const baseBodyPt =
      paperSize === 'BROADSHEET' ? 11 : paperSize === 'A3 సైజ్' ? 10 : 11;
    let yCursor = 80;
    const colWidth = Math.max(220, rawPaperWidth - 60);
    const fittedEls = pageEls.map((el) => {
      if (!isNewsGridType(el.type)) return el;
      const w =
        el.type === 'SINGLE_COL'
          ? Math.min(colWidth, Math.max(240, el.width || 300))
          : colWidth;
      const charsPerLine = Math.max(20, Math.floor((w - 16) / (baseBodyPt * 0.78)));
      const neededLines = Math.max(5, Math.ceil((el.text || '').length / charsPerLine) + 1);
      const neededHeight = Math.min(
        Math.max(140, rawPaperHeight - yCursor - 40),
        Math.max(130, neededLines * (baseBodyPt * 1.4) + 28)
      );
      const updated = {
        ...el,
        x: 30,
        y: yCursor,
        width: w,
        height: neededHeight,
        fontSize: baseBodyPt,
        manualFontSize: true
      };
      yCursor += neededHeight + 16;
      return updated;
    });
    if (currentPage === 1) syncPageTwoFromPageOne(fittedEls);
    else setPagesElements((prev) => ({ ...prev, [currentPage]: fittedEls }));
    setFontSize(baseBodyPt);
  };

  const handleCanvasClickOnPage = (e, targetPageNum = currentPage) => {
    if (!selectedShape) return;
    const activeTargetPage = Number(targetPageNum) || currentPage || 1;
    if (activeTargetPage !== currentPage) {
      setCurrentPage(activeTargetPage);
    }
    const canvasRect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(
      24,
      Math.min(rawPaperWidth - 80, (e.clientX - canvasRect.left) / effectiveScale)
    );
    const y = Math.max(
      24,
      Math.min(rawPaperHeight - 80, (e.clientY - canvasRect.top) / effectiveScale)
    );

    const isHeadline = selectedShape === 'HEADLINE';
    const isSubHeadline = selectedShape === 'SUB_HEADLINE';
    const isPhoto = selectedShape === 'PICTURE' || selectedShape === 'CIRCLE_PHOTO';
    const isCirclePhoto = selectedShape === 'CIRCLE_PHOTO';
    const isGrid = isNewsGridType(selectedShape);
    const basePageEls = pagesElements[activeTargetPage] || [];
    const targetGrid =
      isHeadline || isSubHeadline || isPhoto
        ? findTargetNewsGrid(basePageEls, x, y)
        : null;

    let photoW = isCirclePhoto ? 110 : 130;
    let photoH = isCirclePhoto ? 110 : 105;
    let photoX = Math.max(24, Math.min(rawPaperWidth - photoW - 24, x - 50));
    let photoY = Math.max(24, Math.min(rawPaperHeight - photoH - 24, y - 40));

    if (isPhoto && targetGrid) {
      const autoW = Math.max(80, Math.min(Math.round(targetGrid.width * 0.36), 150));
      photoW = autoW;
      photoH = isCirclePhoto
        ? autoW
        : Math.max(70, Math.min(Math.round(targetGrid.height * 0.5), 130));
      photoX = Math.max(
        24,
        Math.min(rawPaperWidth - photoW - 24, targetGrid.x + Math.max(6, targetGrid.width - photoW - 8))
      );
      photoY = Math.max(24, Math.min(rawPaperHeight - photoH - 24, targetGrid.y + 6));
    }

    const gridDims =
      selectedShape === 'SINGLE_COL'
        ? [260, 200]
        : selectedShape === 'DOUBLE_COL'
          ? [420, 220]
          : selectedShape === 'L_SHAPE' || selectedShape === 'L_SHAPE_OPP'
            ? [420, 250]
            : [260, 180];

    const maxW = Math.max(160, rawPaperWidth - 48);
    const linkedWidth = targetGrid
      ? Math.min(targetGrid.width, maxW)
      : Math.min(maxW, isHeadline || isSubHeadline ? 340 : isGrid ? gridDims[0] : photoW);
    const linkedX = targetGrid
      ? Math.max(24, Math.min(rawPaperWidth - linkedWidth - 24, targetGrid.x))
      : 24;

    let nextY = targetGrid ? targetGrid.y : Math.max(75, y - 20);
    if ((isHeadline || isSubHeadline) && targetGrid) {
      const headers = basePageEls.filter(
        (el) =>
          (el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE') &&
          (el.parentRectId === targetGrid.id || Math.abs(el.x - targetGrid.x) < 25)
      );
      if (headers.length > 0) nextY = Math.max(...headers.map((h) => h.y + h.height));
    }

    const defaultText = isHeadline
      ? 'హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...'
      : isSubHeadline
        ? 'సబ్-హెడ్‌లైన్ టైప్ చేయండి...'
        : '';
    const autoSize = isHeadline
      ? calculateSingleLineFontSize(defaultText, linkedWidth, false)
      : isSubHeadline
        ? calculateSingleLineFontSize(defaultText, linkedWidth, true)
        : 12;
    const rawH =
      selectedShape === 'DIVIDER'
        ? 4
        : isPhoto
          ? photoH
          : isHeadline
            ? 42
            : isSubHeadline
              ? 32
              : gridDims[1];

    const newEl = {
      id: Date.now(),
      type: selectedShape,
      x: isPhoto ? photoX : linkedX,
      y: isPhoto ? photoY : nextY,
      width: isPhoto ? photoW : linkedWidth,
      height: Math.max(
        4,
        Math.min(Math.max(20, rawPaperHeight - 48 - (isPhoto ? photoY : nextY)), rawH)
      ),
      text: '',
      fontSize: autoSize,
      manualFontSize: isHeadline || isSubHeadline,
      fontFamily: selectedFont,
      color: textColor,
      bgColor: 'transparent',
      parentRectId: targetGrid ? targetGrid.id : null,
      singleLine: isHeadline || isSubHeadline
    };

    updateElementsOnPage(activeTargetPage, (els) => [...els, newEl]);
    setSelectedElementId(newEl.id);
    setSelectedShape(null);
    setActiveTool('POINTER');
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const tabBtnStyle = (active, activeBg) => ({
    flex: 1,
    padding: '8px 6px',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '12px',
    background: active ? activeBg : '#383838',
    color: '#fff'
  });

  const totalPages = Math.max(1, Number(pageCount) || 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden', background: '#1e1e1e' }}>
      <PanelGuard label="టాప్ బ్లాక్ బార్">
        <div
          style={{
            background: '#141414',
            color: '#fff',
            borderBottom: '2px solid #d32f2f',
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              onClick={handleNewMasterDesign}
              style={{
                flex: '1 1 auto',
                padding: '8px 10px',
                background: activeMode === 'MASTER' ? '#2e7d32' : '#2c2c2c',
                color: '#fff',
                border: '1px solid #4caf50',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '12px'
              }}
            >
              ➕ న్యూ మాస్టర్ డిజైన్
            </button>

            <button
              onClick={() => setShowSavedMastersPanel((p) => !p)}
              style={{
                flex: '1 1 auto',
                padding: '8px 10px',
                background: showSavedMastersPanel ? '#1565c0' : '#2c2c2c',
                color: '#fff',
                border: '1px solid #64b5f6',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '12px'
              }}
            >
              📂 సేవ్డ్ మాస్టర్ లేఅవుట్‌లు ({savedMasters.length})
            </button>

            <button
              onClick={() => setShowMobileUploadModal((v) => !v)}
              style={{
                flex: '1 1 auto',
                padding: '8px 10px',
                background: showMobileUploadModal ? '#b71c1c' : '#d32f2f',
                color: '#fff',
                border: '1px solid #ef9a9a',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '12px'
              }}
            >
              📱 మొబైల్ అప్లోడ్
            </button>

            <button
              onClick={handleSaveNamedMasterLayout}
              style={{
                padding: '8px 10px',
                background: '#1b5e20',
                color: '#fff',
                border: '1px solid #81c784',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '11px'
              }}
            >
              💾 మాస్టర్ సేవ్
            </button>

            <button
              onClick={() => setShowPdfModal(true)}
              style={{
                padding: '8px 10px',
                background: '#37474f',
                color: '#fff',
                border: '1px solid #90a4ae',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '11px'
              }}
            >
              📄 PDF
            </button>
          </div>
        </div>
      </PanelGuard>

      {showSavedMastersPanel && (
        <div
          style={{
            background: '#263238',
            color: '#fff',
            padding: '10px 12px',
            borderBottom: '1px solid #455a64',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '12px',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>రోజువారీ వార్తల కోసం మాస్టర్ లేఅవుట్ ఎంచుకోండి:</strong>
            <button
              onClick={() => setShowSavedMastersPanel(false)}
              style={{ background: '#455a64', color: '#fff', border: 'none', borderRadius: '3px', padding: '2px 8px', cursor: 'pointer' }}
            >
              ✕ మూసివేయి
            </button>
          </div>
          {savedMasters.length === 0 ? (
            <div style={{ color: '#cfd8dc' }}>
              ఇంకా మాస్టర్ లేఅవుట్‌లు సేవ్ చేయలేదు. ముందుగా "న్యూ మాస్టర్ డిజైన్" చేసి "మాస్టర్ సేవ్" నొక్కండి.
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {savedMasters.map((m) => (
                <button
                  key={m.id}
                  onClick={() => handleSelectSavedMaster(m)}
                  style={{
                    padding: '6px 10px',
                    background: selectedMasterId === m.id ? '#2e7d32' : '#37474f',
                    color: '#fff',
                    border: '1px solid #78909c',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  {m.name} ({m.paperSize})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {showMobileUploadModal && (
        <PanelGuard label="మొబైల్ అప్లోడ్ ఫారమ్">
          <div
            style={{
              background: '#ffffff',
              color: '#111',
              padding: '12px',
              borderBottom: '3px solid #d32f2f',
              maxHeight: '60vh',
              overflowY: 'auto',
              flexShrink: 0
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <strong style={{ color: '#d32f2f', fontSize: '14px' }}>📱 మొబైల్ వార్త అప్లోడ్</strong>
              <button
                onClick={() => setShowMobileUploadModal(false)}
                style={{ background: '#333', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 10px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                ✕ మూసివేయి
              </button>
            </div>
            <MobileToolbar
              onUploadClick={() => {
                setShowMobileUploadModal(false);
                if (isMobileView) setMobilePanel('CANVAS');
              }}
            />
          </div>
        </PanelGuard>
      )}

      {isMobileView && (
        <div
          style={{
            background: '#181818',
            padding: '8px 10px',
            borderBottom: '1px solid #333',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              onClick={() => setMobilePanel('CANVAS')}
              style={tabBtnStyle(mobilePanel === 'CANVAS', '#2e7d32')}
            >
              📄 వైట్ పేపర్ వ్యూ
            </button>
            <button
              onClick={() => setMobilePanel('TOOLS')}
              style={tabBtnStyle(mobilePanel === 'TOOLS', '#1976d2')}
            >
              🛠 టూల్ & గ్రిడ్స్
            </button>
            <button
              onClick={() => setMobilePanel('STYLE')}
              style={tabBtnStyle(mobilePanel === 'STYLE', '#8e24aa')}
            >
              🎨 ఫాంట్ & కలర్స్
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: '#ddd',
              fontSize: '12px'
            }}
          >
            <span>
              మోడ్: <strong>{activeMode === 'MASTER' ? 'మాస్టర్' : 'డైలీ'}</strong> | పేజీ: <strong>{currentPage}</strong> | {paperSize}
            </span>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <button
                onClick={() => setZoomBoost((z) => Math.max(-0.5, +(z - 0.15).toFixed(2)))}
                style={{ padding: '3px 9px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                -
              </button>
              <span>{Math.round(effectiveScale * 100)}%</span>
              <button
                onClick={() => setZoomBoost((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
                style={{ padding: '3px 9px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                +
              </button>
              <button
                onClick={() => setZoomBoost(0)}
                style={{ padding: '3px 8px', background: '#1976d2', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                Fit
              </button>
            </div>
          </div>
        </div>
      )}
          return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden', background: '#1e1e1e' }}>
      <input
        ref={importFileInputRef}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={handleImportJSONFileChange}
      />

      <PanelGuard label="టాప్ ప్యానెల్">
        <TopPanel
          activeMode={topTabMode}
          onSelectMode={handleTopPanelModeSelect}
          savedLayoutsCount={savedMasters.length}
          isMobileView={isMobileView}
          activeMobileSection={activeMobileSection}
          onSelectMobileSection={(sec) => {
            if (sec === 'white-paper') setMobilePanel('CANVAS');
            else if (sec === 'tools-grids') setMobilePanel('TOOLS');
            else if (sec === 'right-panel') setMobilePanel('STYLE');
          }}
          renderMobileRightPanelContent={renderRightStylePanelContent}
          onExportJSON={handleExportJSON}
          onImportJSON={handleTriggerImportJSON}
        />
      </PanelGuard>

      <div
        style={{
          background: '#1c1c1c',
          color: '#ddd',
          padding: '5px 10px',
          borderBottom: '1px solid #333',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          fontSize: '11px',
          flexShrink: 0
        }}
      >
        <span>
          మోడ్: <strong>{activeMode === 'MASTER' ? 'మాస్టర్' : 'డైలీ'}</strong> | పేజీ: <strong>{currentPage}/{totalPages}</strong> | {paperSize}
        </span>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleSaveNamedMasterLayout}
            style={{
              padding: '4px 8px',
              background: '#1b5e20',
              color: '#fff',
              border: '1px solid #81c784',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            💾 మాస్టర్ సేవ్
          </button>
          <button
            type="button"
            onClick={() => setShowPdfModal(true)}
            style={{
              padding: '4px 8px',
              background: '#37474f',
              color: '#fff',
              border: '1px solid #90a4ae',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            📄 PDF
          </button>
          {isMobileView && (
            <>
              <button
                type="button"
                onClick={() => setZoomBoost((z) => Math.max(-0.5, +(z - 0.15).toFixed(2)))}
                style={{ padding: '3px 8px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                -
              </button>
              <span>{Math.round(effectiveScale * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoomBoost((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
                style={{ padding: '3px 8px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setZoomBoost(0)}
                style={{ padding: '3px 7px', background: '#1976d2', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                Fit
              </button>
            </>
          )}
        </div>
      </div>

      {showSavedMastersPanel && (
        <div
          style={{
            background: '#263238',
            color: '#fff',
            padding: '10px 12px',
            borderBottom: '1px solid #455a64',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '12px',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <strong>రోజువారీ వార్తల కోసం మాస్టర్ లేఅవుట్ ఎంచుకోండి:</strong>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={handleExportJSON}
                style={{ background: '#1565c0', color: '#fff', border: 'none', borderRadius: '3px', padding: '3px 8px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                ⬇ Export JSON
              </button>
              <button
                type="button"
                onClick={handleTriggerImportJSON}
                style={{ background: '#2e7d32', color: '#fff', border: 'none', borderRadius: '3px', padding: '3px 8px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                ⬆ Import JSON
              </button>
              <button
                type="button"
                onClick={() => setShowSavedMastersPanel(false)}
                style={{ background: '#455a64', color: '#fff', border: 'none', borderRadius: '3px', padding: '3px 8px', cursor: 'pointer' }}
              >
                ✕ మూసివేయి
              </button>
            </div>
          </div>
          {savedMasters.length === 0 ? (
            <div style={{ color: '#cfd8dc' }}>
              ఇంకా మాస్టర్ లేఅవుట్‌లు సేవ్ చేయలేదు. ముందుగా "న్యూస్ మాస్టర్ డిజైన్" చేసి "మాస్టర్ సేవ్" నొక్కండి.
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {savedMasters.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => handleSelectSavedMaster(m)}
                  style={{
                    padding: '6px 10px',
                    background: selectedMasterId === m.id ? '#2e7d32' : '#37474f',
                    color: '#fff',
                    border: '1px solid #78909c',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  {m.name} ({m.paperSize})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {showMobileUploadModal && (
        <PanelGuard label="మొబైల్ అప్లోడ్ ఫారమ్">
          <div
            style={{
              background: '#ffffff',
              color: '#111',
              padding: '12px',
              borderBottom: '3px solid #d32f2f',
              maxHeight: '60vh',
              overflowY: 'auto',
              flexShrink: 0
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <strong style={{ color: '#d32f2f', fontSize: '14px' }}>📱 మొబైల్ వార్త అప్లోడ్</strong>
              <button
                type="button"
                onClick={() => setShowMobileUploadModal(false)}
                style={{ background: '#333', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 10px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                ✕ మూసివేయి
              </button>
            </div>
            <MobileToolbar
              onUploadClick={() => {
                setShowMobileUploadModal(false);
                if (isMobileView) setMobilePanel('CANVAS');
              }}
            />
          </div>
        </PanelGuard>
      )}

      <div
        style={{
          display: 'flex',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          flexDirection: isMobileView ? 'column' : 'row'
        }}
      >
        {(!isMobileView || mobilePanel === 'TOOLS') && (
          <PanelGuard label="లెఫ్ట్ సైడ్ ప్యానెల్">
            <div style={{ height: isMobileView ? '100%' : 'auto', overflowY: 'auto' }}>
              <LeftToolPanel
                activeTool={activeTool}
                selectedShape={selectedShape}
                selectedElement={selectedElementObj}
                onSelectTool={setActiveTool}
                onSelectShape={setSelectedShape}
                onClearSelection={() => setSelectedElementId(null)}
                onUpdateSelectedElement={(patch) =>
                  selectedElementId && handleUpdateSingleElement(selectedElementId, patch)
                }
                onPageSizeChange={setPaperSize}
                onPageCountChange={setPageCount}
                onAutoPageSetup={handleAutoPageSetup}
                onMirrorGridSetupFromPageTwo={handleMirrorGridSetupFromPageTwo}
              />
            </div>
          </PanelGuard>
        )}

        {(!isMobileView || mobilePanel === 'CANVAS') && (
          <div
            ref={pageRef}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 0,
              overflow: 'auto',
              WebkitOverflowScrolling: 'touch',
              background: '#3a3a3a',
              padding: '4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px'
            }}
          >
            {[...Array(totalPages)].map((_, idx) => {
              const pNum = idx + 1;
              const pEls = getPageElements(pNum);
              return (
                <div
                  key={pNum}
                  ref={(node) => {
                    pageCardRefs.current[pNum] = node;
                  }}
                  onMouseDown={() => setCurrentPage(pNum)}
                  onTouchStart={() => setCurrentPage(pNum)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1px',
                    width: 'fit-content',
                    minWidth: '100%'
                  }}
                >
                  <div
                    style={{
                      color: currentPage === pNum ? '#ffcc80' : '#bbb',
                      fontSize: '11px',
                      fontWeight: 'bold',
                      paddingLeft: '4px',
                      lineHeight: '1.2'
                    }}
                  >
                    పేజీ {pNum} {currentPage === pNum ? '(యాక్టివ్)' : ''}
                  </div>
                  <PanelGuard label={'పేజీ ' + pNum + ' కాన్వాస్'}>
                    <PageCanvas
                      pageNumber={pNum}
                      bgColor={bgColor}
                      selectedFont={selectedFont}
                      dimensions={dimensions}
                      scale={effectiveScale}
                      onCanvasClick={(e) => handleCanvasClickOnPage(e, pNum)}
                      canvasElements={pEls}
                      onUpdateElement={(elId, patch) => {
                        setCurrentPage(pNum);
                        updateElementsOnPage(pNum, (els) =>
                          els.map((el) => (el.id === elId ? { ...el, ...patch } : el))
                        );
                      }}
                      onDeleteElement={(id) => {
                        updateElementsOnPage(pNum, (els) => els.filter((el) => el.id !== id));
                        if (selectedElementId === id) setSelectedElementId(null);
                      }}
                      selectedElementId={selectedElementId}
                      onSelectElement={(id) => {
                        setCurrentPage(pNum);
                        handleSelectElement(id);
                      }}
                      fontSize={pNum === currentPage ? activeDisplayFontSize : fontSize}
                      isMasterDesignMode={activeMode === 'MASTER'}
                      activeTool={activeTool}
                      selectedShape={selectedShape}
                      onClearShape={() => setSelectedShape(null)}
                      isMobileView={isMobileView}
                    />
                  </PanelGuard>
                </div>
              );
            })}
          </div>
        )}

        {!isMobileView && (
          <PanelGuard label="రైట్ స్టైల్ ప్యానెల్">
            <div style={{ overflowY: 'auto' }}>
              {renderRightStylePanelContent()}
            </div>
          </PanelGuard>
        )}
      </div>

      <PanelGuard label="బాటమ్ స్టైల్ ప్యానెల్">
        <div style={{ flexShrink: 0, zIndex: 10 }}>
          <BottomStyleBar
            activeTool={activeTool}
            selectedElementId={selectedElementId}
            onBoldStyle={(v) => {
              if (selectedElementId) handleUpdateSingleElement(selectedElementId, { boldStyle: v });
              window.dispatchEvent(
                new CustomEvent('SATHVIKA_APPLY_FORMAT', {
                  detail: { kind: 'BOLD', value: v, targetId: selectedElementId }
                })
              );
            }}
            onUnderline={() => {
              if (selectedElementId)
                handleUpdateSingleElement(selectedElementId, {
                  underline: !selectedElementObj?.underline
                });
              window.dispatchEvent(
                new CustomEvent('SATHVIKA_APPLY_FORMAT', {
                  detail: { kind: 'UNDERLINE', targetId: selectedElementId }
                })
              );
            }}
            onAlign={(a) => {
              if (selectedElementId)
                handleUpdateSingleElement(selectedElementId, {
                  textAlign:
                    a === 'justifyCenter' ? 'center' : a === 'justifyRight' ? 'right' : 'left'
                });
            }}
          />
        </div>
      </PanelGuard>

      {showPdfModal && (
        <PanelGuard label="PDF మోడల్">
          <ExportPdfModal
            onClose={() => setShowPdfModal(false)}
            pagesElements={pagesElements}
            paperSize={paperSize}
            bgColor={bgColor}
            selectedFont={selectedFont}
          />
        </PanelGuard>
      )}
    </div>
  );
}

export default function App() {
  return (
    <PanelGuard label="మెయిన్ యాప్">
      <NewspaperStudioApp />
    </PanelGuard>
  );
                        }
      
