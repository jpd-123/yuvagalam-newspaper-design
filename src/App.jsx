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
  const [showMasterSetupPanel, setShowMasterSetupPanel] = useState(true);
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
      pagesElements, paperSize, pageCount, currentPage,
      bgColor, textColor, selectedFont, fontSize, mainLogoUrl, paperMeta
    });
  }, [
    draftLoaded, pagesElements, paperSize, pageCount, currentPage,
    bgColor, textColor, selectedFont, fontSize, mainLogoUrl, paperMeta
  ]);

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

  const handleAddExtraPage = () => {
    const nextTotal = totalPages + 1;
    setPageCount(nextTotal);
    setCurrentPage(nextTotal);
    setSelectedElementId(null);
    if (isMobileView) setMobilePanel('CANVAS');
  };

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
      !window.confirm('కొత్త మాస్టర్ లేఅవుట్ మొదలుపెట్టాలా?')
    ) {
      return;
    }
    setTopTabMode('new-master');
    setShowSavedMastersPanel(false);
    setShowMobileUploadModal(false);
    setShowMasterSetupPanel(true);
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
      paperSize, pageCount, currentPage, bgColor, textColor,
      selectedFont, fontSize, pagesElements, savedMasters, mainLogoUrl, paperMeta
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
      name: enteredName, savedMastersCount: savedMasters.length,
      paperSize, pageCount, bgColor, selectedFont, pagesElements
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
          added.push(
            mainLogoUrl
              ? {
                  id: `${stamp}_logo`, type: 'PICTURE', x: marginX + 110, y: 12,
                  width: Math.max(180, fullW - 220), height: 76,
                  imageUrl: mainLogoUrl, isAutoMasthead: true
                }
              : {
                  id: `${stamp}_logo_space`, type: 'HEADLINE', x: marginX + 110, y: 14,
                  width: Math.max(180, fullW - 220), height: 70,
                  text: 'పత్రిక మెయిన్ లోగో (ఇక్కడ అప్లోడ్ చేయండి)',
                  fontSize: 16, manualFontSize: true, fontFamily: selectedFont,
                  color: '#b71c1c', bgColor: '#fffde7', textAlign: 'center', isAutoMasthead: true
                }
          );
          added.push({
            id: `${stamp}_strip1`, type: 'SUB_HEADLINE', x: marginX, y: 94,
            width: fullW, height: 26,
            text: `${volStr}   ${issueStr}   ${dateStr}   పేజీలు:${targetTotal}   ${priceStr}`,
            fontSize: 10, manualFontSize: true, fontFamily: selectedFont,
            boldStyle: 'EXTRA_BOLD', color: '#000000', bgColor: '#e3f2fd',
            textAlign: 'center', singleLine: true, isAutoTopStrip: true
          });
        } else {
          added.push({
            id: `${stamp}_strip2`, type: 'SUB_HEADLINE', x: marginX, y: 14,
            width: fullW, height: 26,
            text: `${pNum}   యువగళం   ${dateStr}   ${secStr}`,
            fontSize: 10, manualFontSize: true, fontFamily: selectedFont,
            boldStyle: 'EXTRA_BOLD', color: '#ffffff', bgColor: '#0d47a1',
            textAlign: 'center', singleLine: true, isAutoTopStrip: true
          });
        }

        added.push({
          id: `${stamp}_footer`, type: 'SUB_HEADLINE', x: marginX,
          y: Math.max(120, rawPaperHeight - 30), width: fullW, height: 22,
          text: '🔵  🩷  🟡  ⚫   ───   🔵  🩷  🟡  ⚫',
          fontSize: 11, manualFontSize: true, fontFamily: selectedFont,
          boldStyle: 'EXTRA_BOLD', color: '#111111', bgColor: 'transparent',
          textAlign: 'center', singleLine: true, isAutoBottomBar: true
        });
        nextPages[pNum] = [...added, ...filtered];
      }
      return nextPages;
    });
  };

  const handleAddVerticalDividers = (cols = 4) => {
    const numCols = Math.max(2, Math.min(8, Number(cols) || 4));
    const marginX = 24;
    const topY = currentPage === 1 ? 126 : 44;
    const lineHeight = Math.max(120, rawPaperHeight - 40 - topY);
    const colStep = Math.max(240, rawPaperWidth - marginX * 2) / numCols;

    updateElementsOnCurrentPage((els) => {
      const withoutOld = els.filter((el) => !el.isAutoVerticalDivider);
      const newDividers = [];
      for (let i = 1; i < numCols; i++) {
        newDividers.push({
          id: `v_div_${currentPage}_${i}_${Date.now()}`, type: 'DIVIDER',
          x: Math.round(marginX + colStep * i), y: topY, width: 2,
          height: lineHeight, color: '#444444', isAutoVerticalDivider: true
        });
      }
      return [...withoutOld, ...newDividers];
    });
  };
              const getValidPageTwoContinuationItems = (page1Els = []) => {
    const rawContinued = buildPageTwoFlowElements(page1Els, rawPaperWidth);
    if (!Array.isArray(rawContinued) || rawContinued.length === 0) return [];
    const hasRealOverflowNews = page1Els.some((el) => {
      if (!isNewsGridType(el.type)) return false;
      const fullText = String(el.text || '').trim();
      if (!fullText) return false;
      const hasPhotoInside = page1Els.some(
        (p) => (p.type === 'PICTURE' || p.type === 'CIRCLE_PHOTO') &&
          p.x < el.x + el.width && p.x + p.width > el.x &&
          p.y < el.y + el.height && p.y + p.height > el.y
      );
      const info = splitPageOneNewsAndContinuation(
        fullText, el.width, el.height, el.fontSize || 9, hasPhotoInside
      );
      return Boolean(info?.hasContinuation && String(info?.continuationText || '').trim());
    });
    return hasRealOverflowNews ? rawContinued : [];
  };

  const syncPageTwoFromPageOne = (nextPage1Els) => {
    const continuedItems = getValidPageTwoContinuationItems(nextPage1Els);
    setPagesElements((prev) => {
      const existingPage2 = (prev[2] || []).filter(
        (el) => !el.isContinuedHeader && !el.isContinuedNews
      );
      return { ...prev, 1: nextPage1Els, 2: [...continuedItems, ...existingPage2] };
    });
  };

  const handleMirrorGridSetupFromPageTwo = (opts = {}) => {
    const activeSize = opts.paperSize || paperSize || 'BROADSHEET';
    const targetCount = Math.max(2, Number(opts.pageCount || pageCount) || 2);
    const dims = getPaperDimensionsFromSize(activeSize);
    const pWidth = parseInt(dims.width, 10) || 820;
    const pHeight = parseInt(dims.minHeight, 10) || 1160;
    const marginX = 24, topStartY = 64, colGap = 16, rowGap = 16;
    const usableW = Math.max(260, pWidth - marginX * 2);
    const bodyPt = activeSize === 'A3 సైజ్' ? 9.5 : 9;

    setPagesElements((prev) => {
      const nextPages = { ...prev };
      if (!nextPages[1]) nextPages[1] = [];
      for (let pNum = 2; pNum <= targetCount; pNum++) {
        const leftRatio = pNum % 2 === 0 ? 0.38 : 0.62;
        const leftW = Math.max(120, Math.floor((usableW - colGap) * leftRatio));
        const rightW = Math.max(120, usableW - colGap - leftW);
        const existingPageEls = Array.isArray(prev[pNum]) ? prev[pNum] : [];
        const nonGridEls = existingPageEls.filter((el) => !isNewsGridType(el.type));
        const existingGrids = existingPageEls.filter((el) => isNewsGridType(el.type));
        const rowH = Math.max(115, Math.floor((Math.max(360, pHeight - topStartY - 36 - rowGap * 2)) / 3));
        const generatedGrids = [];
        let gIdx = 0;

        for (let r = 0; r < 3; r++) {
          const rowY = topStartY + r * (rowH + rowGap);
          const lEx = existingGrids[gIdx];
          generatedGrids.push({
            id: lEx ? lEx.id : `p${pNum}_g_${Date.now()}_${gIdx}`,
            type: lEx?.type || 'SINGLE_COL', x: marginX, y: rowY, width: leftW, height: rowH,
            text: lEx?.text || '', fontSize: lEx?.fontSize || bodyPt, manualFontSize: true,
            fontFamily: lEx?.fontFamily || selectedFont, color: lEx?.color || textColor,
            bgColor: lEx?.bgColor || 'transparent', textAlign: 'justify'
          });
          gIdx++;
          const rEx = existingGrids[gIdx];
          generatedGrids.push({
            id: rEx ? rEx.id : `p${pNum}_g_${Date.now()}_${gIdx}`,
            type: rEx?.type || 'DOUBLE_COL', x: marginX + leftW + colGap, y: rowY,
            width: rightW, height: rowH, text: rEx?.text || '', fontSize: rEx?.fontSize || bodyPt,
            manualFontSize: true, fontFamily: rEx?.fontFamily || selectedFont,
            color: rEx?.color || textColor, bgColor: rEx?.bgColor || 'transparent', textAlign: 'justify'
          });
          gIdx++;
        }
        nextPages[pNum] = [...generatedGrids, ...nonGridEls];
      }
      return nextPages;
    });
    if (Number(pageCount) < targetCount) setPageCount(targetCount);
    setFontSize(bodyPt);
  };
          const getPageElements = (pageNum) => {
    const rawEls = pagesElements[pageNum] || [];
    const adjustedEls = rawEls.map((el) => {
      if (el.type === 'SUB_HEADLINE' && !el.singleLine) {
        return {
          ...el,
          height: computeSubHeadlineHeight(el.text || '', el.width || 300, el.fontSize || 14),
          hasTextShadow: el.hasTextShadow !== false
        };
      }
      return el.type === 'HEADLINE' ? { ...el, hasTextShadow: el.hasTextShadow !== false } : el;
    });

    if (pageNum === 1) {
      const mastheadEl = adjustedEls.find((el) => el.isAutoMasthead);
      const dynamicStripY = mastheadEl ? (mastheadEl.y || 12) + (mastheadEl.height || 76) + 6 : 94;
      return adjustedEls.map((el) => {
        if (el.isAutoTopStrip) return { ...el, y: dynamicStripY };
        if (!isNewsGridType(el.type)) return el;
        const gridPt = el.fontSize || 9;
        const hasPhotoInside = adjustedEls.some(
          (p) => (p.type === 'PICTURE' || p.type === 'CIRCLE_PHOTO') &&
            p.x < el.x + el.width && p.x + p.width > el.x &&
            p.y < el.y + el.height && p.y + p.height > el.y
        );
        const info = splitPageOneNewsAndContinuation(
          el.text || '', el.width, el.height, gridPt, hasPhotoInside
        );
        return { ...el, fontSize: gridPt, text: info.hasContinuation ? info.page1Text : el.text };
      });
    }
    return adjustedEls;
  };

  const currentCanvasElements = getPageElements(currentPage);
  const selectedElementObj = currentCanvasElements.find((el) => el.id === selectedElementId) || null;
  const activeDisplayFontSize =
    selectedElementObj && typeof selectedElementObj.fontSize === 'number'
      ? selectedElementObj.fontSize
      : fontSize;
  const activeDisplayFont = selectedElementObj?.fontFamily || selectedFont;

  const updateElementsOnPage = (pageNum, updaterFn) => {
    setPagesElements((prev) => {
      const nextEls = updaterFn(prev[pageNum] || []);
      if (pageNum === 1) {
        const continuedItems = getValidPageTwoContinuationItems(nextEls);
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
            merged.text || '', merged.width || 300, merged.fontSize || 14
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
    const baseBodyPt = paperSize === 'A3 సైజ్' ? 9.5 : 9;
    let yCursor = currentPage === 1 ? 128 : 46;
    const colWidth = Math.max(220, rawPaperWidth - 60);
    const fittedEls = pageEls.map((el) => {
      if (!isNewsGridType(el.type)) return el;
      const w = el.type === 'SINGLE_COL' ? Math.min(colWidth, Math.max(240, el.width || 300)) : colWidth;
      const charsPerLine = Math.max(20, Math.floor((w - 16) / (baseBodyPt * 0.78)));
      const neededLines = Math.max(5, Math.ceil((el.text || '').length / charsPerLine) + 1);
      const neededHeight = Math.min(
        Math.max(130, rawPaperHeight - yCursor - 52),
        Math.max(120, neededLines * (baseBodyPt * 1.4) + 26)
      );
      const updated = { ...el, x: 30, y: yCursor, width: w, height: neededHeight, fontSize: baseBodyPt, manualFontSize: true };
      yCursor += neededHeight + 16;
      return updated;
    });
    if (currentPage === 1) syncPageTwoFromPageOne(fittedEls);
    else setPagesElements((prev) => ({ ...prev, [currentPage]: fittedEls }));
    setFontSize(baseBodyPt);
  };

  const isSmallNewsItem = (detail = {}) => {
    if (detail.newsSizeCategory === 'SMALL') return true;
    if (detail.newsSizeCategory === 'LARGE' || detail.newsSizeCategory === 'MEDIUM') return false;
    const len = (`${detail.headline || ''} ${detail.subHeadline || ''} ${detail.bodyText || ''}`).trim().length;
    return len < 320;
  };

  const isGridEmpty = (g) => !String(g?.text || '').trim();
  const isLargeStyleGrid = (g, paperW = 820) =>
    Boolean(g && (['DOUBLE_COL', 'L_SHAPE', 'L_SHAPE_OPP'].includes(g.type) || (Number(g.width) || 0) >= Math.round(paperW * 0.45)));

  const pickSmartTargetGrid = (grids = [], detail = {}, paperW = 820) => {
    const emptyGrids = grids.filter((g) => isGridEmpty(g));
    if (emptyGrids.length === 0) return null;
    const smallGrids = emptyGrids.filter((g) => !isLargeStyleGrid(g, paperW));
    const largeGrids = emptyGrids.filter((g) => isLargeStyleGrid(g, paperW));
    if (isSmallNewsItem(detail)) return smallGrids[0] || largeGrids[0] || emptyGrids[0];
    return largeGrids[0] || smallGrids[0] || emptyGrids[0];
  };

  const buildAutoOverflowGridOnPage = (existingEls = [], detail = {}, pageNum = 1, bodyPt = 9) => {
    if (existingEls.filter((item) => isNewsGridType(item.type)).length < 6) return null;
    const marginX = 24;
    let maxBottomY = pageNum === 1 ? 128 : 56;
    for (const el of existingEls) {
      if (el.isAutoBottomBar) continue;
      const b = (Number(el.y) || 0) + (Number(el.height) || 0);
      if (b > maxBottomY) maxBottomY = b;
    }
    const nextY = maxBottomY + 14;
    const availH = (rawPaperHeight - 44) - nextY;
    if (availH < 105) return null;
    const smallNews = isSmallNewsItem(detail);
    const usableW = Math.max(240, rawPaperWidth - marginX * 2);
    const nextW = smallNews ? Math.min(320, Math.floor(usableW * 0.46)) : usableW;
    return {
      id: `auto_extra_g_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type: smallNews ? 'SINGLE_COL' : 'DOUBLE_COL',
      x: smallNews && pageNum % 2 === 1 ? rawPaperWidth - marginX - nextW : marginX,
      y: nextY, width: nextW, height: Math.min(240, Math.max(105, availH)),
      text: detail.bodyText || '', fontFamily: detail.fontFamily || selectedFont || 'Gidugu',
      color: detail.fontColor || textColor || '#000000', bgColor: detail.newsBgColor || 'transparent',
      fontSize: bodyPt, manualFontSize: true, textAlign: 'justify', isAutoGeneratedExtraGrid: true
    };
  };
                                           const placeQuickNewsPayloadOnCurrentPage = (detail) => {
    if (!detail) return;
    const targetPage = Number(currentPage) || 1;
    const chosenFont = detail.fontFamily || selectedFont || 'Gidugu';
    const chosenColor = detail.fontColor || textColor || '#000000';
    const bodyPt = paperSize === 'A3 సైజ్' ? 9.5 : 9;
    const isPageThreeOrLater = targetPage >= 3;

    setPagesElements((prev) => {
      const existingEls = Array.isArray(prev[targetPage]) ? [...prev[targetPage]] : [];
      const grids = existingEls.filter((item) => isNewsGridType(item.type));
      const targetGrid = isPageThreeOrLater
        ? pickSmartTargetGrid(grids, detail, rawPaperWidth)
        : grids.find((g) => isGridEmpty(g) && g.type === (detail.gridType || 'SINGLE_COL')) ||
          grids.find((g) => isGridEmpty(g)) || grids[0] || null;

      const baseStamp = Date.now();
      let gridId = targetGrid?.id;
      let gridX = targetGrid?.x ?? 28;
      let gridY = targetGrid?.y ?? (targetPage === 1 ? 132 : 56);
      const defaultType = isPageThreeOrLater ? (isSmallNewsItem(detail) ? 'SINGLE_COL' : 'DOUBLE_COL') : (detail.gridType || 'SINGLE_COL');
      let gridW = targetGrid?.width ?? (defaultType === 'SINGLE_COL' ? 280 : 440);
      let gridH = targetGrid?.height ?? Math.max(190, computeSubHeadlineHeight(detail.bodyText || '', gridW, bodyPt) + 90);
      let nextEls = existingEls;

      if (targetGrid) {
        nextEls = existingEls.map((item) =>
          item.id !== targetGrid.id ? item : {
            ...item, width: gridW, height: gridH, text: detail.bodyText || item.text || '',
            fontFamily: chosenFont, color: chosenColor, bgColor: detail.newsBgColor || 'transparent',
            fontSize: bodyPt, manualFontSize: true, textAlign: 'justify'
          }
        );
      } else {
        const extra = isPageThreeOrLater ? buildAutoOverflowGridOnPage(existingEls, detail, targetPage, bodyPt) : null;
        if (extra) {
          gridId = extra.id; gridX = extra.x; gridY = extra.y; gridW = extra.width; gridH = extra.height;
          nextEls = [...existingEls, extra];
        } else {
          gridId = `quick_g_${baseStamp}`;
          nextEls = [...existingEls, {
            id: gridId, type: defaultType, x: gridX, y: gridY, width: gridW, height: gridH,
            text: detail.bodyText || '', fontFamily: chosenFont, color: chosenColor,
            bgColor: detail.newsBgColor || 'transparent', fontSize: bodyPt, manualFontSize: true, textAlign: 'justify'
          }];
        }
      }

      let cursorY = gridY + 4;
      const innerX = Math.max(22, gridX + 6);
      const innerW = Math.max(120, gridW - 12);
      if (detail.headline) {
        nextEls.push({
          id: `${baseStamp}_hl`, type: 'HEADLINE', x: innerX, y: cursorY, width: innerW, height: 40,
          text: detail.headline, fontSize: Math.max(14, Math.min(22, calculateSingleLineFontSize(detail.headline, innerW, false))),
          manualFontSize: true, fontFamily: chosenFont, boldStyle: detail.boldStyle || 'EXTRA_BOLD',
          color: chosenColor, bgColor: detail.fontBgColor || 'transparent',
          hasTextShadow: true, parentRectId: gridId, singleLine: true
        });
        cursorY += 44;
      }
      if (detail.subHeadline) {
        const shPt = Math.max(12, Math.min(16, calculateSingleLineFontSize(detail.subHeadline, innerW, true)));
        const shH = computeSubHeadlineHeight(detail.subHeadline, innerW, shPt);
        nextEls.push({
          id: `${baseStamp}_sh`, type: 'SUB_HEADLINE', x: innerX, y: cursorY, width: innerW, height: shH,
          text: detail.subHeadline, fontSize: shPt, manualFontSize: true, fontFamily: chosenFont,
          boldStyle: 'MEDIUM_BOLD', color: chosenColor, bgColor: detail.fontBgColor || 'transparent',
          hasTextShadow: true, parentRectId: gridId, singleLine: false
        });
        cursorY += shH + 4;
      }
      if (detail.dateLine) {
        nextEls.push({
          id: `${baseStamp}_dt`, type: 'DATE_LINE', x: innerX, y: cursorY, width: Math.min(innerW, 180), height: 24,
          text: detail.dateLine, fontSize: 10, manualFontSize: true, fontFamily: chosenFont,
          color: chosenColor, bgColor: 'transparent', parentRectId: gridId, singleLine: true
        });
      }
      if (targetPage === 1) {
        const continuedItems = getValidPageTwoContinuationItems(nextEls);
        const existingPage2 = (prev[2] || []).filter((el) => !el.isContinuedHeader && !el.isContinuedNews);
        return { ...prev, 1: nextEls, 2: [...continuedItems, ...existingPage2] };
      }
      return { ...prev, [targetPage]: nextEls };
    });
    setClippingDraft(null);
    setSelectedElementId(null);
    if (isMobileView) setMobilePanel('CANVAS');
  };

  useEffect(() => {
    const onQuick = (e) => placeQuickNewsPayloadOnCurrentPage(e?.detail);
    window.addEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
    return () => window.removeEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
  });
    const handleSelectShapeWithContext = (shapeName) => {
    setSelectedShape(shapeName);
    if (!shapeName) { setActiveTool('POINTER'); return; }
    setActiveTool('SHAPE');
    if (isMobileView) setMobilePanel('CANVAS');
    if (selectedElementId && isNewsGridType(shapeName)) {
      updateElementsOnCurrentPage((els) =>
        els.map((el) => el.id !== selectedElementId ? el : {
          ...el, type: shapeName,
          width: shapeName === 'SINGLE_COL' ? Math.min(300, el.width || 300) : Math.max(380, el.width || 440)
        })
      );
    }
  };

  const handleCanvasClickOnPage = (e, targetPageNum = currentPage) => {
    const activePage = Number(targetPageNum) || 1;
    if (currentPage !== activePage) setCurrentPage(activePage);
    if (!selectedShape && activeTool !== 'TEXT') return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = Math.max(20, Math.round((e.clientX - rect.left) / effectiveScale));
    const clickY = Math.max(20, Math.round((e.clientY - rect.top) / effectiveScale));
    const newId = 'el_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const bodyPt = paperSize === 'A3 సైజ్' ? 9.5 : 9;

    if (selectedShape) {
      let newEl = null;
      if (selectedShape === 'HEADLINE') {
        newEl = { id: newId, type: 'HEADLINE', x: clickX, y: clickY, width: 360, height: 44, text: 'ముఖ్య వార్త హెడ్‌లైన్', fontSize: 18, manualFontSize: true, fontFamily: selectedFont, boldStyle: 'EXTRA_BOLD', color: textColor, bgColor: 'transparent', hasTextShadow: true, singleLine: true };
      } else if (selectedShape === 'SUB_HEADLINE') {
        newEl = { id: newId, type: 'SUB_HEADLINE', x: clickX, y: clickY, width: 340, height: 36, text: 'సబ్ హెడ్‌లైన్ వివరాలు', fontSize: 13, manualFontSize: true, fontFamily: selectedFont, boldStyle: 'MEDIUM_BOLD', color: textColor, bgColor: 'transparent', hasTextShadow: true, singleLine: false };
      } else if (selectedShape === 'DIVIDER') {
        newEl = { id: newId, type: 'DIVIDER', x: clickX, y: clickY, width: 320, height: 4, color: '#333333' };
      } else if (selectedShape === 'PICTURE' || selectedShape === 'CIRCLE_PHOTO') {
        newEl = { id: newId, type: selectedShape, x: clickX, y: clickY, width: 120, height: 110, imageUrl: '' };
      } else if (isNewsGridType(selectedShape)) {
        newEl = { id: newId, type: selectedShape, x: clickX, y: clickY, width: selectedShape === 'SINGLE_COL' ? 280 : 440, height: 210, text: '', fontSize: bodyPt, manualFontSize: true, fontFamily: selectedFont, color: textColor, bgColor: 'transparent', textAlign: 'justify' };
      }
      if (newEl) {
        updateElementsOnPage(activePage, (els) => [...els, newEl]);
        setSelectedElementId(newId);
      }
      setSelectedShape(null);
      setActiveTool('POINTER');
      return;
    }

    updateElementsOnPage(activePage, (els) => [...els, {
      id: newId, type: 'TEXT', x: clickX, y: clickY, width: 260, height: 48,
      text: 'ఇక్కడ టెక్స్ట్ రాయండి', fontSize: fontSize || 12, manualFontSize: true,
      fontFamily: selectedFont, color: textColor, bgColor: 'transparent', textAlign: 'left'
    }]);
    setSelectedElementId(newId);
    setActiveTool('POINTER');
  };

  const renderRightStylePanelContent = () => (
    <RightStylePanel
      bgColor={bgColor}
      onBgColorChange={(c) => { setBgColor(c); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { bgColor: c }); }}
      textColor={textColor}
      onTextColorChange={(c) => { setTextColor(c); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { color: c }); }}
      selectedFont={activeDisplayFont}
      onFontChange={(f) => { setSelectedFont(f); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { fontFamily: f }); }}
      fontSize={activeDisplayFontSize}
      onFontSizeChange={(n) => {
        const val = Math.max(6, Math.min(200, Number(n) || 9));
        setFontSize(val);
        if (selectedElementId) handleUpdateSingleElement(selectedElementId, { fontSize: val, manualFontSize: true });
      }}
      selectedElement={selectedElementObj}
      onUpdateSelectedElement={(patch) => selectedElementId && handleUpdateSingleElement(selectedElementId, patch)}
      onDeleteSelectedElement={() => {
        if (selectedElementId) {
          updateElementsOnCurrentPage((els) => els.filter((el) => el.id !== selectedElementId));
          setSelectedElementId(null);
        }
      }}
      onClearCanvas={() => {
        if (typeof window !== 'undefined' && window.confirm('పేజీ ' + currentPage + 'లోని అంశాలన్నీ తొలగించాలా?')) {
          updateElementsOnCurrentPage(() => []);
          setSelectedElementId(null);
        }
      }}
    />
  );
                                                                                                    
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', overflowX: 'clip', background: '#1e1e1e' }}>
      <input ref={importFileInputRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={handleImportJSONFileChange} />

      <PanelGuard label="టాప్ ప్యానెల్">
        <TopPanel
          activeMode={topTabMode}
          onSelectMode={handleTopPanelModeSelect}
          savedLayoutsCount={savedMasters.length}
          isMobileView={isMobileView}
          activeMobileSection={topTabMode === 'tools-grids' ? 'tools-grids' : topTabMode === 'right-panel' ? 'right-panel' : topTabMode === 'white-paper' ? 'white-paper' : ''}
          onSelectMobileSection={(sec) => {
            setTopTabMode(sec); setShowSavedMastersPanel(false); setShowMobileUploadModal(false);
            if (sec === 'white-paper') setMobilePanel('CANVAS');
            else if (sec === 'tools-grids') setMobilePanel('TOOLS');
            else if (sec === 'right-panel') setMobilePanel('STYLE');
          }}
          renderMobileRightPanelContent={renderRightStylePanelContent}
          onExportJSON={handleExportJSON}
          onImportJSON={handleTriggerImportJSON}
        />
      </PanelGuard>

      <div style={{ background: '#1c1c1c', color: '#ddd', padding: '6px 10px', borderBottom: '1px solid #333', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span>పేపర్: <strong style={{ color: '#ffcc80' }}>{paperDisplayName}</strong> | మొత్తం: <strong style={{ color: '#80cbc4' }}>{totalPages}</strong> | పేజీ <strong>{currentPage}</strong></span>
          <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => setShowMasterSetupPanel((p) => !p)} style={{ padding: '2px 8px', background: showMasterSetupPanel ? '#ef6c00' : '#37474f', color: '#fff', border: '1px solid #ffcc80', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>📐 పేజీ సెటప్</button>
            <button type="button" onClick={() => { if (isMobileView) setMobilePanel('CANVAS'); setScrollFocusMode((p) => !p); }} style={{ padding: '2px 8px', background: scrollFocusMode ? '#2e7d32' : '#424242', color: '#fff', border: '1px solid #90caf9', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>↕↔ స్క్రోల్/జూమ్</button>
            <button type="button" onClick={() => setZoomBoost((z) => Math.max(-0.5, +(z - 0.15).toFixed(2)))}>-</button>
            <span>{Math.round(effectiveScale * 100)}%</span>
            <button type="button" onClick={() => setZoomBoost((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}>+</button>
            <button type="button" onClick={() => setZoomBoost(0)}>Fit</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
          {[...Array(totalPages)].map((_, idx) => {
            const pNum = idx + 1;
            return (
              <button key={pNum} type="button" onClick={() => handleSelectSinglePage(pNum)}
                style={{ padding: '4px 10px', background: currentPage === pNum ? '#1976d2' : '#2c2c2c', color: '#fff', border: currentPage === pNum ? '1px solid #90caf9' : '1px solid #555', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', flexShrink: 0 }}>
                పేజీ {pNum}
              </button>
            );
          })}
          <button type="button" onClick={handleAddExtraPage}
            style={{ padding: '4px 10px', background: '#2e7d32', color: '#fff', border: '1px solid #a5d6a7', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px', flexShrink: 0 }}>
            + యాడ్ పేజీ
          </button>
        </div>
      </div>

      {showSavedMastersPanel && (
        <div style={{ background: '#263238', color: '#fff', padding: '10px 12px', borderBottom: '1px solid #455a64', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <strong>మాస్టర్ లేఅవుట్ ఎంచుకోండి:</strong>
            <button type="button" onClick={() => setShowSavedMastersPanel(false)}>✕ మూసివేయి</button>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {savedMasters.map((m) => (
              <button key={m.id} type="button" onClick={() => handleSelectSavedMaster(m)}>{m.name} ({m.paperSize})</button>
            ))}
          </div>
        </div>
      )}

      {showMobileUploadModal && (
        <div style={{ background: '#fff', padding: '10px', borderBottom: '3px solid #d32f2f', maxHeight: '55vh', overflowY: 'auto' }}>
          <MobileToolbar onUploadClick={() => { setShowMobileUploadModal(false); if (isMobileView) setMobilePanel('CANVAS'); }} />
        </div>
      )}
                      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', flexDirection: isMobileView ? 'column' : 'row' }}>
        {(!isMobileView || mobilePanel === 'TOOLS') && (
          <PanelGuard label="లెఫ్ట్ సైడ్ ప్యానెల్">
            <div style={{ height: isMobileView ? '100%' : 'auto', overflowY: 'auto' }}>
              <LeftToolPanel
                isMobileView={isMobileView}
                activeTool={activeTool}
                selectedShape={selectedShape}
                selectedElement={selectedElementObj}
                totalPages={totalPages}
                savedLayoutsCount={savedMasters.length}
                onAddPage={handleAddExtraPage}
                onOpenSavedMasters={() => { setTopTabMode('saved-layouts'); setShowMobileUploadModal(false); setShowSavedMastersPanel(true); if (isMobileView) setMobilePanel('CANVAS'); }}
                onOpenPdfModal={() => setShowPdfModal(true)}
                onSelectTool={(tool) => setActiveTool(tool)}
                onSelectShape={handleSelectShapeWithContext}
                onClearSelection={() => setSelectedElementId(null)}
                onUpdateSelectedElement={(patch) => selectedElementId && handleUpdateSingleElement(selectedElementId, patch)}
                onAutoPageSetup={handleAutoPageSetup}
                onMirrorGridSetupFromPageTwo={handleMirrorGridSetupFromPageTwo}
              />
            </div>
          </PanelGuard>
        )}

        {showMasterSetupPanel && (!isMobileView || mobilePanel === 'TOOLS') && (
          <PanelGuard label="మాస్టర్ పేజీ సెటప్">
            <div style={{ height: isMobileView ? '100%' : 'auto', overflowY: 'auto' }}>
              <MasterPageSetupPanel
                paperSize={paperSize}
                onPageSizeChange={setPaperSize}
                currentPage={currentPage}
                totalPages={totalPages}
                mainLogoUrl={mainLogoUrl}
                onUploadMainLogo={(url) => setMainLogoUrl(url)}
                onClearMainLogo={() => setMainLogoUrl('')}
                onMoveMainLogo={moveMainLogoBy}
                paperMeta={paperMeta}
                onUpdatePaperMeta={(patch) => setPaperMeta((prev) => ({ ...prev, ...patch }))}
                onApplyHeaderAndFooterBars={handleApplyHeaderAndFooterBars}
                onAddVerticalDividers={handleAddVerticalDividers}
                selectedShape={selectedShape}
                onSelectShape={handleSelectShapeWithContext}
                onSaveMasterLayout={handleSaveNamedMasterLayout}
                onClose={() => setShowMasterSetupPanel(false)}
              />
            </div>
          </PanelGuard>
        )}

        {(!isMobileView || mobilePanel === 'CANVAS') && (
          <div ref={pageRef} style={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto', background: '#3a3a3a', padding: '6px' }}>
            <div style={{ color: '#ffcc80', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>పేజీ {currentPage} / {totalPages} ({paperDisplayName})</div>
            <div style={{ width: `${Math.round(rawPaperWidth * effectiveScale)}px`, minHeight: `${Math.round(rawPaperHeight * effectiveScale)}px`, position: 'relative' }}>
              <div style={{ transform: `scale(${effectiveScale})`, transformOrigin: 'top left', width: `${rawPaperWidth}px` }}>
                <PageCanvas
                  pageNumber={currentPage} bgColor={bgColor} selectedFont={selectedFont} dimensions={dimensions} scale={1}
                  onCanvasClick={(e) => handleCanvasClickOnPage(e, currentPage)}
                  canvasElements={currentCanvasElements}
                  onUpdateElement={(elId, patch) => updateElementsOnPage(currentPage, (els) => els.map((el) => el.id === elId ? { ...el, ...patch } : el))}
                  onDeleteElement={(id) => { updateElementsOnPage(currentPage, (els) => els.filter((el) => el.id !== id)); if (selectedElementId === id) setSelectedElementId(null); }}
                  selectedElementId={selectedElementId} onSelectElement={handleSelectElement}
                  fontSize={activeDisplayFontSize} isMasterDesignMode={activeMode === 'MASTER'}
                  activeTool={activeTool || 'POINTER'} selectedShape={selectedShape} onClearShape={() => setSelectedShape(null)} isMobileView={isMobileView}
                />
              </div>
            </div>
          </div>
        )}

        {!isMobileView && (
          <PanelGuard label="రైట్ స్టైల్ ప్యానెల్">
            <div style={{ overflowY: 'auto' }}>{renderRightStylePanelContent()}</div>
          </PanelGuard>
        )}
      </div>

      <BottomStyleBar
        activeTool={activeTool || 'POINTER'} selectedElementId={selectedElementId}
        onBoldStyle={(v) => selectedElementId && handleUpdateSingleElement(selectedElementId, { boldStyle: v })}
        onUnderline={() => selectedElementId && handleUpdateSingleElement(selectedElementId, { underline: !selectedElementObj?.underline })}
        onAlign={(a) => selectedElementId && handleUpdateSingleElement(selectedElementId, { textAlign: a === 'justifyCenter' ? 'center' : a === 'justifyRight' ? 'right' : 'left' })}
      />

      {showPdfModal && (
        <ExportPdfModal onClose={() => setShowPdfModal(false)} pagesElements={pagesElements} paperSize={paperSize} bgColor={bgColor} selectedFont={selectedFont} />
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
