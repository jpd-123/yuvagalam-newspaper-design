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
  const [isGridSelectionLocked, setIsGridSelectionLocked] = useState(false);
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
  const totalPages = Math.max(1, Number(pageCount) || 1);

  const handleJumpToPage = (targetPage) => {
    const nextP = Math.max(1, Math.min(totalPages, Number(targetPage) || 1));
    setCurrentPage(nextP);
    if (isMobileView) setMobilePanel('CANVAS');
    setTimeout(() => {
      const card = pageCardRefs.current[nextP];
      if (card && typeof card.scrollIntoView === 'function') {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  const handleScrollCanvasBy = (deltaY) => {
    if (isMobileView) setMobilePanel('CANVAS');
    setTimeout(() => {
      if (pageRef.current) {
        pageRef.current.scrollBy({ top: deltaY, behavior: 'smooth' });
      }
    }, 40);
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

  const handleMirrorGridSetupFromPageTwo = (opts = {}) => {
    const activeSize = opts.paperSize || paperSize || 'BROADSHEET';
    const targetCount = Math.max(2, Number(opts.pageCount || pageCount) || 2);
    const dims = getPaperDimensionsFromSize(activeSize);
    const pWidth = parseInt(dims.width, 10) || 820;
    const pHeight = parseInt(dims.minHeight, 10) || 1160;

    const marginX = 24;
    const topStartY = 64;
    const colGap = 16;
    const rowGap = 16;
    const usableW = Math.max(260, pWidth - marginX * 2);
    const bodyPt = activeSize === 'BROADSHEET' ? 11 : activeSize === 'A3 సైజ్' ? 10 : 11;

    setPagesElements((prev) => {
      const nextPages = { ...prev };
      if (!nextPages[1]) nextPages[1] = [];

      for (let pNum = 2; pNum <= targetCount; pNum++) {
        const isEvenPage = pNum % 2 === 0;
        const leftRatio = isEvenPage ? 0.38 : 0.62;

        const leftW = Math.max(120, Math.floor((usableW - colGap) * leftRatio));
        const rightW = Math.max(120, usableW - colGap - leftW);
        const leftX = marginX;
        const rightX = leftX + leftW + colGap;

        const existingPageEls = Array.isArray(prev[pNum]) ? prev[pNum] : [];
        const nonGridEls = existingPageEls.filter((el) => !isNewsGridType(el.type));
        const existingGrids = existingPageEls.filter((el) => isNewsGridType(el.type));

        const rowsCount = 3;
        const availH = Math.max(360, pHeight - topStartY - 36 - rowGap * (rowsCount - 1));
        const rowH = Math.max(115, Math.floor(availH / rowsCount));

        const generatedGrids = [];
        let gridIndex = 0;

        for (let r = 0; r < rowsCount; r++) {
          const rowY = topStartY + r * (rowH + rowGap);

          const leftExisting = existingGrids[gridIndex];
          generatedGrids.push({
            id: leftExisting ? leftExisting.id : 'p' + pNum + '_g_' + Date.now() + '_' + gridIndex,
            type: leftExisting && leftExisting.type ? leftExisting.type : 'SINGLE_COL',
            x: leftX,
            y: rowY,
            width: leftW,
            height: rowH,
            text: leftExisting ? leftExisting.text || '' : '',
            fontSize: leftExisting ? leftExisting.fontSize || bodyPt : bodyPt,
            manualFontSize: true,
            fontFamily: leftExisting ? leftExisting.fontFamily || selectedFont : selectedFont,
            color: leftExisting ? leftExisting.color || textColor : textColor,
            bgColor: leftExisting ? leftExisting.bgColor || 'transparent' : 'transparent',
            textAlign: 'justify'
          });
          gridIndex++;

          const rightExisting = existingGrids[gridIndex];
          generatedGrids.push({
            id: rightExisting ? rightExisting.id : 'p' + pNum + '_g_' + Date.now() + '_' + gridIndex,
            type: rightExisting && rightExisting.type ? rightExisting.type : 'DOUBLE_COL',
            x: rightX,
            y: rowY,
            width: rightW,
            height: rowH,
            text: rightExisting ? rightExisting.text || '' : '',
            fontSize: rightExisting ? rightExisting.fontSize || bodyPt : bodyPt,
            manualFontSize: true,
            fontFamily: rightExisting ? rightExisting.fontFamily || selectedFont : selectedFont,
            color: rightExisting ? rightExisting.color || textColor : textColor,
            bgColor: rightExisting ? rightExisting.bgColor || 'transparent' : 'transparent',
            textAlign: 'justify'
          });
          gridIndex++;
        }

        nextPages[pNum] = [...generatedGrids, ...nonGridEls];
      }

      return nextPages;
    });

    if (Number(pageCount) < targetCount) {
      setPageCount(targetCount);
    }
    if (currentPage === 1) {
      setCurrentPage(2);
    }
    setFontSize(bodyPt);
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
    if (isGridSelectionLocked) return;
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
  
