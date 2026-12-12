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
import {
  jumpToPageCard,
  scrollCanvasContainer,
  isElementSelectionBlocked
} from './utils/canvasScrollLockHelper';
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

  const [savedMasters, setSavedMasters] = useState(() => loadSavedMastersFromStorage());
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
