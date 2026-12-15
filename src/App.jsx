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
  getPaperDimensionsFromSize,
  findTargetNewsGrid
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

  const handleApplyHeaderAndFooterBars = () => {
    const targetTotal = Math.max(1, Number(pageCount) || 1);
    const marginX = 20;
    const fullW = Math.max(280, rawPaperWidth - marginX * 2);
    const volStr = paperMeta.volume || 'సంపుటి:02';
    const issueStr = paperMeta.issue || 'సంచిక:307';
    const dateStr = paperMeta.dateText || 'మంగళవారం 15 డిసెంబర్ 2026';
    const priceStr = paperMeta.priceText || 'వెల:2';
    const secStr = paperMeta.sectionLabel || 'జనరల్ వార్తలు';

    setPagesElements((prev) => {
      const nextPages = { ...prev };
      for (let pNum = 1; pNum <= targetTotal; pNum++) {
        const existing = Array.isArray(prev[pNum]) ? prev[pNum] : [];
        const filtered = existing.filter(
          (el) => !el.isAutoMasthead && !el.isAutoTopStrip && !el.isAutoBottomBar
        );
        const added = [];
        const stamp = `${Date.now()}_p${pNum}`;

        if (pNum === 1) {
          if (mainLogoUrl) {
            added.push({
              id: `${stamp}_logo`,
              type: 'PICTURE',
              x: marginX + 110,
              y: 12,
              width: Math.max(180, fullW - 220),
              height: 76,
              imageUrl: mainLogoUrl,
              isAutoMasthead: true
            });
          } else {
            added.push({
              id: `${stamp}_logo_space`,
              type: 'HEADLINE',
              x: marginX + 110,
              y: 14,
              width: Math.max(180, fullW - 220),
              height: 70,
              text: 'పత్రిక మెయిన్ లోగో (ఇక్కడ అప్లోడ్ చేయండి)',
              fontSize: 16,
              manualFontSize: true,
              fontFamily: selectedFont,
              color: '#b71c1c',
              bgColor: '#fffde7',
              textAlign: 'center',
              isAutoMasthead: true
            });
          }

          added.push({
            id: `${stamp}_strip1`,
            type: 'SUB_HEADLINE',
            x: marginX,
            y: 94,
            width: fullW,
            height: 26,
            text: `${volStr}   ${issueStr}   ${dateStr}   పేజీలు:${targetTotal}   ${priceStr}`,
            fontSize: 10,
            manualFontSize: true,
            fontFamily: selectedFont,
            boldStyle: 'EXTRA_BOLD',
            color: '#000000',
            bgColor: '#e3f2fd',
            textAlign: 'center',
            singleLine: true,
            isAutoTopStrip: true
          });
        } else {
          added.push({
            id: `${stamp}_strip2`,
            type: 'SUB_HEADLINE',
            x: marginX,
            y: 14,
            width: fullW,
            height: 26,
            text: `${pNum}   యువగళం   ${dateStr}   ${secStr}`,
            fontSize: 10,
            manualFontSize: true,
            fontFamily: selectedFont,
            boldStyle: 'EXTRA_BOLD',
            color: '#ffffff',
            bgColor: '#0d47a1',
            textAlign: 'center',
            singleLine: true,
            isAutoTopStrip: true
          });
        }

        added.push({
          id: `${stamp}_footer`,
          type: 'SUB_HEADLINE',
          x: marginX,
          y: Math.max(120, rawPaperHeight - 30),
          width: fullW,
          height: 22,
          text: '🔵  🩷  🟡  ⚫   ───   🔵  🩷  🟡  ⚫',
          fontSize: 11,
          manualFontSize: true,
          fontFamily: selectedFont,
          boldStyle: 'EXTRA_BOLD',
          color: '#111111',
          bgColor: 'transparent',
          textAlign: 'center',
          singleLine: true,
          isAutoBottomBar: true
        });

        nextPages[pNum] = [...added, ...filtered];
      }
      return nextPages;
    });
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
    const bodyPt = activeSize === 'BROADSHEET' ? 9 : activeSize === 'A3 సైజ్' ? 9.5 : 9;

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
    setFontSize(bodyPt);
  };

  const getPageElements = (pageNum) => {
    const rawEls = pagesElements[pageNum] || [];
    const adjustedEls = rawEls.map((el) => {
      if (el.type === 'SUB_HEADLINE' && !el.singleLine) {
        const pt = el.fontSize || 14;
        const dynamicH = computeSubHeadlineHeight(el.text || '', el.width || 300, pt);
        return {
          ...el,
          height: dynamicH,
          hasTextShadow: el.hasTextShadow !== false
        };
      }
      if (el.type === 'HEADLINE') {
        return {
          ...el,
          hasTextShadow: el.hasTextShadow !== false
        };
      }
      return el;
    });

    if (pageNum === 1) {
      const mastheadEl = adjustedEls.find((el) => el.isAutoMasthead);
      const dynamicStripY = mastheadEl
        ? (mastheadEl.y || 12) + (mastheadEl.height || 76) + 6
        : 94;

      return adjustedEls.map((el) => {
        if (el.isAutoTopStrip) {
          return { ...el, y: dynamicStripY };
        }
        if (!isNewsGridType(el.type)) return el;
        const gridPt = el.fontSize || 9;
        const hasPhotoInside = adjustedEls.some(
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
    return adjustedEls;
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
    updateElementsOnCurrentPage((els) => {
      const updatedEls = els.map((el) => {
        if (el.id !== elementId) return el;
        const merged = { ...el, ...patch };
        if (merged.type === 'SUB_HEADLINE' && !merged.singleLine) {
          merged.height = computeSubHeadlineHeight(
            merged.text || '',
            merged.width || 300,
            merged.fontSize || 14
          );
        }
        return merged;
      });

      const changedMasthead = updatedEls.find(
        (item) => item.id === elementId && item.isAutoMasthead
      );
      if (changedMasthead) {
        const nextStripY = (changedMasthead.y || 12) + (changedMasthead.height || 76) + 6;
        return updatedEls.map((item) =>
          item.isAutoTopStrip ? { ...item, y: nextStripY } : item
        );
      }
      return updatedEls;
    });

  const handleSelectElement = (id) => {
    setSelectedElementId(id);
    if (!activeTool && !selectedShape) setActiveTool('POINTER');
    const found = (pagesElements[currentPage] || []).find((el) => el.id === id);
    if (found) {
      if (typeof found.fontSize === 'number') setFontSize(found.fontSize);
      if (found.fontFamily) setSelectedFont(found.fontFamily);
    }
  };
  
  const handleAutoPageSetup = () => {
    const pageEls = pagesElements[currentPage] || [];
    const baseBodyPt = paperSize === 'BROADSHEET' ? 9 : paperSize === 'A3 సైజ్' ? 9.5 : 9;
    let yCursor = currentPage === 1 ? 128 : 46;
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
        Math.max(130, rawPaperHeight - yCursor - 52),
        Math.max(120, neededLines * (baseBodyPt * 1.4) + 26)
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

  const placeQuickNewsPayloadOnCurrentPage = (detail) => {
    if (!detail) return;

    const targetPage = Number(currentPage) || 1;
    const chosenGridType = detail.gridType || 'SINGLE_COL';
    const chosenFont = detail.fontFamily || selectedFont || 'Gidugu';
    const chosenColor = detail.fontColor || textColor || '#000000';
    const chosenBold = detail.boldStyle || 'EXTRA_BOLD';
    const chosenNewsBg = detail.newsBgColor || 'transparent';
    const chosenFontBg = detail.fontBgColor || 'transparent';
    const photoShape = detail.photoShape === 'CIRCLE' ? 'CIRCLE_PHOTO' : 'PICTURE';
    const photos = Array.isArray(detail.photos) ? detail.photos : [];
    const bodyPt = paperSize === 'BROADSHEET' ? 9 : paperSize === 'A3 సైజ్' ? 9.5 : 9;

    setPagesElements((prev) => {
      const existingEls = Array.isArray(prev[targetPage]) ? [...prev[targetPage]] : [];
      const grids = existingEls.filter((item) => isNewsGridType(item.type));

      let targetGrid =
        grids.find((g) => !g.text || !g.text.trim()) ||
        grids.find((g) => g.type === chosenGridType) ||
        grids[0] ||
        null;

      const baseStamp = Date.now();
      let gridId = targetGrid?.id;
      let gridX = targetGrid?.x ?? 28;
      let gridY = targetGrid?.y ?? (targetPage === 1 ? 132 : 48);
      let gridW =
        targetGrid?.width ??
        (chosenGridType === 'SINGLE_COL'
          ? Math.min(300, Math.max(200, rawPaperWidth - 80))
          : Math.min(480, Math.max(320, rawPaperWidth - 60)));
      let gridH =
        targetGrid?.height ??
        Math.max(190, computeSubHeadlineHeight(detail.bodyText || '', gridW, bodyPt) + 90);

      const nextEls = existingEls.map((item) => {
        if (targetGrid && item.id === targetGrid.id) {
          return {
            ...item,
            type: chosenGridType,
            width: gridW,
            height: gridH,
            text: detail.bodyText || item.text || '',
            fontFamily: chosenFont,
            color: chosenColor,
            bgColor: chosenNewsBg,
            fontSize: bodyPt,
            manualFontSize: true,
            textAlign: 'justify'
          };
        }
        return item;
      });

      if (!targetGrid) {
        gridId = `quick_g_${baseStamp}`;
        nextEls.push({
          id: gridId,
          type: chosenGridType,
          x: gridX,
          y: gridY,
          width: gridW,
          height: gridH,
          text: detail.bodyText || '',
          fontFamily: chosenFont,
          color: chosenColor,
          bgColor: chosenNewsBg,
          fontSize: bodyPt,
          manualFontSize: true,
          textAlign: 'justify'
        });
      }

      let cursorY = gridY + 4;
      const innerX = Math.max(22, gridX + 6);
      const innerW = Math.max(120, gridW - 12);

      if (detail.headline) {
        const hlPt = Math.max(
          14,
          Math.min(22, calculateSingleLineFontSize(detail.headline, innerW, false))
        );
        nextEls.push({
          id: `${baseStamp}_hl`,
          type: 'HEADLINE',
          x: innerX,
          y: cursorY,
          width: innerW,
          height: 40,
          text: detail.headline,
          fontSize: hlPt,
          manualFontSize: true,
          fontFamily: chosenFont,
          boldStyle: chosenBold,
          color: chosenColor,
          bgColor: chosenFontBg,
          textShadow: '1px 1px 2px rgba(0, 0, 0, 0.38), 0 0 1px rgba(0, 0, 0, 0.28)',
          hasTextShadow: true,
          parentRectId: gridId,
          singleLine: true
        });
        cursorY += 44;
      }

      if (detail.subHeadline) {
        const shPt = Math.max(
          12,
          Math.min(16, calculateSingleLineFontSize(detail.subHeadline, innerW, true))
        );
        const shH = computeSubHeadlineHeight(detail.subHeadline, innerW, shPt);
        nextEls.push({
          id: `${baseStamp}_sh`,
          type: 'SUB_HEADLINE',
          x: innerX,
          y: cursorY,
          width: innerW,
          height: shH,
          text: detail.subHeadline,
          fontSize: shPt,
          manualFontSize: true,
          fontFamily: chosenFont,
          boldStyle: 'MEDIUM_BOLD',
          color: chosenColor,
          bgColor: chosenFontBg,
          textShadow: '0 1px 1.5px rgba(0, 0, 0, 0.32)',
          hasTextShadow: true,
          parentRectId: gridId,
          singleLine: false
        });
        cursorY += shH + 4;
      }

      if (detail.dateLine) {
        nextEls.push({
          id: `${baseStamp}_dt`,
          type: 'DATE_LINE',
          x: innerX,
          y: cursorY,
          width: Math.min(innerW, 180),
          height: 24,
          text: detail.dateLine,
          fontSize: 10,
          manualFontSize: true,
          fontFamily: chosenFont,
          color: chosenColor,
          bgColor: 'transparent',
          parentRectId: gridId,
          singleLine: true
        });
        cursorY += 26;
      }

      if (photos.length > 0) {
        const pW = Math.max(
          76,
          Math.min(130, Math.floor((innerW - (photos.length - 1) * 6) / Math.min(3, photos.length)))
        );
        const pH =
          photoShape === 'CIRCLE_PHOTO'
            ? pW
            : Math.max(68, Math.min(115, Math.round(pW * 0.8)));
        photos.slice(0, 3).forEach((photoObj, idx) => {
          const px = Math.min(rawPaperWidth - pW - 22, innerX + idx * (pW + 6));
          const py = Math.min(rawPaperHeight - pH - 22, Math.max(cursorY + 2, gridY + 8));
          nextEls.push({
            id: `${baseStamp}_img_${idx}`,
            type: photoShape,
            x: px,
            y: py,
            width: pW,
            height: pH,
            imageUrl: photoObj.url,
            parentRectId: gridId
          });
        });
      }

      if (targetPage === 1) {
        const continuedItems = buildPageTwoFlowElements(nextEls, rawPaperWidth);
        const existingPage2 = (prev[2] || []).filter(
          (el) => !el.isContinuedHeader && !el.isContinuedNews
        );
        return { ...prev, 1: nextEls, 2: [...continuedItems, ...existingPage2] };
      }
      return { ...prev, [targetPage]: nextEls };
    });

    setClippingDraft(null);
    setSelectedElementId(null);
    if (isMobileView) setMobilePanel('CANVAS');
  };
      
  useEffect(() => {
    const handleQuickNewsEvent = (e) => {
      placeQuickNewsPayloadOnCurrentPage(e?.detail);
    };

    const handleOpenClipEvent = (e) => {
      if (!isMobileView) {
        if (e?.detail) placeQuickNewsPayloadOnCurrentPage(e.detail);
        return;
      }
      if (e?.detail) {
        setClippingDraft({
          headline: e.detail.headline || '',
          subHeadline: e.detail.subHeadline || '',
          dateLine: e.detail.dateLine || new Date().toLocaleDateString('te-IN'),
          bodyText: e.detail.bodyText || '',
          photos: Array.isArray(e.detail.photos) ? e.detail.photos : [],
          photoShape: e.detail.photoShape || 'SQUARE',
          gridType: e.detail.gridType || 'SINGLE_COL',
          fontFamily: e.detail.fontFamily || selectedFont,
          boldStyle: e.detail.boldStyle || 'EXTRA_BOLD',
          fontColor: e.detail.fontColor || '#000000',
          fontBgColor: e.detail.fontBgColor || 'transparent',
          newsBgColor: e.detail.newsBgColor || 'transparent'
        });
      }
    };

    window.addEventListener('SATHVIKA_QUICK_NEWS_PLACE', handleQuickNewsEvent);
    window.addEventListener('SATHVIKA_OPEN_CLIPPING_MODE', handleOpenClipEvent);
    return () => {
      window.removeEventListener('SATHVIKA_QUICK_NEWS_PLACE', handleQuickNewsEvent);
      window.removeEventListener('SATHVIKA_OPEN_CLIPPING_MODE', handleOpenClipEvent);
    };
  });

  const handleSelectShapeWithContext = (shapeName) => {
    setSelectedShape(shapeName);
    if (!shapeName) {
      setActiveTool('POINTER');
      return;
    }
    setActiveTool('SHAPE');
    if (isMobileView) setMobilePanel('CANVAS');
    if (selectedElementId && isNewsGridType(shapeName)) {
      updateElementsOnCurrentPage((els) =>
        els.map((el) => {
          if (el.id !== selectedElementId) return el;
          const nextWidth =
            shapeName === 'SINGLE_COL' ? Math.min(300, el.width || 300) : Math.max(380, el.width || 440);
          return { ...el, type: shapeName, width: nextWidth };
        })
      );
    }
  };

  const handleCanvasClickOnPage = (e, targetPageNum = currentPage) => {
    const activePage = Number(targetPageNum) || 1;
    if (currentPage !== activePage) setCurrentPage(activePage);
    if (selectedShape) {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = Math.max(20, Math.round((e.clientX - rect.left) / effectiveScale));
      const clickY = Math.max(20, Math.round((e.clientY - rect.top) / effectiveScale));
      const newId = 'el_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const bodyPt = paperSize === 'BROADSHEET' ? 9 : paperSize === 'A3 సైజ్' ? 9.5 : 9;
      let newEl = null;

      if (selectedShape === 'HEADLINE') {
        newEl = {
          id: newId,
          type: 'HEADLINE',
          x: clickX,
          y: clickY,
          width: 360,
          height: 44,
          text: 'ముఖ్య వార్త హెడ్‌లైన్',
          fontSize: 18,
          manualFontSize: true,
          fontFamily: selectedFont,
          boldStyle: 'EXTRA_BOLD',
          color: textColor,
          bgColor: 'transparent',
          textShadow: '1px 1px 2px rgba(0, 0, 0, 0.38)',
          hasTextShadow: true,
          singleLine: true
        };
      } else if (selectedShape === 'SUB_HEADLINE') {
        newEl = {
          id: newId,
          type: 'SUB_HEADLINE',
          x: clickX,
          y: clickY,
          width: 340,
          height: 36,
          text: 'సబ్ హెడ్‌లైన్ వివరాలు',
          fontSize: 13,
          manualFontSize: true,
          fontFamily: selectedFont,
          boldStyle: 'MEDIUM_BOLD',
          color: textColor,
          bgColor: 'transparent',
          textShadow: '0 1px 1.5px rgba(0, 0, 0, 0.32)',
          hasTextShadow: true,
          singleLine: false
        };
      } else if (selectedShape === 'DATE_LINE') {
        newEl = {
          id: newId,
          type: 'DATE_LINE',
          x: clickX,
          y: clickY,
          width: 180,
          height: 24,
          text: paperMeta.dateText || '15/12/2026',
          fontSize: 10,
          manualFontSize: true,
          fontFamily: selectedFont,
          color: textColor,
          bgColor: 'transparent',
          singleLine: true
        };
      } else if (selectedShape === 'PICTURE' || selectedShape === 'CIRCLE_PHOTO') {
        newEl = {
          id: newId,
          type: selectedShape,
          x: clickX,
          y: clickY,
          width: selectedShape === 'CIRCLE_PHOTO' ? 110 : 150,
          height: selectedShape === 'CIRCLE_PHOTO' ? 110 : 115,
          imageUrl: ''
        };
      } else if (selectedShape === 'DIVIDER') {
        newEl = {
          id: newId,
          type: 'DIVIDER',
          x: clickX,
          y: clickY,
          width: 320,
          height: 4,
          color: '#333333'
        };
      } else if (isNewsGridType(selectedShape)) {
        newEl = {
          id: newId,
          type: selectedShape,
          x: clickX,
          y: clickY,
          width: selectedShape === 'SINGLE_COL' ? 280 : 440,
          height: 210,
          text: '',
          fontSize: bodyPt,
          manualFontSize: true,
          fontFamily: selectedFont,
          color: textColor,
          bgColor: 'transparent',
          textAlign: 'justify'
        };
      }

      if (newEl) {
        updateElementsOnPage(activePage, (els) => [...els, newEl]);
        setSelectedElementId(newId);
      }
      setSelectedShape(null);
      setActiveTool('POINTER');
      return;
    }

    if (activeTool === 'TEXT') {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = Math.max(20, Math.round((e.clientX - rect.left) / effectiveScale));
      const clickY = Math.max(20, Math.round((e.clientY - rect.top) / effectiveScale));
      const newId = 'txt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const textEl = {
        id: newId,
        type: 'TEXT',
        x: clickX,
        y: clickY,
        width: 260,
        height: 48,
        text: 'ఇక్కడ టెక్స్ట్ రాయండి',
        fontSize: fontSize || 12,
        manualFontSize: true,
        fontFamily: selectedFont,
        color: textColor,
        bgColor: 'transparent',
        textAlign: 'left'
      };
      updateElementsOnPage(activePage, (els) => [...els, textEl]);
      setSelectedElementId(newId);
      setActiveTool('POINTER');
    }
  };
            
  const renderRightStylePanelContent = () => (
    <RightStylePanel
      bgColor={bgColor}
      onBgColorChange={(color) => {
        setBgColor(color);
        if (selectedElementId) handleUpdateSingleElement(selectedElementId, { bgColor: color });
      }}
      textColor={textColor}
      onTextColorChange={(color) => {
        setTextColor(color);
        if (selectedElementId) handleUpdateSingleElement(selectedElementId, { color });
      }}
      selectedFont={activeDisplayFont}
      onFontChange={(font) => {
        setSelectedFont(font);
        if (selectedElementId)
          handleUpdateSingleElement(selectedElementId, { fontFamily: font });
      }}
      fontSize={activeDisplayFontSize}
      onFontSizeChange={(nextSize) => {
        const val = Math.max(6, Math.min(200, Number(nextSize) || 9));
        setFontSize(val);
        if (selectedElementId) {
          handleUpdateSingleElement(selectedElementId, {
            fontSize: val,
            manualFontSize: true
          });
        }
      }}
      selectedElement={selectedElementObj}
      onUpdateSelectedElement={(patch) =>
        selectedElementId && handleUpdateSingleElement(selectedElementId, patch)
      }
      onDeleteSelectedElement={() => {
        if (selectedElementId) {
          updateElementsOnCurrentPage((els) =>
            els.filter((el) => el.id !== selectedElementId)
          );
          setSelectedElementId(null);
        }
      }}
      onClearCanvas={() => {
        if (
          typeof window !== 'undefined' &&
          window.confirm('పేజీ ' + currentPage + 'లోని అంశాలన్నీ తొలగించాలా?')
        ) {
          updateElementsOnCurrentPage(() => []);
          setSelectedElementId(null);
        }
      }}
    />
  );

  const activeMobileSection =
    topTabMode === 'tools-grids'
      ? 'tools-grids'
      : topTabMode === 'right-panel'
        ? 'right-panel'
        : topTabMode === 'white-paper'
          ? 'white-paper'
          : '';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100dvh',
        overflowX: 'clip',
        background: '#1e1e1e'
      }}
    >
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
            setTopTabMode(sec);
            setShowSavedMastersPanel(false);
            setShowMobileUploadModal(false);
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
          padding: '6px 10px',
          borderBottom: '1px solid #333',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          fontSize: '11px',
          flexShrink: 0
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap'
          }}
        >
          <span>
            పేపర్: <strong style={{ color: '#ffcc80' }}>{paperDisplayName}</strong> | మొత్తం పేజీలు:{' '}
            <strong style={{ color: '#80cbc4' }}>{totalPages}</strong> | ప్రస్తుతం:{' '}
            <strong>పేజీ {currentPage}</strong>
          </span>

          <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setScrollFocusMode((prev) => !prev)}
              style={{
                padding: '2px 8px',
                background: scrollFocusMode ? '#2e7d32' : '#424242',
                color: '#fff',
                border: '1px solid #90caf9',
                borderRadius: '3px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              ↕↔ స్క్రోల్/జూమ్
            </button>
            <button
              type="button"
              onClick={() => setZoomBoost((z) => Math.max(-0.5, +(z - 0.15).toFixed(2)))}
              style={{
                padding: '2px 8px',
                background: '#333',
                color: '#fff',
                border: '1px solid #555',
                borderRadius: '3px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              -
            </button>
            <span>{Math.round(effectiveScale * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoomBoost((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
              style={{
                padding: '2px 8px',
                background: '#333',
                color: '#fff',
                border: '1px solid #555',
                borderRadius: '3px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setZoomBoost(0)}
              style={{
                padding: '2px 7px',
                background: '#1976d2',
                color: '#fff',
                border: 'none',
                borderRadius: '3px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              Fit
            </button>
          </div>
        </div>

        {scrollFocusMode && (
          <div
            style={{
              display: 'flex',
              gap: '6px',
              alignItems: 'center',
              flexWrap: 'wrap',
              background: '#263238',
              padding: '4px 6px',
              borderRadius: '4px'
            }}
          >
            <span style={{ color: '#80cbc4', fontWeight: 'bold' }}>పేజీ స్క్రోల్:</span>
            <button type="button" onClick={() => scrollCanvasBy(-140, 0)}>← ఎడమ</button>
            <button type="button" onClick={() => scrollCanvasBy(140, 0)}>కుడి →</button>
            <button type="button" onClick={() => scrollCanvasBy(0, -180)}>↑ పైకి</button>
            <button type="button" onClick={() => scrollCanvasBy(0, 180)}>↓ కిందకి</button>
          </div>
        )}

        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
          {[...Array(totalPages)].map((_, idx) => {
            const pNum = idx + 1;
            const isSelected = currentPage === pNum;
            return (
              <button
                key={pNum}
                type="button"
                onClick={() => handleSelectSinglePage(pNum)}
                style={{
                  padding: '4px 10px',
                  background: isSelected ? '#1976d2' : '#2c2c2c',
                  color: '#fff',
                  border: isSelected ? '1px solid #90caf9' : '1px solid #555',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '11px',
                  flexShrink: 0
                }}
              >
                పేజీ {pNum}
              </button>
            );
          })}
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
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap'
            }}
          >
            <strong>రోజువారీ వార్తల కోసం మాస్టర్ లేఅవుట్ ఎంచుకోండి:</strong>
            <button
              type="button"
              onClick={() => setShowSavedMastersPanel(false)}
              style={{
                background: '#455a64',
                color: '#fff',
                border: 'none',
                borderRadius: '3px',
                padding: '3px 8px',
                cursor: 'pointer'
              }}
            >
              ✕ మూసివేయి
            </button>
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
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '10px'
              }}
            >
              <strong style={{ color: '#d32f2f', fontSize: '14px' }}>📱 మొబైల్ వార్త అప్లోడ్</strong>
              <button
                type="button"
                onClick={() => setShowMobileUploadModal(false)}
                style={{
                  background: '#333',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '4px 10px',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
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

      {clippingDraft && isMobileView && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            zIndex: 999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#1f2933',
              color: '#fff',
              border: '1px solid #64b5f6',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              boxSizing: 'border-box'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: '#80cbc4', fontSize: '13px' }}>
                ✂ మొబైల్ క్లిప్ మోడ్ — పేజీ {currentPage}
              </strong>
              <button
                type="button"
                onClick={() => setClippingDraft(null)}
                style={{
                  background: '#37474f',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '3px 8px',
                  cursor: 'pointer',
                  fontSize: '11px'
                }}
              >
                ✕ మూసివేయి
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div>
                <label style={{ fontSize: '10px', color: '#ffcc80', fontWeight: 'bold' }}>
                  1. హెడ్‌లైన్
                </label>
                <input
                  type="text"
                  value={clippingDraft.headline}
                  onChange={(e) =>
                    setClippingDraft((prev) => ({ ...prev, headline: e.target.value }))
                  }
                  placeholder="హెడ్‌లైన్..."
                  style={{
                    width: '100%',
                    padding: '5px 7px',
                    borderRadius: '4px',
                    border: '1px solid #52606d',
                    background: '#111827',
                    color: '#fff',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '10px', color: '#90caf9', fontWeight: 'bold' }}>
                  2. సబ్‌హెడ్‌లైన్
                </label>
                <textarea
                  rows={2}
                  value={clippingDraft.subHeadline}
                  onChange={(e) =>
                    setClippingDraft((prev) => ({ ...prev, subHeadline: e.target.value }))
                  }
                  placeholder="సబ్‌హెడ్‌లైన్..."
                  style={{
                    width: '100%',
                    padding: '5px 7px',
                    borderRadius: '4px',
                    border: '1px solid #52606d',
                    background: '#111827',
                    color: '#fff',
                    fontSize: '11px',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '10px', color: '#ce93d8', fontWeight: 'bold' }}>
                  3. డేట్‌లైన్
                </label>
                <input
                  type="text"
                  value={clippingDraft.dateLine}
                  onChange={(e) =>
                    setClippingDraft((prev) => ({ ...prev, dateLine: e.target.value }))
                  }
                  placeholder="తేదీ / ఊరు..."
                  style={{
                    width: '100%',
                    padding: '5px 7px',
                    borderRadius: '4px',
                    border: '1px solid #52606d',
                    background: '#111827',
                    color: '#fff',
                    fontSize: '11px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '10px', color: '#a5d6a7', fontWeight: 'bold' }}>
                  4. బాడీ వార్త
                </label>
                <textarea
                  rows={3}
                  value={clippingDraft.bodyText}
                  onChange={(e) =>
                    setClippingDraft((prev) => ({ ...prev, bodyText: e.target.value }))
                  }
                  placeholder="బాడీ వార్త..."
                  style={{
                    width: '100%',
                    padding: '5px 7px',
                    borderRadius: '4px',
                    border: '1px solid #52606d',
                    background: '#111827',
                    color: '#fff',
                    fontSize: '11px',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {[
                { key: 'SINGLE_COL', label: '1-Col' },
                { key: 'DOUBLE_COL', label: '2-Col' },
                { key: 'L_SHAPE', label: 'L-Shape' },
                { key: 'L_SHAPE_OPP', label: 'L-Opp' }
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setClippingDraft((prev) => ({ ...prev, gridType: m.key }))}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: '1px solid #90caf9',
                    background: clippingDraft.gridType === m.key ? '#1565c0' : '#323f4b',
                    color: '#fff',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setClippingDraft((prev) => ({
                    ...prev,
                    photoShape: prev.photoShape === 'CIRCLE' ? 'SQUARE' : 'CIRCLE'
                  }))
                }
                style={{
                  padding: '4px 8px',
                  borderRadius: '4px',
                  border: '1px solid #ffcc80',
                  background: '#ef6c00',
                  color: '#fff',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                {clippingDraft.photoShape === 'CIRCLE' ? '⊗ రౌండ్ ఫొటో' : '📷 స్క్వేర్ ఫొటో'}
              </button>
            </div>

            <div
              style={{
                background:
                  clippingDraft.newsBgColor && clippingDraft.newsBgColor !== 'transparent'
                    ? clippingDraft.newsBgColor
                    : '#ffffff',
                color: clippingDraft.fontColor || '#000000',
                borderRadius: '6px',
                padding: '8px',
                fontFamily: clippingDraft.fontFamily || selectedFont,
                border: '2px solid #90caf9'
              }}
            >
              {mainLogoUrl && (
                <div
                  style={{
                    borderBottom: '1.5px solid #222',
                    paddingBottom: '5px',
                    marginBottom: '6px',
                    display: 'flex',
                    justifyContent: 'center'
                  }}
                >
                  <img
                    src={mainLogoUrl}
                    alt="Newspaper Logo"
                    style={{ maxHeight: '42px', maxWidth: '100%', objectFit: 'contain' }}
                  />
                </div>
              )}

                <div
                style={{
                  fontSize: '15px',
                  fontWeight: '900',
                  background:
                    clippingDraft.fontBgColor && clippingDraft.fontBgColor !== 'transparent'
                      ? clippingDraft.fontBgColor
                      : 'transparent',
                  textShadow: '1px 1px 2px rgba(0,0,0,0.38)',
                  padding: '2px 4px',
                  borderRadius: '3px'
                }}
              >
                {clippingDraft.headline || 'హెడ్‌లైన్'}
              </div>

              {clippingDraft.subHeadline && (
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: '700',
                    whiteSpace: 'pre-line',
                    marginTop: '3px',
                    textShadow: '0 1px 1.5px rgba(0,0,0,0.32)'
                  }}
                >
                  {clippingDraft.subHeadline}
                </div>
              )}

              {clippingDraft.dateLine && (
                <div style={{ fontSize: '10px', color: '#334155', marginTop: '3px', fontWeight: 'bold' }}>
                  📅 {clippingDraft.dateLine}
                </div>
              )}

              {Array.isArray(clippingDraft.photos) && clippingDraft.photos.length > 0 && (
                <div style={{ display: 'flex', gap: '5px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {clippingDraft.photos.map((p) => (
                    <img
                      key={p.id}
                      src={p.url}
                      alt="clip-photo"
                      style={{
                        width: '68px',
                        height: '68px',
                        objectFit: 'cover',
                        borderRadius: clippingDraft.photoShape === 'CIRCLE' ? '50%' : '4px',
                        border: '1px solid #cbd5e1'
                      }}
                    />
                  ))}
                </div>
              )}

              <div
                style={{
                  fontSize: '11px',
                  lineHeight: '1.4',
                  marginTop: '6px',
                  columnCount: clippingDraft.gridType === 'DOUBLE_COL' ? 2 : 1,
                  columnGap: '10px',
                  textAlign: 'justify'
                }}
              >
                {clippingDraft.bodyText || 'బాడీ వార్త...'}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => placeQuickNewsPayloadOnCurrentPage(clippingDraft)}
                style={{
                  flex: 1,
                  background: '#2e7d32',
                  color: '#fff',
                  border: '1px solid #a5d6a7',
                  borderRadius: '5px',
                  padding: '8px',
                  fontWeight: 'bold',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                ✓ OK (పేజీ {currentPage} గ్రిడ్‌లో పెట్టు)
              </button>
              <button
                type="button"
                onClick={() => setClippingDraft(null)}
                style={{
                  background: '#455a64',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '5px',
                  padding: '8px 12px',
                  fontWeight: 'bold',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                రద్దు
              </button>
            </div>
          </div>
        </div>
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
                isMobileView={isMobileView}
                activeTool={activeTool}
                selectedShape={selectedShape}
                selectedElement={selectedElementObj}
                paperSize={paperSize}
                totalPages={totalPages}
                savedLayoutsCount={savedMasters.length}
                mainLogoUrl={mainLogoUrl}
                paperMeta={paperMeta}
                onUploadMainLogo={(url) => setMainLogoUrl(url)}
                onClearMainLogo={() => setMainLogoUrl('')}
                onUpdatePaperMeta={(patch) =>
                  setPaperMeta((prev) => ({ ...prev, ...patch }))
                }
                onApplyHeaderAndFooterBars={handleApplyHeaderAndFooterBars}
                onSaveMasterLayout={handleSaveNamedMasterLayout}
                onOpenSavedMasters={() => {
                  setTopTabMode('saved-layouts');
                  setShowMobileUploadModal(false);
                  setShowSavedMastersPanel(true);
                  if (isMobileView) setMobilePanel('CANVAS');
                }}
                onOpenPdfModal={() => setShowPdfModal(true)}
                onSelectTool={(tool) => {
                  setActiveTool(tool);
                  if (tool === 'TEXT' && selectedElementId) {
                    window.dispatchEvent(
                      new CustomEvent('SATHVIKA_FOCUS_ELEMENT', { detail: { id: selectedElementId } })
                    );
                    if (isMobileView) setMobilePanel('CANVAS');
                  }
                }}
                onSelectShape={handleSelectShapeWithContext}
                onClearSelection={() => setSelectedElementId(null)}
                onUpdateSelectedElement={(patch) =>
                  selectedElementId && handleUpdateSingleElement(selectedElementId, patch)
                }
                onPageSizeChange={setPaperSize}
                onPageCountChange={(cnt) => {
                  const nextCnt = Math.max(1, Number(cnt) || 1);
                  setPageCount(nextCnt);
                  if (currentPage > nextCnt) setCurrentPage(nextCnt);
                }}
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
              padding: '6px',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              touchAction: selectedShape ? 'none' : 'pan-x pan-y'
            }}
          >
            <div
              style={{
                color: '#ffcc80',
                fontSize: '12px',
                fontWeight: 'bold',
                paddingLeft: '4px'
              }}
            >
              పేజీ {currentPage} / {totalPages} ({paperDisplayName})
            </div>
            <PanelGuard label={'పేజీ ' + currentPage + ' కాన్వాస్'}>
              <PageCanvas
                pageNumber={currentPage}
                bgColor={bgColor}
                selectedFont={selectedFont}
                dimensions={dimensions}
                scale={effectiveScale}
                onCanvasClick={(e) => handleCanvasClickOnPage(e, currentPage)}
                canvasElements={currentCanvasElements}
                onUpdateElement={(elId, patch) => {
                  updateElementsOnPage(currentPage, (els) =>
                    els.map((el) => {
                      if (el.id !== elId) return el;
                      const merged = { ...el, ...patch };
                      if (merged.type === 'SUB_HEADLINE' && !merged.singleLine) {
                        merged.height = computeSubHeadlineHeight(
                          merged.text || '',
                          merged.width || 300,
                          merged.fontSize || 14
                        );
                      }
                      return merged;
                    })
                  );
                }}
                onDeleteElement={(id) => {
                  updateElementsOnPage(currentPage, (els) => els.filter((el) => el.id !== id));
                  if (selectedElementId === id) setSelectedElementId(null);
                }}
                selectedElementId={selectedElementId}
                onSelectElement={(id) => handleSelectElement(id)}
                fontSize={activeDisplayFontSize}
                isMasterDesignMode={activeMode === 'MASTER'}
                activeTool={activeTool || 'POINTER'}
                selectedShape={selectedShape}
                onClearShape={() => setSelectedShape(null)}
                isMobileView={isMobileView}
              />
            </PanelGuard>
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
            activeTool={activeTool || 'POINTER'}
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
