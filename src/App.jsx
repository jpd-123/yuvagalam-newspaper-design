import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import TopPanel from './components/Panels/TopPanel';
import { LeftToolPanel } from './components/Panels/LeftToolPanel';
import { RightStylePanel } from './components/Panels/RightStylePanel';
import { BottomStyleBar } from './components/Panels/BottomStyleBar';
import MasterPageSetupPanel from './components/Panels/MasterPageSetupPanel';
import PageCanvas from './components/Canvas/PageCanvas';
import { ExportPdfModal } from './components/Modals/ExportPdfModal';
import { MobileToolbar } from './components/Toolbars/MobileToolbar';
import {
  DEFAULT_PAPER_META,
  PAPER_DIMENSIONS,
  PAGE_MARGIN_X,
  HAIRLINE_WHITE_SHADOW,
  isNewsGridType,
  getColumnBoxes,
  getPageVerticalBounds,
  clampElementToPageBounds,
  lockElementsWithinPageBottom,
  createDefaultPagesElements,
  buildAutoMastheadElements,
  buildAutoTopStripElement,
  buildAutoBottomBarElement,
  buildVerticalDividerElements,
  buildMasterSnapshotFromState,
  parseImportedMasterPayload
} from './utils/appLayoutHelpers';
import {
  loadInitialStudioState,
  persistStudioState,
  STORAGE_KEY_MASTERS
} from './utils/layoutStorageHelper';
import { preserveNewsFields } from './utils/leftToolPanelHelper';

const DEFAULT_LOCK_SETTINGS = { font: false, color: false, bgColor: false, dimensions: false };

class PanelErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, errorMsg: '' }; }
  static getDerivedStateFromError(error) { return { hasError: true, errorMsg: error?.message || 'Panel render error' }; }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '10px', background: '#3b1d1d', color: '#ffccbc', fontSize: '11px' }}>
          <strong>{this.props.label || 'ప్యానెల్'} లోపం:</strong> {this.state.errorMsg}
          <button type="button" onClick={() => this.setState({ hasError: false, errorMsg: '' })} style={{ marginLeft: '8px' }}>రీలోడ్</button>
        </div>
      );
    }
    return this.props.children;
  }
}
