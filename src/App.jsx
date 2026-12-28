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
