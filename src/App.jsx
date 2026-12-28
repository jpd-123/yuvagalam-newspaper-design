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
  getPaperDimensionsFromSize
} from './utils/appLayoutHelpers';
import {
  getPageVerticalBounds,
  clampElementToPageBounds,
  computeExpandRightSafe,
  reflowGridsForPaperChange,
  buildVerticalDividerElements,
  buildMastheadSideSlotElement,
  pushDownOverlappingGrids
} from './utils/pageSetupHelper';
import {
  loadSavedMastersFromStorage, saveSavedMastersToStorage,
  loadAutoDraftFromStorage, saveAutoDraftToStorage, clearAutoDraftFromStorage,
  exportLayoutAsJsonFile, parseImportedLayoutJsonText, createNamedMasterRecord
} from './utils/layoutStorageHelper';
import { preserveNewsFields } from './utils/leftToolPanelHelper';

export { isNewsGridType, calculateSingleLineFontSize } from './utils/appLayoutHelpers';

const PAGE_MARGIN_X = 24;
const STYLE_KEY_MAP = { H: 'headlineStyle', Sub: 'subStyle', Date: 'dateStyle', Body: 'bodyStyle' };
const HAIRLINE_WHITE_SHADOW =
  '0 0 1px #ffffff, 0 0 1.5px #ffffff, -0.6px -0.6px 0 #ffffff, 0.6px -0.6px 0 #ffffff, -0.6px 0.6px 0 #ffffff, 0.6px 0.6px 0 #ffffff';

function lockElementsWithinPageBottom(els, opts) {
  if (!Array.isArray(els) || els.length === 0) return [];
  const { bottomLockY } = getPageVerticalBounds(opts);
  const clamped = els.map((el) => preserveNewsFields(el, clampElementToPageBounds(el, opts)));
  const pushed = pushDownOverlappingGrids(clamped, 14);
  return pushed.map((el) => {
    if (!el || el.isGuideLine || el.isAutoTopStrip || el.isAutoBottomBar || el.isAutoMasthead) return el;
    const h = el.height || 140;
    const maxY = Math.max(48, bottomLockY - h);
    if ((el.y || 0) > maxY) {
      const nextY = maxY;
      const nextH = Math.max(40, Math.min(h, bottomLockY - nextY));
      return { ...el, y: nextY, height: nextH };
    }
    return el;
  });
}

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
  const [activeField, setActiveField] = useState('H');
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
      if (parsed.textColor) setTextColor('#000000');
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
