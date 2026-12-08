import React, { useState, useRef, useEffect } from 'react';
import { useMasterStore } from './store/useMasterStore';
import { MasterToolbar } from './components/Toolbars/MasterToolbar';
import { DailyToolbar } from './components/Toolbars/DailyToolbar';
import { MobileToolbar } from './components/Toolbars/MobileToolbar';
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

export default function App() {
  const { activeMode, openDailyLayout, setActiveMode } = useMasterStore();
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
  const [savedMasters, setSavedMasters] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_MASTERS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [showSavedMastersPanel, setShowSavedMastersPanel] = useState(false);
  const pageRef = useRef(null);

  const [screenWidth, setScreenWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);
  const isMobileView = screenWidth < 768;
  const [mobilePanel, setMobilePanel] = useState('CANVAS');
  const [zoomBoost, setZoomBoost] = useState(0);

  useEffect(() => {
    const onResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(SAVED_MASTERS_STORAGE_KEY, JSON.stringify(savedMasters)); } catch {}
  }, [savedMasters]);

  const dimensions = getPaperDimensionsFromSize(paperSize);
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;
  const fitScale = isMobileView ? Math.max(0.25, Math.min(1, (screenWidth - 24) / rawPaperWidth)) : 1;
  const effectiveScale = isMobileView ? Math.max(0.25, Math.min(1.5, +(fitScale + zoomBoost).toFixed(2))) : 1;

  const handleSaveNamedMasterLayout = () => {
    const defaultName = `మాస్టర్ లేఅవుట్ ${savedMasters.length + 1}`;
    const enteredName = typeof window !== 'undefined' ? window.prompt('ఈ మాస్టర్ లేఅవుట్‌కు ఒక పేరు పెట్టండి:', defaultName) : defaultName;
    if (enteredName === null) return;
    const finalName = (enteredName || '').trim() || defaultName;
    const record = {
      id: `master_${Date.now()}`, name: finalName, savedAt: new Date().toLocaleString('te-IN'),
      paperSize, pageCount: Number(pageCount) || 1, bgColor, selectedFont, pagesElements
    };
    setSavedMasters(prev => [record, ...prev]);
    setSelectedMasterId(record.id);
    setShowSavedMastersPanel(true);
    alert(`"${finalName}" పేరుతో మాస్టర్ లేఅవుట్ సేవ్ అయింది! డైలీ న్యూస్ & PDF కోసం సిద్ధంగా ఉంది.`);
  };

  const handleLoadMasterLayout = (masterId, goToDaily = false, openPdf = false) => {
    const found = savedMasters.find(item => item.id === masterId);
    if (!found) return;
    setSelectedMasterId(found.id);
    setPaperSize(found.paperSize || 'BROADSHEET');
    setPageCount(found.pageCount || 1);
    setCurrentPage(1);
    setBgColor(found.bgColor || '#ffffff');
    setSelectedFont(found.selectedFont || 'Gidugu');
    setPagesElements(found.pagesElements || {});
    setSelectedElementId(null);
    if (goToDaily) { openDailyLayout(found.id); setActiveMode('DAILY'); }
    if (openPdf) setShowPdfModal(true);
  };

  const syncPageTwoFromPageOne = (nextPage1Els) => {
    const continuedItems = buildPageTwoFlowElements(nextPage1Els, rawPaperWidth);
    setPagesElements(prev => {
      const existingPage2 = (prev[2] || []).filter(el => !el.isContinuedHeader && !el.isContinuedNews);
      const nextPageCount = continuedItems.length > 0 ? Math.max(Number(pageCount) || 1, 2) : pageCount;
      if (nextPageCount !== pageCount) setPageCount(nextPageCount);
      return { ...prev, 1: nextPage1Els, 2: [...continuedItems, ...existingPage2] };
    });
  };
  const currentCanvasElements = currentPage === 1
    ? (pagesElements[1] || []).map(el => {
        if (!isNewsGridType(el.type)) return el;
        const gridPt = el.fontSize || 12;
        const hasPhotoInside = (pagesElements[1] || []).some(
          p => (p.type === 'PICTURE' || p.type === 'CIRCLE_PHOTO') &&
            p.x < el.x + el.width && p.x + p.width > el.x && p.y < el.y + el.height && p.y + p.height > el.y
        );
        const info = splitPageOneNewsAndContinuation(el.text || '', el.width, el.height, gridPt, hasPhotoInside);
        return { ...el, fontSize: gridPt, text: info.hasContinuation ? info.page1Text : el.text };
      })
    : (pagesElements[currentPage] || []);

  const selectedElementObj = currentCanvasElements.find(el => el.id === selectedElementId) || null;
  const activeDisplayFontSize = selectedElementObj && typeof selectedElementObj.fontSize === 'number' ? selectedElementObj.fontSize : fontSize;
  const activeDisplayFont = selectedElementObj && selectedElementObj.fontFamily ? selectedElementObj.fontFamily : selectedFont;

  const updateElementsOnCurrentPage = (updaterFn) => {
    setPagesElements(prev => {
      const baseEls = prev[currentPage] || [];
      const nextEls = updaterFn(baseEls);
      if (currentPage === 1) {
        const continuedItems = buildPageTwoFlowElements(nextEls, rawPaperWidth);
        const existingPage2 = (prev[2] || []).filter(el => !el.isContinuedHeader && !el.isContinuedNews);
        return { ...prev, 1: nextEls, 2: [...continuedItems, ...existingPage2] };
      }
      return { ...prev, [currentPage]: nextEls };
    });
  };

  const handleUpdateSingleElement = (elementId, patch) => {
    updateElementsOnCurrentPage(els => els.map(el => el.id === elementId ? { ...el, ...patch } : el));
  };

  const handleSelectElement = (id) => {
    setSelectedElementId(id);
    if (!id) return;
    const found = (pagesElements[currentPage] || []).find(el => el.id === id);
    if (found) {
      if (typeof found.fontSize === 'number') setFontSize(found.fontSize);
      if (found.fontFamily) setSelectedFont(found.fontFamily);
    }
  };

  const handleAutoPageSetup = () => {
    const pageEls = pagesElements[currentPage] || [];
    const baseBodyPt = paperSize === 'BROADSHEET' ? 11 : (paperSize === 'A3 సైజ్' ? 10 : 11);
    let yCursor = 75;
    const fittedEls = pageEls.map((el) => {
      if (!isNewsGridType(el.type)) return el;
      const textLen = (el.text || '').length;
      const maxW = Math.max(160, rawPaperWidth - 60);
      const w = Math.min(maxW, Math.max(150, el.width || 240));
      const charsPerLine = Math.max(18, Math.floor((w - 16) / (baseBodyPt * 0.78)));
      const neededLines = Math.max(5, Math.ceil(textLen / charsPerLine) + 1);
      const neededHeight = Math.min(Math.max(140, rawPaperHeight - yCursor - 40), Math.max(130, neededLines * (baseBodyPt * 1.4) + 28));
      const updated = { ...el, x: Math.max(20, Math.min(rawPaperWidth - w - 20, el.x || 30)), y: yCursor, width: w, height: neededHeight, fontSize: baseBodyPt, manualFontSize: true };
      yCursor += neededHeight + 16;
      return updated;
    });
    if (currentPage === 1) syncPageTwoFromPageOne(fittedEls);
    else setPagesElements(prev => ({ ...prev, [currentPage]: fittedEls }));
    setFontSize(baseBodyPt);
    alert(`ఆటో పేజీ సెటప్ పూర్తయింది! బాడీ సైజ్ ${baseBodyPt}pt గా సెట్ అయింది.`);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId !== null) {
        if (['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
        updateElementsOnCurrentPage(els => els.filter(el => el.id !== selectedElementId));
        setSelectedElementId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedElementId, currentPage, pagesElements, pageCount]);
    const handleCanvasClick = (e) => {
    if (!selectedShape) return;
    const canvasRect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(20, Math.min(rawPaperWidth - 60, (e.clientX - canvasRect.left) / effectiveScale));
    const y = Math.max(20, Math.min(rawPaperHeight - 60, (e.clientY - canvasRect.top) / effectiveScale));

    const isHeadline = selectedShape === 'HEADLINE';
    const isSubHeadline = selectedShape === 'SUB_HEADLINE';
    const isPhoto = selectedShape === 'PICTURE' || selectedShape === 'CIRCLE_PHOTO';
    const isCirclePhoto = selectedShape === 'CIRCLE_PHOTO';
    const isGrid = isNewsGridType(selectedShape);
    const basePageEls = pagesElements[currentPage] || [];
    const targetGrid = (isHeadline || isSubHeadline || isPhoto) ? findTargetNewsGrid(basePageEls, x, y) : null;

    let photoWidth = isCirclePhoto ? 115 : 135;
    let photoHeight = isCirclePhoto ? 115 : 110;
    let photoX = Math.max(20, Math.min(rawPaperWidth - photoWidth - 20, x - 60));
    let photoY = Math.max(20, Math.min(rawPaperHeight - photoHeight - 20, y - 50));

    if (isPhoto && targetGrid) {
      const autoW = Math.max(80, Math.min(Math.round(targetGrid.width * 0.4), 165));
      photoWidth = autoW;
      photoHeight = isCirclePhoto ? autoW : Math.max(70, Math.min(Math.round(targetGrid.height * 0.52), 140));
      photoX = Math.max(20, Math.min(rawPaperWidth - photoWidth - 20, targetGrid.x + Math.max(4, targetGrid.width - photoWidth - 6)));
      photoY = Math.max(20, Math.min(rawPaperHeight - photoHeight - 20, targetGrid.y + 4));
    }

    const gridDims = selectedShape === 'SINGLE_COL' ? [185, 220]
      : (selectedShape === 'DOUBLE_COL' ? [360, 220]
        : ((selectedShape === 'L_SHAPE' || selectedShape === 'L_SHAPE_OPP') ? [360, 250] : [240, 180]));
    const maxGridW = Math.max(140, rawPaperWidth - 40);
    const linkedWidth = targetGrid ? Math.min(targetGrid.width, maxGridW) : Math.min(maxGridW, (isHeadline || isSubHeadline ? 320 : (isGrid ? gridDims[0] : photoWidth)));
    const linkedX = targetGrid ? Math.max(20, Math.min(rawPaperWidth - linkedWidth - 20, targetGrid.x)) : Math.max(20, Math.min(rawPaperWidth - linkedWidth - 20, x - 90));

    let nextY = targetGrid ? targetGrid.y : Math.max(20, y - 25);
    if ((isHeadline || isSubHeadline) && targetGrid) {
      const headers = basePageEls.filter(el => (el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE') && (el.parentRectId === targetGrid.id || Math.abs(el.x - targetGrid.x) < 25));
      if (headers.length > 0) nextY = Math.max(...headers.map(h => h.y + h.height));
    }

    const defaultText = isHeadline ? 'హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...' : (isSubHeadline ? 'సబ్-హెడ్‌లైన్ టైప్ చేయండి...' : '');
    const autoSize = isHeadline ? calculateSingleLineFontSize(defaultText, linkedWidth, false) : (isSubHeadline ? calculateSingleLineFontSize(defaultText, linkedWidth, true) : 12);
    const rawH = selectedShape === 'DIVIDER' ? 4 : (isPhoto ? photoHeight : (isHeadline ? 42 : (isSubHeadline ? 32 : gridDims[1])));

    const newEl = {
      id: Date.now(), type: selectedShape, x: isPhoto ? photoX : linkedX, y: isPhoto ? photoY : nextY,
      width: isPhoto ? photoWidth : linkedWidth, height: Math.max(4, Math.min(Math.max(20, rawPaperHeight - 40 - (isPhoto ? photoY : nextY)), rawH)),
      text: '', fontSize: autoSize, manualFontSize: isHeadline || isSubHeadline, fontFamily: selectedFont,
      color: textColor, bgColor: 'transparent', parentRectId: targetGrid ? targetGrid.id : null, singleLine: isHeadline || isSubHeadline
    };

    updateElementsOnCurrentPage(els => [...els, newEl]);
    setSelectedElementId(newEl.id);
    setSelectedShape(null);
    setActiveTool('POINTER');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: '#1e1e1e' }}>
      {activeMode === 'MASTER' ? (
        <MasterToolbar paperSize={paperSize} pageCount={pageCount} savedMastersCount={savedMasters.length}
          onSaveMaster={handleSaveNamedMasterLayout} onToggleSavedMasters={() => setShowSavedMastersPanel(p => !p)}
          onOpenDaily={() => setActiveMode('DAILY')} onOpenPdf={() => setShowPdfModal(true)} />
      ) : (
        <DailyToolbar activeMasterName={savedMasters.find(m => m.id === selectedMasterId)?.name || 'మాస్టర్ లేఅవుట్'}
          onBackToMaster={() => setActiveMode('MASTER')} onOpenPdf={() => setShowPdfModal(true)} />
      )}
      {isMobileView && <MobileToolbar activePanel={mobilePanel} onSelectPanel={setMobilePanel} zoomPercent={Math.round(effectiveScale * 100)}
        onZoomIn={() => setZoomBoost(z => Math.min(0.6, +(z + 0.1).toFixed(2)))} onZoomOut={() => setZoomBoost(z => Math.max(-0.5, +(z - 0.1).toFixed(2)))} onResetZoom={() => setZoomBoost(0)} />}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {(!isMobileView || mobilePanel === 'TOOLS') && (
          <LeftToolPanel activeTool={activeTool} selectedShape={selectedShape} selectedElement={selectedElementObj}
            onSelectTool={setActiveTool} onSelectShape={setSelectedShape}
            onUpdateSelectedElement={(patch) => selectedElementId && handleUpdateSingleElement(selectedElementId, patch)}
            onPageSizeChange={setPaperSize} onPageCountChange={setPageCount} onAutoPageSetup={handleAutoPageSetup} />
        )}
        {(!isMobileView || mobilePanel === 'CANVAS') && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '6px 12px', background: '#252525', color: '#fff', display: 'flex', gap: '8px', alignItems: 'center', fontSize: '12px' }}>
              <span>పేజీ:</span>
              {[...Array(Math.max(1, Number(pageCount) || 1))].map((_, i) => (
                <button key={i + 1} onClick={() => setCurrentPage(i + 1)}
                  style={{ padding: '3px 9px', borderRadius: '3px', border: 'none', cursor: 'pointer', background: currentPage === i + 1 ? '#d32f2f' : '#444', color: '#fff' }}>
                  {i + 1}
                </button>
              ))}
            </div>
            <div ref={pageRef} style={{ flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center' }}>
              <PageCanvas pageNumber={currentPage} bgColor={bgColor} selectedFont={selectedFont} dimensions={dimensions}
                onCanvasClick={handleCanvasClick} canvasElements={currentCanvasElements}
                onUpdateElement={handleUpdateSingleElement}
                onDeleteElement={(id) => { updateElementsOnCurrentPage(els => els.filter(el => el.id !== id)); if (selectedElementId === id) setSelectedElementId(null); }}
                selectedElementId={selectedElementId} onSelectElement={handleSelectElement} fontSize={activeDisplayFontSize}
                isMasterDesignMode={activeMode === 'MASTER'} activeTool={activeTool} selectedShape={selectedShape}
                onClearShape={() => setSelectedShape(null)} isMobileView={isMobileView} />
            </div>
          </div>
        )}
        {(!isMobileView || mobilePanel === 'STYLE') && (
          <RightStylePanel selectedFont={activeDisplayFont} fontSize={activeDisplayFontSize}
            onSelectFont={(f) => { setSelectedFont(f); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { fontFamily: f }); window.dispatchEvent(new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'FONT_FAMILY', value: f, targetId: selectedElementId } })); }}
            onFontSizeChange={(s) => { setFontSize(s); if (selectedElementId) handleUpdateSingleElement(selectedElementId, { fontSize: s, manualFontSize: true }); }}
            onColorSelect={(type, color, mode) => { if (type === 'LIGHT' && !selectedElementId && mode !== 'TEXT_ONLY') setBgColor(color); else if (selectedElementId) handleUpdateSingleElement(selectedElementId, type === 'LIGHT' && mode !== 'TEXT_ONLY' ? { bgColor: color } : { color }); }} />
        )}
      </div>
      <BottomStyleBar activeTool={activeTool} selectedElementId={selectedElementId}
        onBoldStyle={(v) => { if (selectedElementId) handleUpdateSingleElement(selectedElementId, { boldStyle: v }); window.dispatchEvent(new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'BOLD', value: v, targetId: selectedElementId } })); }}
        onUnderline={() => { if (selectedElementId) handleUpdateSingleElement(selectedElementId, { underline: !selectedElementObj?.underline }); window.dispatchEvent(new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'UNDERLINE', targetId: selectedElementId } })); }}
        onAlign={(a) => { if (selectedElementId) handleUpdateSingleElement(selectedElementId, { textAlign: a === 'justifyCenter' ? 'center' : (a === 'justifyRight' ? 'right' : 'left') }); }} />
      {showPdfModal && <ExportPdfModal onClose={() => setShowPdfModal(false)} pagesElements={pagesElements} paperSize={paperSize} bgColor={bgColor} selectedFont={selectedFont} />}
    </div>
  );
              }
