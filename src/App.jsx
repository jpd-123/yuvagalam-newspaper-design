import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  calculateSingleLineFontSize,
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
  STORAGE_KEY_MASTERS,
  STORAGE_KEY_ACTIVE_MASTER
} from './utils/layoutStorageHelper';
import { preserveNewsFields } from './utils/leftToolPanelHelper';

const DEFAULT_LOCK_SETTINGS = {
  font: false,
  color: false,
  bgColor: false,
  dimensions: false
};

class PanelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'Panel render error' };
  }
  componentDidCatch(error) {
    if (typeof console !== 'undefined' && console.error) {
      console.error('PanelErrorBoundary:', this.props.label, error);
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '10px', background: '#3b1d1d', color: '#ffccbc', border: '1px solid #ff8a65', borderRadius: '4px', fontSize: '11px' }}>
          <strong>{this.props.label || 'ప్యానెల్'} లోపం:</strong> {this.state.errorMsg}
          <button type="button" onClick={() => this.setState({ hasError: false, errorMsg: '' })} style={{ marginLeft: '8px', padding: '2px 6px', cursor: 'pointer' }}>
            రీలోడ్
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function PanelGuard({ label, children }) {
  return <PanelErrorBoundary label={label}>{children}</PanelErrorBoundary>;
}
