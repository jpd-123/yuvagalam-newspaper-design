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
