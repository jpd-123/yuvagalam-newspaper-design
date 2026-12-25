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
  const [pendingGridPlacement, setPendingGridPlacement] = useState(false);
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

  const [savedPagesMap, setSavedPagesMap] = useState({});
  const [logoEnabled, setLogoEnabled] = useState(true);
  const [headerBarEnabled, setHeaderBarEnabled] = useState(true);
  const [footerBarEnabled, setFooterBarEnabled] = useState(true);

  const [mainLogoUrl, setMainLogoUrl] = useState('');
  const [mainLogoWidth, setMainLogoWidth] = useState(520);
  const [mainLogoHeight, setMainLogoHeight] = useState(76);
  const [paperMeta, setPaperMeta] = useState({
    volume: 'సంపుటి:02', issue: 'సంచిక:307',
    dateText: 'మంగళవారం 15 డిసెంబర్ 2026', priceText: 'వెల:2', sectionLabel: 'జనరల్ వార్తలు', headerText: ''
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
      if (typeof parsed.mainLogoWidth === 'number') setMainLogoWidth(parsed.mainLogoWidth);
      if (typeof parsed.mainLogoHeight === 'number') setMainLogoHeight(parsed.mainLogoHeight);
      if (parsed.paperMeta && typeof parsed.paperMeta === 'object') setPaperMeta((prev) => ({ ...prev, ...parsed.paperMeta }));
      if (typeof parsed.guideLineCount === 'number') setGuideLineCount(parsed.guideLineCount);
      if (typeof parsed.showGuideLines === 'boolean') setShowGuideLines(parsed.showGuideLines);
      if (parsed.lockSettings && typeof parsed.lockSettings === 'object') setLockSettings((prev) => ({ ...prev, ...parsed.lockSettings }));
      if (parsed.savedPagesMap && typeof parsed.savedPagesMap === 'object') setSavedPagesMap(parsed.savedPagesMap);
      if (typeof parsed.logoEnabled === 'boolean') setLogoEnabled(parsed.logoEnabled);
      if (typeof parsed.headerBarEnabled === 'boolean') setHeaderBarEnabled(parsed.headerBarEnabled);
      if (typeof parsed.footerBarEnabled === 'boolean') setFooterBarEnabled(parsed.footerBarEnabled);
    }
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    saveAutoDraftToStorage({ pagesElements, paperSize, pageCount, currentPage, bgColor, textColor, selectedFont, fontSize, mainLogoUrl, mainLogoWidth, mainLogoHeight, paperMeta, guideLineCount, showGuideLines, lockSettings, savedPagesMap, logoEnabled, headerBarEnabled, footerBarEnabled });
  }, [draftLoaded, pagesElements, paperSize, pageCount, currentPage, bgColor, textColor, selectedFont, fontSize, mainLogoUrl, mainLogoWidth, mainLogoHeight, paperMeta, guideLineCount, showGuideLines, lockSettings, savedPagesMap, logoEnabled, headerBarEnabled, footerBarEnabled]);

  useEffect(() => {
    const onResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => { saveSavedMastersToStorage(savedMasters); }, [savedMasters]);
  
  const dimensions = getPaperDimensionsFromSize(paperSize);
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;
  const isSetupFocusView = Boolean(showMasterSetupPanel);
  const isSplitSetupMobile = isMobileView && showMasterSetupPanel;
  const canvasBoxWidth = isSplitSetupMobile ? Math.max(180, screenWidth - 165) : screenWidth - 16;
  const fitScale = isMobileView ? Math.max(0.22, Math.min(1, canvasBoxWidth / rawPaperWidth)) : 1;
  const effectiveScale = isMobileView ? Math.max(0.22, Math.min(2.5, +(fitScale + zoomBoost).toFixed(2))) : 1;
  const totalPages = Math.max(1, Number(pageCount) || 1);

  const logoW = Math.min(rawPaperWidth - 48, Math.max(180, mainLogoWidth || rawPaperWidth - 180));
  const logoX = Math.round((rawPaperWidth - logoW) / 2);
  const logoH = Math.max(54, Math.min(130, mainLogoHeight || 76));
  const stripY = 12 + logoH + 10;

  const paperLabelMap = { BROADSHEET: 'బ్రాడ్ షీట్', 'A3 సైజ్': 'A3 సైజ్', 'మీడియం సైజ్': 'మీడియం సైజ్', 'జిల్లా టాబ్లెట్': 'జిల్లా టాబ్లెట్' };
  const paperDisplayName = paperLabelMap[paperSize] || paperSize;

  const handleToggleLockSetting = (key) => setLockSettings((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleToggleLogoEnabled = () => {
    setLogoEnabled((prev) => {
      const next = !prev;
      if (currentPage > 1 && next) return false;
      return currentPage === 1 ? next : false;
    });
  };

  const handleUploadMainLogo = (url) => {
    setMainLogoUrl(url);
    setLogoEnabled(true);
    setPagesElements((prev) => {
      const p1 = Array.isArray(prev[1]) ? prev[1] : [];
      const filtered = p1.filter((el) => !el.isAutoMasthead);
      const masthead = url
        ? { id: `logo_p1_${Date.now()}`, type: 'PICTURE', x: logoX, y: 12, width: logoW, height: logoH, imageUrl: url, objectFit: 'contain', isAutoMasthead: true }
        : { id: `logo_space_p1_${Date.now()}`, type: 'HEADLINE', x: logoX, y: 12, width: logoW, height: logoH, text: 'పత్రిక మెయిన్ లోగో', fontSize: 16, manualFontSize: true, fontFamily: selectedFont, color: '#b71c1c', bgColor: '#fffde7', textAlign: 'center', isAutoMasthead: true };
      return { ...prev, 1: [masthead, ...filtered] };
    });
  };

  const moveMainLogoBy = (dx = 0, dy = 0) => {
    setPagesElements((prev) => {
      const p1 = Array.isArray(prev[1]) ? prev[1] : [];
      return {
        ...prev,
        1: p1.map((el) => {
          if (!el.isAutoMasthead) return el;
          const maxX = Math.max(10, rawPaperWidth - (el.width || logoW) - 10);
          const nextY = Math.max(6, Math.min(180, (el.y || 12) + dy));
          return { ...el, x: Math.max(10, Math.min(maxX, (el.x || logoX) + dx)), y: nextY };
        })
      };
    });
  };

  const resizeMainLogoBy = (dw = 0, dh = 0) => {
    const nextW = Math.max(180, Math.min(rawPaperWidth - 48, mainLogoWidth + dw));
    const nextH = Math.max(54, Math.min(130, mainLogoHeight + dh));
    const nextX = Math.round((rawPaperWidth - nextW) / 2);
    const nextStripY = 12 + nextH + 10;
    setMainLogoWidth(nextW);
    setMainLogoHeight(nextH);
    setPagesElements((prev) => {
      const p1 = Array.isArray(prev[1]) ? prev[1] : [];
      return {
        ...prev,
        1: p1.map((el) => {
          if (el.isAutoMasthead) return { ...el, x: nextX, width: nextW, height: nextH, objectFit: 'contain' };
          if (el.isAutoTopStrip) return { ...el, y: nextStripY };
          return el;
        })
      };
    });
  };

  const syncBarsAcrossPages = (showHeader, showFooter, showPage1Logo, logoSrc, meta) => {
    const targetTotal = Math.max(1, Number(pageCount) || 1);
    const marginX = 20, fullW = Math.max(280, rawPaperWidth - marginX * 2);
    const volStr = meta?.volume || 'సంపుటి:02', issueStr = meta?.issue || 'సంచిక:307';
    const dateStr = meta?.dateText || 'మంగళవారం 15 డిసెంబర్ 2026';
    const priceStr = meta?.priceText || 'వెల:2', secStr = meta?.sectionLabel || 'జనరల్ వార్తలు';
    const customHeader = String(meta?.headerText || '').trim();

    setPagesElements((prev) => {
      const nextPages = { ...prev };
      for (let pNum = 1; pNum <= targetTotal; pNum++) {
        const existing = Array.isArray(prev[pNum]) ? prev[pNum] : [];
        const preserved = existing.filter((el) => !el.isAutoMasthead && !el.isAutoTopStrip && !el.isAutoBottomBar);
        const added = [], stamp = `sync_p${pNum}`;

        if (pNum === 1 && showPage1Logo) {
          added.push(logoSrc
            ? { id: `${stamp}_logo`, type: 'PICTURE', x: logoX, y: 12, width: logoW, height: logoH, imageUrl: logoSrc, objectFit: 'contain', isAutoMasthead: true }
            : { id: `${stamp}_logo_space`, type: 'HEADLINE', x: logoX, y: 12, width: logoW, height: logoH, text: 'పత్రిక మెయిన్ లోగో', fontSize: 16, manualFontSize: true, fontFamily: selectedFont, color: '#b71c1c', bgColor: '#fffde7', textAlign: 'center', isAutoMasthead: true });
        }
        if (showHeader) {
          const stripText = customHeader || (pNum === 1
            ? `${volStr}   ${issueStr}   ${dateStr}   పేజీలు:${targetTotal}   ${priceStr}`
            : `${pNum}   యువగళం   ${dateStr}   ${secStr}`);
          added.push({ id: `${stamp}_strip`, type: 'SUB_HEADLINE', x: marginX, y: pNum === 1 && showPage1Logo ? stripY : 14, width: fullW, height: 26, text: stripText, fontSize: 10, manualFontSize: true, fontFamily: selectedFont, boldStyle: 'EXTRA_BOLD', color: pNum === 1 ? '#000000' : '#ffffff', bgColor: pNum === 1 ? '#e3f2fd' : '#0d47a1', textAlign: 'center', singleLine: true, whiteSpace: 'pre', isAutoTopStrip: true });
        }
        if (showFooter) {
          const dotGroup = '🔵🩷🟡⚫';
          const footerText = `${dotGroup}        ${dotGroup}        ${dotGroup}        ${dotGroup}        ${dotGroup}`;
          added.push({
            id: `${stamp}_footer`,
            type: 'SUB_HEADLINE',
            x: marginX,
            y: Math.max(120, rawPaperHeight - 30),
            width: fullW,
            height: 24,
            text: footerText,
            fontSize: 10.5,
            manualFontSize: true,
            fontFamily: selectedFont,
            boldStyle: 'EXTRA_BOLD',
            color: '#111111',
            bgColor: '#f5f5f5',
            textAlign: 'justify',
            singleLine: true,
            whiteSpace: 'pre',
            isAutoBottomBar: true,
            isFullWidthFooter: true
          });
        }
        nextPages[pNum] = [...added, ...preserved];
      }
      return nextPages;
    });
  };

  useEffect(() => {
    if (!draftLoaded) return;
    syncBarsAcrossPages(headerBarEnabled, footerBarEnabled, logoEnabled && currentPage === 1, mainLogoUrl, paperMeta);
  }, [draftLoaded, headerBarEnabled, footerBarEnabled, logoEnabled, mainLogoUrl, paperMeta, pageCount, paperSize]);

  const handleAddVerticalDividers = (cols = guideLineCount, targetPageNum = currentPage) => {
    const pNum = Math.max(1, Number(targetPageNum) || 1);
    const numCols = Math.max(1, Math.min(12, Number(cols) || 7));
    const marginX = 28;
    const frameW = Math.max(200, rawPaperWidth - marginX * 2);

    const topFrameY = pNum === 1 && logoEnabled ? 6 : 12;
    const bottomFrameY = footerBarEnabled
      ? Math.max(220, rawPaperHeight - 30 + 24)
      : rawPaperHeight - 16;
    const frameH = Math.max(160, bottomFrameY - topFrameY);

    const guideTopY = pNum === 1 && logoEnabled ? stripY + 26 : 40;
    const guideBottomY = footerBarEnabled
      ? Math.max(200, rawPaperHeight - 30)
      : rawPaperHeight - 20;
    const guideH = Math.max(120, guideBottomY - guideTopY);

    setGuideLineCount(numCols);

    setPagesElements((prev) => {
      const els = Array.isArray(prev[pNum]) ? prev[pNum] : [];
      const clean = els.filter(
        (el) => !el.isAutoVerticalDivider && !el.isAutoPageBorder && !el.isAutoPageFrame
      );
      const lines = [];

      lines.push({
        id: `frame_${pNum}`,
        type: 'RECTANGLE',
        x: marginX,
        y: topFrameY,
        width: frameW,
        height: frameH,
        color: '#455a64',
        bgColor: 'transparent',
        borderWidth: 1,
        isAutoPageFrame: true,
        isGuideLine: true,
        hideOnPdfExport: true
      });

      const step = frameW / (numCols + 1);
      for (let i = 1; i <= numCols; i++) {
        lines.push({
          id: `guide_${pNum}_${i}`,
          type: 'DIVIDER',
          x: Math.round(marginX + step * i - 3.5),
          y: guideTopY,
          width: 7,
          height: guideH,
          color: 'transparent',
          isAutoVerticalDivider: true,
          isGuideLine: true,
          hideOnPdfExport: true
        });
      }

      return { ...prev, [pNum]: [...clean, ...lines] };
    });
  };

  useEffect(() => {
    if (!draftLoaded || !showGuideLines) return;
    const els = pagesElements[currentPage] || [];
    if (!els.some((el) => el.isAutoVerticalDivider)) {
      handleAddVerticalDividers(guideLineCount, currentPage);
    }
  }, [draftLoaded, showGuideLines, currentPage, paperSize, rawPaperWidth, rawPaperHeight, headerBarEnabled, footerBarEnabled, guideLineCount, pagesElements]);

  const handleToggleGuideLines = () => {
    setShowGuideLines((prev) => {
      const next = !prev;
      if (next) {
        const els = pagesElements[currentPage] || [];
        if (!els.some((el) => el.isAutoVerticalDivider)) {
          setTimeout(() => handleAddVerticalDividers(guideLineCount, currentPage), 0);
        }
      }
      return next;
    });
  };

  const alignGridsInColumn = (side = 'LEFT') => {
    const marginX = 28, colGap = 12;
    const colW = Math.floor((rawPaperWidth - marginX * 2 - colGap) / 2);
    const targetX = side === 'RIGHT' ? marginX + colW + colGap : marginX;
    let cursorY = currentPage === 1 && logoEnabled ? stripY + 42 : 56;
    updateElementsOnCurrentPage((els) =>
      els.map((el) => {
        if (!isNewsGridType(el.type)) return el;
        const h = Math.max(130, el.height || 180);
        const next = { ...el, x: targetX, y: cursorY, width: colW, height: h };
        cursorY += h + colGap;
        return next;
      })
    );
  };
  
  const handleAddExtraPage = () => {
    const nextTotal = totalPages + 1;
    setPageCount(nextTotal); setCurrentPage(nextTotal); setSelectedElementId(null);
    setLogoEnabled(false);
    if (isMobileView) { setShowMasterSetupPanel(false); setMobilePanel('CANVAS'); }
  };

  const scrollCanvasBy = (dx = 0, dy = 0) => {
    if (pageRef.current) pageRef.current.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
  };

  const handleSelectSinglePage = (pNum) => {
    const nextP = Math.max(1, Math.min(totalPages, Number(pNum) || 1));
    setCurrentPage(nextP);
    setSelectedElementId(null);
    if (nextP > 1) setLogoEnabled(false);
    if (isMobileView && !showMasterSetupPanel) setMobilePanel('CANVAS');
  };

  const handleNewMasterDesign = () => {
    const hasElements = Object.values(pagesElements).some((arr) => Array.isArray(arr) && arr.length > 0);
    if (hasElements && typeof window !== 'undefined' && !window.confirm('కొత్త మాస్టర్ లేఅవుట్ మొదలుపెట్టాలా?')) return;
    setTopTabMode('new-master'); setShowSavedMastersPanel(false); setShowMobileUploadModal(false);
    setShowMasterSetupPanel(true); setClippingDraft(null); setActiveMode('MASTER');
    setSelectedMasterId(''); setPagesElements({}); setSavedPagesMap({});
    setPendingGridPlacement(false); setLogoEnabled(true); setCurrentPage(1);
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

  const handleExportJSON = () => {
    const res = exportLayoutAsJsonFile({ paperSize, pageCount, currentPage, bgColor, textColor, selectedFont, fontSize, pagesElements, savedMasters, mainLogoUrl, mainLogoWidth, mainLogoHeight, paperMeta, guideLineCount, showGuideLines, lockSettings, savedPagesMap, logoEnabled, headerBarEnabled, footerBarEnabled });
    if (!res.ok) alert(res.error);
  };

  const handleTriggerImportJSON = () => {
    if (importFileInputRef.current) { importFileInputRef.current.value = ''; importFileInputRef.current.click(); }
  };

  const handleImportJSONFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const res = parseImportedLayoutJsonText(String(ev.target?.result || '{}'));
      if (!res.ok) return alert(res.error);
      const parsed = res.data;
      if (parsed.paperSize) setPaperSize(parsed.paperSize);
      if (parsed.pageCount) setPageCount(Number(parsed.pageCount) || 1);
      if (parsed.currentPage) setCurrentPage(Number(parsed.currentPage) || 1);
      if (parsed.bgColor) setBgColor(parsed.bgColor);
      if (parsed.textColor) setTextColor(parsed.textColor);
      if (parsed.selectedFont) setSelectedFont(parsed.selectedFont);
      if (parsed.fontSize) setFontSize(Number(parsed.fontSize) || 9);
      if (typeof parsed.mainLogoUrl === 'string') setMainLogoUrl(parsed.mainLogoUrl);
      if (typeof parsed.mainLogoWidth === 'number') setMainLogoWidth(parsed.mainLogoWidth);
      if (typeof parsed.mainLogoHeight === 'number') setMainLogoHeight(parsed.mainLogoHeight);
      if (parsed.paperMeta && typeof parsed.paperMeta === 'object') setPaperMeta((prev) => ({ ...prev, ...parsed.paperMeta }));
      if (parsed.pagesElements && typeof parsed.pagesElements === 'object') setPagesElements(parsed.pagesElements);
      if (typeof parsed.guideLineCount === 'number') setGuideLineCount(parsed.guideLineCount);
      if (typeof parsed.showGuideLines === 'boolean') setShowGuideLines(parsed.showGuideLines);
      if (parsed.lockSettings && typeof parsed.lockSettings === 'object') setLockSettings((prev) => ({ ...prev, ...parsed.lockSettings }));
      if (parsed.savedPagesMap && typeof parsed.savedPagesMap === 'object') setSavedPagesMap(parsed.savedPagesMap);
      setSelectedElementId(null);
      if (isMobileView) setMobilePanel('CANVAS');
      alert('JSON డేటా విజయవంతంగా ఇంపోర్ట్ అయింది!');
    };
    reader.readAsText(file);
  };

  const handleSaveNamedMasterLayout = () => {
    const defaultName = 'మాస్టర్ లేఅవుట్ ' + (savedMasters.length + 1);
    const enteredName = typeof window !== 'undefined' ? window.prompt('ఈ మాస్టర్ లేఅవుట్‌కు ఒక పేరు పెట్టండి:', defaultName) : defaultName;
    if (enteredName === null) return;
    const record = createNamedMasterRecord({ name: enteredName, savedMastersCount: savedMasters.length, paperSize, pageCount, bgColor, selectedFont, pagesElements });
    setSavedMasters((prev) => [record, ...prev]);
    setSelectedMasterId(record.id);
    if (isMobileView) { setShowMasterSetupPanel(false); setMobilePanel('CANVAS'); }
    setTopTabMode('saved-layouts'); setShowSavedMastersPanel(true);
    alert('"' + record.name + '" పేరుతో మాస్టర్ లేఅవుట్ సేవ్ అయింది!');
  };

  const handleSaveCurrentPageAndNext = () => {
    setSavedPagesMap((prev) => ({ ...prev, [currentPage]: true }));
    if (currentPage < totalPages) {
      const nextPage = currentPage + 1;
      setCurrentPage(nextPage);
      setLogoEnabled(false);
    }
  };

  const handleSaveFinalMasterDesign = () => {
    setSavedPagesMap((prev) => ({ ...prev, [currentPage]: true }));
    setPendingGridPlacement(false);
    handleSaveNamedMasterLayout();
    setShowMasterSetupPanel(false);
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const handleSelectSavedMaster = (masterObj) => {
    if (!masterObj) return;
    setSelectedMasterId(masterObj.id); setPaperSize(masterObj.paperSize || 'BROADSHEET');
    setPageCount(masterObj.pageCount || 1); setBgColor(masterObj.bgColor || '#ffffff');
    setSelectedFont(masterObj.selectedFont || 'Gidugu'); setPagesElements(masterObj.pagesElements || {});
    setCurrentPage(1); setSelectedElementId(null); openDailyLayout(masterObj.id);
    setActiveMode('DAILY'); setShowSavedMastersPanel(false);
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const getPageElements = (pageNum) => {
    const rawEls = pagesElements[pageNum] || [];
    const adjustedEls = rawEls
      .filter((el) => !(el.isGuideLine && !showGuideLines))
      .map((el) => {
        if (el.type === 'SUB_HEADLINE' && !el.singleLine) {
          return { ...el, height: computeSubHeadlineHeight(el.text || '', el.width || 300, el.fontSize || 14), hasTextShadow: el.hasTextShadow !== false };
        }
        return el.type === 'HEADLINE' ? { ...el, hasTextShadow: el.hasTextShadow !== false } : el;
      });
    if (pageNum === 1 && logoEnabled) {
      const mastheadEl = adjustedEls.find((el) => el.isAutoMasthead);
      const dynamicStripY = mastheadEl ? Math.max(100, (mastheadEl.y || 12) + (mastheadEl.height || logoH) + 10) : stripY;
      return adjustedEls.map((el) => (el.isAutoTopStrip ? { ...el, y: dynamicStripY } : el));
    }
    return adjustedEls;
  };

  const currentCanvasElements = getPageElements(currentPage);
  const selectedElementObj = currentCanvasElements.find((el) => el.id === selectedElementId) || null;
  const activeDisplayFontSize = typeof selectedElementObj?.fontSize === 'number' ? selectedElementObj.fontSize : fontSize;
  const activeDisplayFont = selectedElementObj?.fontFamily || selectedFont;

  const updateElementsOnPage = (pageNum, updaterFn) => {
    setPagesElements((prev) => ({ ...prev, [pageNum]: updaterFn(prev[pageNum] || []) }));
  };
  const updateElementsOnCurrentPage = (updaterFn) => updateElementsOnPage(currentPage, updaterFn);

  const pushDownOverlappingGrids = (els, gap = 14) => {
    const isMovableGrid = (item) =>
      item && !item.isAutoMasthead && !item.isAutoTopStrip && !item.isAutoBottomBar && !item.isGuideLine && isNewsGridType(item.type);

    const next = els.map((item) => ({ ...item }));
    const grids = next
      .filter(isMovableGrid)
      .sort((a, b) => (a.y || 0) - (b.y || 0));

    const yShifts = new Map();

    for (let i = 0; i < grids.length; i++) {
      const top = grids[i];
      const topX1 = top.x || 0;
      const topX2 = topX1 + (top.width || 200);
      const topY1 = top.y || 0;
      const topH = top.height || 140;
      const topY2 = topY1 + topH;

      for (let j = i + 1; j < grids.length; j++) {
        const bot = grids[j];
        const botX1 = bot.x || 0;
        const botX2 = botX1 + (bot.width || 200);
        const overlapsX = Math.min(topX2, botX2) - Math.max(topX1, botX1) > 24;
        if (!overlapsX) continue;

        const botY1 = bot.y || 0;
        if (botY1 < topY2 + gap) {
          const delta = (topY2 + gap) - botY1;
          bot.y = botY1 + delta;
          yShifts.set(bot.id, (yShifts.get(bot.id) || 0) + delta);
        }
      }
    }

    return next.map((item) => {
      if (isMovableGrid(item)) return item;
      const parentShift = item.parentRectId ? yShifts.get(item.parentRectId) : 0;
      if (!parentShift) return item;
      return { ...item, y: (item.y || 0) + parentShift };
    });
  };

  const handleUpdateSingleElement = (elementId, patch) =>
    updateElementsOnCurrentPage((els) => {
      const updated = els.map((el) => (el.id === elementId ? { ...el, ...patch } : el));
      return pushDownOverlappingGrids(updated, 14);
    });

  const handleResizeSelectedElement = (dw = 0, dh = 0) => {
    if (!selectedElementId) return;
    const marginX = 28;
    const maxRightX = rawPaperWidth - marginX;
    const numCols = Math.max(2, Number(guideLineCount) || 4);
    const colStep = (maxRightX - marginX) / numCols;

    updateElementsOnCurrentPage((els) => {
      const resized = els.map((el) => {
        if (el.id !== selectedElementId) return el;
        const startX = Math.max(marginX, Math.min(maxRightX - 80, el.x || marginX));
        const curW = el.width || colStep;

        if (dw !== 0) {
          const stepUnit = dw > 0 ? Math.max(Math.round(colStep / 2), dw) : -Math.max(Math.round(colStep / 2), Math.abs(dw));
          const candidateW = curW + stepUnit;
          const snappedW = Math.round(candidateW / (colStep / 2)) * (colStep / 2);
          const clampedW = Math.max(80, Math.min(maxRightX - startX, snappedW || candidateW));
          return { ...el, x: startX, width: clampedW };
        }

        return {
          ...el,
          height: Math.max(40, (el.height || 140) + dh),
          manualHeightLocked: true
        };
      });
      return pushDownOverlappingGrids(resized, 14);
    });
  };

  const handleArmNewsGridPlacement = () => {
    setSelectedShape(null);
    setActiveTool('POINTER');
    setPendingGridPlacement((prev) => !prev);
  };

  const handleSelectElement = (id) => {
    setSelectedElementId(id);
    if (!activeTool && !selectedShape) setActiveTool('POINTER');
  };

  const placeQuickNewsPayloadOnCurrentPage = (detail) => {
    if (!detail) return;
    const targetPage = Number(currentPage) || 1;
    const chosenFont = lockSettings.font ? selectedFont : (detail.fontFamily || selectedFont || 'Gidugu');
    const chosenColor = detail.fontColor || textColor || '#000000';
    const textLen = String(detail.bodyText || '').length;
    const lockedFontPt = textLen > 900 ? 7 : textLen > 550 ? 8 : 9;
    const bodyPt = lockSettings.dimensions ? lockedFontPt : (paperSize === 'A3 సైజ్' ? 9.5 : 9);

    setPagesElements((prev) => {
      const existingEls = Array.isArray(prev[targetPage]) ? [...prev[targetPage]] : [];
      const grids = existingEls.filter((item) => isNewsGridType(item.type));
      const targetGrid = grids.find((g) => !String(g?.text || '').trim()) || grids[0] || null;
      const baseStamp = Date.now(), gridId = targetGrid?.id || `quick_g_${baseStamp}`;
      const gridX = targetGrid?.x ?? 28, gridY = targetGrid?.y ?? (targetPage === 1 ? stripY + 42 : 56);
      const gridW = targetGrid?.width ?? 320, gridH = targetGrid?.height ?? 210;
      const nextBg = lockSettings.bgColor ? (targetGrid?.bgColor || 'transparent') : (detail.newsBgColor || 'transparent');

      let nextEls = targetGrid
        ? existingEls.map((item) => item.id !== targetGrid.id ? item : { ...item, text: detail.bodyText || item.text || '', fontFamily: chosenFont, color: chosenColor, bgColor: nextBg, fontSize: bodyPt, manualFontSize: true, textAlign: 'justify' })
        : [...existingEls, { id: gridId, type: detail.gridType || 'SINGLE_COL', x: gridX, y: gridY, width: gridW, height: gridH, text: detail.bodyText || '', fontFamily: chosenFont, color: chosenColor, bgColor: nextBg, fontSize: bodyPt, manualFontSize: true, textAlign: 'justify' }];
      if (detail.headline) {
        nextEls.push({ id: `${baseStamp}_hl`, type: 'HEADLINE', x: Math.max(22, gridX + 6), y: gridY + 4, width: Math.max(120, gridW - 12), height: lockSettings.dimensions ? 32 : 40, text: detail.headline, fontSize: lockSettings.dimensions ? 13 : Math.max(14, Math.min(22, calculateSingleLineFontSize(detail.headline, Math.max(120, gridW - 12), false))), manualFontSize: true, fontFamily: chosenFont, boldStyle: detail.boldStyle || 'EXTRA_BOLD', color: chosenColor, bgColor: 'transparent', hasTextShadow: true, parentRectId: gridId, singleLine: true });
      }
      return { ...prev, [targetPage]: pushDownOverlappingGrids(nextEls, 14) };
    });
    setClippingDraft(null); setSelectedElementId(null);
    if (isMobileView) setMobilePanel('CANVAS');
  };

  useEffect(() => {
    const onQuick = (e) => placeQuickNewsPayloadOnCurrentPage(e?.detail);
    window.addEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
    return () => window.removeEventListener('SATHVIKA_QUICK_NEWS_PLACE', onQuick);
  });

  const handleSelectShapeWithContext = (shapeName) => {
    setPendingGridPlacement(false);
    setSelectedShape(shapeName);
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

    const minTopY = activePage === 1 && logoEnabled ? stripY + 36 : 48;
    const marginX = 28;
    const maxRightX = rawPaperWidth - marginX;
    const numCols = Math.max(2, Number(guideLineCount) || 4);
    const colStep = (maxRightX - marginX) / numCols;
    const colIdx = Math.max(0, Math.min(numCols - 1, Math.floor((rawX - marginX) / colStep)));
    const snappedX = Math.round(marginX + colIdx * colStep + 7);
    const defaultGridW = Math.max(120, Math.min(maxRightX - snappedX, Math.round(colStep - 7)));
    const clickX = snappedX;
    const clickY = Math.max(minTopY, Math.min(rawPaperHeight - 240, Math.round(rawY)));
    const bodyPt = paperSize === 'A3 సైజ్' ? 9.5 : 9;

    if (pendingGridPlacement) {
      const newId = 'grid_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5);
      updateElementsOnPage(activePage, (els) => [
        ...els,
        {
          id: newId,
          type: 'SINGLE_COL',
          x: clickX,
          y: clickY,
          width: defaultGridW,
          height: 210,
          text: '',
          fontSize: bodyPt,
          manualFontSize: true,
          fontFamily: selectedFont,
          color: textColor,
          bgColor: 'transparent',
          textAlign: 'justify'
        }
      ]);
      setSelectedElementId(newId);
      return;
    }

    if (!selectedShape && activeTool !== 'TEXT') return;
    const newId = 'el_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const newEl = selectedShape
      ? { id: newId, type: selectedShape, x: clickX, y: clickY, width: selectedShape === 'DIVIDER' ? 320 : isNewsGridType(selectedShape) ? defaultGridW : 180, height: selectedShape === 'DIVIDER' ? 4 : isNewsGridType(selectedShape) ? 210 : 44, text: isNewsGridType(selectedShape) ? '' : 'కొత్త అంశం', fontSize: isNewsGridType(selectedShape) ? bodyPt : 16, manualFontSize: true, fontFamily: selectedFont, color: textColor, bgColor: 'transparent', textAlign: isNewsGridType(selectedShape) ? 'justify' : 'left' }
      : { id: newId, type: 'TEXT', x: clickX, y: clickY, width: 260, height: 48, text: 'ఇక్కడ టెక్స్ట్ రాయండి', fontSize: fontSize || 12, manualFontSize: true, fontFamily: selectedFont, color: textColor, bgColor: 'transparent', textAlign: 'left' };
    updateElementsOnPage(activePage, (els) => [...els, newEl]);
    setSelectedElementId(newId);
    setSelectedShape(null);
    setActiveTool('POINTER');
  };

  const renderRightStylePanelContent = () => (
    <RightStylePanel
      bgColor={bgColor} onBgColorChange={(c) => { setBgColor(c); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { bgColor: c }); }}
      textColor={textColor} onTextColorChange={(c) => { setTextColor(c); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { color: c }); }}
      selectedFont={activeDisplayFont} onFontChange={(f) => { setSelectedFont(f); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { fontFamily: f }); }}
      fontSize={activeDisplayFontSize} onFontSizeChange={(n) => { const v = Math.max(6, Math.min(200, Number(n) || 9)); setFontSize(v); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { fontSize: v, manualFontSize: true }); }}
      selectedElement={selectedElementObj}
      onUpdateSelectedElement={(patch) => selectedElementId && handleUpdateSingleElement(selectedElementId, patch)}
      onDeleteSelectedElement={() => { if (selectedElementId) { updateElementsOnCurrentPage((els) => els.filter((el) => el.id !== selectedElementId)); setSelectedElementId(null); } }}
      onClearCanvas={() => { if (typeof window !== 'undefined' && window.confirm('పేజీ ' + currentPage + 'లోని అంశాలన్నీ తొలగించాలా?')) { updateElementsOnCurrentPage(() => []); setSelectedElementId(null); } }}
    />
  );
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', overflowX: 'clip', background: '#1e1e1e' }}>
      <input ref={importFileInputRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={handleImportJSONFileChange} />

      {!isSetupFocusView && (
        <PanelGuard label="టాప్ ప్యానెల్">
          <TopPanel
            activeMode={topTabMode} onSelectMode={handleTopPanelModeSelect} savedLayoutsCount={savedMasters.length}
            isMobileView={isMobileView}
            activeMobileSection={topTabMode === 'tools-grids' ? 'tools-grids' : topTabMode === 'right-panel' ? 'right-panel' : topTabMode === 'white-paper' ? 'white-paper' : ''}
            onSelectMobileSection={(sec) => { setTopTabMode(sec); if (isMobileView) setShowMasterSetupPanel(false); setShowSavedMastersPanel(false); setShowMobileUploadModal(false); if (sec === 'white-paper') setMobilePanel('CANVAS'); else if (sec === 'tools-grids') setMobilePanel('TOOLS'); else if (sec === 'right-panel') setMobilePanel('STYLE'); }}
            renderMobileRightPanelContent={renderRightStylePanelContent} onExportJSON={handleExportJSON} onImportJSON={handleTriggerImportJSON}
          />
        </PanelGuard>
      )}

      <div style={{ background: '#1c1c1c', color: '#ddd', padding: '6px 10px', borderBottom: '1px solid #333', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span>పేపర్: <strong style={{ color: '#ffcc80' }}>{paperDisplayName}</strong> | మొత్తం: <strong style={{ color: '#80cbc4' }}>{totalPages}</strong> | పేజీ <strong>{currentPage}</strong></span>
          <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => setShowMasterSetupPanel((prev) => { const next = !prev; if (isMobileView) setMobilePanel(next ? 'SETUP' : 'CANVAS'); return next; })} style={{ padding: '3px 9px', background: showMasterSetupPanel ? '#ef6c00' : '#37474f', color: '#fff', border: '1px solid #ffcc80', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>📐 పేజీ సెటప్</button>
            {!isSetupFocusView && (
              <button type="button" onClick={() => { if (isMobileView) setMobilePanel('CANVAS'); setScrollFocusMode((p) => !p); }} style={{ padding: '3px 8px', background: scrollFocusMode ? '#2e7d32' : '#424242', color: '#fff', border: '1px solid #90caf9', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}>↕↔ స్క్రోల్/జూమ్</button>
            )}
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
            {savedMasters.map((m) => <button key={m.id} type="button" onClick={() => handleSelectSavedMaster(m)}>{m.name}</button>)}
          </div>
        </div>
      )}

      {showMobileUploadModal && <div style={{ background: '#fff', padding: '10px' }}><MobileToolbar onUploadClick={() => { setShowMobileUploadModal(false); if (isMobileView) setMobilePanel('CANVAS'); }} /></div>}

      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden', flexDirection: 'row' }}>
        {showMasterSetupPanel && (
          <PanelGuard label="మాస్టర్ పేజీ సెటప్">
            <div style={{ width: isMobileView ? '156px' : '270px', height: '100%', overflowY: 'auto', flexShrink: 0 }}>
              <MasterPageSetupPanel
                paperSize={paperSize} onPageSizeChange={setPaperSize} pageCount={pageCount} onPageCountChange={setPageCount}
                currentPage={currentPage} totalPages={totalPages} onSelectPage={handleSelectSinglePage}
                savedPagesMap={savedPagesMap} logoEnabled={logoEnabled} onToggleLogoEnabled={handleToggleLogoEnabled}
                mainLogoUrl={mainLogoUrl} onUploadMainLogo={handleUploadMainLogo}
                onClearMainLogo={() => handleUploadMainLogo('')} onMoveMainLogo={moveMainLogoBy} onResizeMainLogo={resizeMainLogoBy}
                paperMeta={paperMeta} onUpdatePaperMeta={(patch) => setPaperMeta((prev) => ({ ...prev, ...patch }))}
                headerBarEnabled={headerBarEnabled} onToggleHeaderBarEnabled={() => setHeaderBarEnabled((p) => !p)}
                footerBarEnabled={footerBarEnabled} onToggleFooterBarEnabled={() => setFooterBarEnabled((p) => !p)}
                onAddVerticalDividers={(n) => handleAddVerticalDividers(n, currentPage)}
                guideLineCount={guideLineCount} onGuideLineCountChange={setGuideLineCount}
                showGuideLines={showGuideLines} onToggleGuideLines={handleToggleGuideLines}
                pendingGridPlacement={pendingGridPlacement} onArmNewsGridPlacement={handleArmNewsGridPlacement}
                hasSelectedElement={Boolean(selectedElementId)} onResizeSelectedElement={handleResizeSelectedElement}
                onToggleSelectedGridCols={() => {
                  if (!selectedElementObj || !isNewsGridType(selectedElementObj.type)) return;
                  const nextType = selectedElementObj.type === 'DOUBLE_COL' ? 'SINGLE_COL' : 'DOUBLE_COL';
                  handleUpdateSingleElement(selectedElementObj.id, { type: nextType });
                }}
                onDeleteSelectedElement={() => {
                  if (!selectedElementId) return;
                  updateElementsOnCurrentPage((els) => els.filter((el) => el.id !== selectedElementId));
                  setSelectedElementId(null);
                }}
                onSaveCurrentPageAndNext={handleSaveCurrentPageAndNext} onSaveFinalMasterDesign={handleSaveFinalMasterDesign}
                selectedShape={selectedShape} onSelectShape={handleSelectShapeWithContext}
                onClose={() => { setPendingGridPlacement(false); setShowMasterSetupPanel(false); if (isMobileView) setMobilePanel('CANVAS'); }}
                compact={isMobileView}
              />
            </div>
          </PanelGuard>
        )}

        {!showMasterSetupPanel && (!isMobileView || mobilePanel === 'TOOLS') && (
          <PanelGuard label="లెఫ్ట్ సైడ్ ప్యానెల్">
            <div style={{ height: isMobileView ? '100%' : 'auto', overflowY: 'auto' }}>
              <LeftToolPanel
                isMobileView={isMobileView} activeTool={activeTool} selectedShape={selectedShape} selectedElement={selectedElementObj}
                totalPages={totalPages} savedLayoutsCount={savedMasters.length}
                lockSettings={lockSettings} onToggleLockSetting={handleToggleLockSetting}
                onAddPage={handleAddExtraPage}
                onOpenSavedMasters={() => { setShowMasterSetupPanel(false); setShowSavedMastersPanel(true); if (isMobileView) setMobilePanel('CANVAS'); }}
                onOpenPdfModal={() => setShowPdfModal(true)} onSelectTool={setActiveTool} onSelectShape={handleSelectShapeWithContext}
                onClearSelection={() => setSelectedElementId(null)} onUpdateSelectedElement={(patch) => selectedElementId && handleUpdateSingleElement(selectedElementId, patch)}
                onAutoPageSetup={() => {}} onMirrorGridSetupFromPageTwo={() => {}}
              />
            </div>
          </PanelGuard>
        )}

        {(showMasterSetupPanel || !isMobileView || mobilePanel === 'CANVAS') && (
          <div ref={pageRef} style={{ flex: 1, minWidth: 0, minHeight: 0, overflow: 'auto', background: '#3a3a3a', padding: '6px' }}>
            <div style={{ color: '#ffcc80', fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}>పేజీ {currentPage} / {totalPages} ({paperDisplayName})</div>
            <div style={{ width: `${Math.round(rawPaperWidth * effectiveScale)}px`, minHeight: `${Math.round(rawPaperHeight * effectiveScale)}px`, position: 'relative' }}>
              <div style={{ width: `${rawPaperWidth}px` }}>
                <PageCanvas
                  pageNumber={currentPage} bgColor={bgColor} selectedFont={selectedFont} dimensions={dimensions} scale={effectiveScale}
                  onCanvasClick={(e) => handleCanvasClickOnPage(e, currentPage)} canvasElements={currentCanvasElements}
                  onUpdateElement={(elId, patch) => updateElementsOnPage(currentPage, (els) => pushDownOverlappingGrids(els.map((el) => el.id === elId ? { ...el, ...patch } : el), 14))}
                  onDeleteElement={(id) => { updateElementsOnPage(currentPage, (els) => els.filter((el) => el.id !== id)); if (selectedElementId === id) setSelectedElementId(null); }}
                  selectedElementId={selectedElementId} onSelectElement={handleSelectElement} fontSize={activeDisplayFontSize}
                  isMasterDesignMode={activeMode === 'MASTER'} activeTool={activeTool || 'POINTER'} selectedShape={selectedShape}
                  onClearShape={() => setSelectedShape(null)} isMobileView={isMobileView}
                />
              </div>
            </div>
          </div>
        )}

        {!isMobileView && (
          <PanelGuard label="రైట్ స్టైల్ ప్యానెల్"><div style={{ overflowY: 'auto' }}>{renderRightStylePanelContent()}</div></PanelGuard>
        )}
      </div>

      {!isSetupFocusView && (
        <BottomStyleBar
          activeTool={activeTool || 'POINTER'} selectedElementId={selectedElementId}
          onBoldStyle={(v) => selectedElementId && handleUpdateSingleElement(selectedElementId, { boldStyle: v })}
          onUnderline={() => selectedElementId && handleUpdateSingleElement(selectedElementId, { underline: !selectedElementObj?.underline })}
          onAlign={(a) => selectedElementId && handleUpdateSingleElement(selectedElementId, { textAlign: a === 'justifyCenter' ? 'center' : a === 'justifyRight' ? 'right' : 'left' })}
        />
      )}

      {showPdfModal && (
        <ExportPdfModal onClose={() => setShowPdfModal(false)} pagesElements={pagesElements} paperSize={paperSize} bgColor={bgColor} selectedFont={selectedFont} />
      )}
    </div>
  );
}

export default function App() {
  return <PanelGuard label="మెయిన్ యాప్"><NewspaperStudioApp /></PanelGuard>;
}
