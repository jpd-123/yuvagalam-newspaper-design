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

  const [savedMasters, setSavedMasters] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_MASTERS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [showSavedMastersPanel, setShowSavedMastersPanel] = useState(false);
  const pageRef = useRef(null);

  const [screenWidth, setScreenWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const isMobileView = screenWidth < 768;

  const [mobilePanel, setMobilePanel] = useState('CANVAS');
  const [zoomBoost, setZoomBoost] = useState(0);

  useEffect(() => {
    const onResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_MASTERS_STORAGE_KEY, JSON.stringify(savedMasters));
    } catch {}
  }, [savedMasters]);

  const dimensions = getPaperDimensionsFromSize(paperSize);
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;
  const fitScale = isMobileView
    ? Math.max(0.28, Math.min(1, (screenWidth - 20) / rawPaperWidth))
    : 1;
  const effectiveScale = isMobileView
    ? Math.max(0.28, Math.min(1.5, +(fitScale + zoomBoost).toFixed(2)))
    : 1;

  const handleSaveNamedMasterLayout = () => {
    const defaultName = `మాస్టర్ లేఅవుట్ ${savedMasters.length + 1}`;
    const enteredName =
      typeof window !== 'undefined'
        ? window.prompt('ఈ మాస్టర్ లేఅవుట్‌కు ఒక పేరు పెట్టండి:', defaultName)
        : defaultName;
    if (enteredName === null) return;
    const finalName = (enteredName || '').trim() || defaultName;
    const record = {
      id: `master_${Date.now()}`,
      name: finalName,
      savedAt: new Date().toLocaleString('te-IN'),
      paperSize,
      pageCount: Number(pageCount) || 1,
      bgColor,
      selectedFont,
      pagesElements
    };
    setSavedMasters((prev) => [record, ...prev]);
    setSelectedMasterId(record.id);
    setShowSavedMastersPanel(true);
    alert(`"${finalName}" పేరుతో మాస్టర్ లేఅవుట్ సేవ్ అయింది!`);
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
  const currentCanvasElements =
    currentPage === 1
      ? (pagesElements[1] || []).map((el) => {
          if (!isNewsGridType(el.type)) return el;
          const gridPt = el.fontSize || 12;
          const hasPhotoInside = (pagesElements[1] || []).some(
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
        })
      : pagesElements[currentPage] || [];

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

  const updateElementsOnCurrentPage = (updaterFn) => {
    setPagesElements((prev) => {
      const nextEls = updaterFn(prev[currentPage] || []);
      if (currentPage === 1) {
        const continuedItems = buildPageTwoFlowElements(nextEls, rawPaperWidth);
        const existingPage2 = (prev[2] || []).filter(
          (el) => !el.isContinuedHeader && !el.isContinuedNews
        );
        return { ...prev, 1: nextEls, 2: [...continuedItems, ...existingPage2] };
      }
      return { ...prev, [currentPage]: nextEls };
    });
  };

  const handleUpdateSingleElement = (elementId, patch) =>
    updateElementsOnCurrentPage((els) =>
      els.map((el) => (el.id === elementId ? { ...el, ...patch } : el))
    );

  const handleSelectElement = (id) => {
    setSelectedElementId(id);
    const found = (pagesElements[currentPage] || []).find((el) => el.id === id);
    if (found) {
      if (typeof found.fontSize === 'number') setFontSize(found.fontSize);
      if (found.fontFamily) setSelectedFont(found.fontFamily);
    }
  };

  const handleAutoPageSetup = () => {
    const pageEls = pagesElements[currentPage] || [];
    const baseBodyPt =
      paperSize === 'BROADSHEET' ? 11 : paperSize === 'A3 సైజ్' ? 10 : 11;
    let yCursor = 80;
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
        Math.max(140, rawPaperHeight - yCursor - 40),
        Math.max(130, neededLines * (baseBodyPt * 1.4) + 28)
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

  const handleCanvasClick = (e) => {
    if (!selectedShape) return;
    const canvasRect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(
      24,
      Math.min(rawPaperWidth - 80, (e.clientX - canvasRect.left) / effectiveScale)
    );
    const y = Math.max(
      24,
      Math.min(rawPaperHeight - 80, (e.clientY - canvasRect.top) / effectiveScale)
    );

    const isHeadline = selectedShape === 'HEADLINE';
    const isSubHeadline = selectedShape === 'SUB_HEADLINE';
    const isPhoto = selectedShape === 'PICTURE' || selectedShape === 'CIRCLE_PHOTO';
    const isCirclePhoto = selectedShape === 'CIRCLE_PHOTO';
    const isGrid = isNewsGridType(selectedShape);
    const basePageEls = pagesElements[currentPage] || [];
    const targetGrid =
      isHeadline || isSubHeadline || isPhoto
        ? findTargetNewsGrid(basePageEls, x, y)
        : null;

    let photoW = isCirclePhoto ? 110 : 130;
    let photoH = isCirclePhoto ? 110 : 105;
    let photoX = Math.max(24, Math.min(rawPaperWidth - photoW - 24, x - 50));
    let photoY = Math.max(24, Math.min(rawPaperHeight - photoH - 24, y - 40));

    if (isPhoto && targetGrid) {
      const autoW = Math.max(80, Math.min(Math.round(targetGrid.width * 0.36), 150));
      photoW = autoW;
      photoH = isCirclePhoto
        ? autoW
        : Math.max(70, Math.min(Math.round(targetGrid.height * 0.5), 130));
      photoX = Math.max(
        24,
        Math.min(rawPaperWidth - photoW - 24, targetGrid.x + Math.max(6, targetGrid.width - photoW - 8))
      );
      photoY = Math.max(24, Math.min(rawPaperHeight - photoH - 24, targetGrid.y + 6));
    }

    const gridDims =
      selectedShape === 'SINGLE_COL'
        ? [260, 200]
        : selectedShape === 'DOUBLE_COL'
          ? [420, 220]
          : selectedShape === 'L_SHAPE' || selectedShape === 'L_SHAPE_OPP'
            ? [420, 250]
            : [260, 180];

    const maxW = Math.max(160, rawPaperWidth - 48);
    const linkedWidth = targetGrid
      ? Math.min(targetGrid.width, maxW)
      : Math.min(maxW, isHeadline || isSubHeadline ? 340 : isGrid ? gridDims[0] : photoW);
    const linkedX = targetGrid
      ? Math.max(24, Math.min(rawPaperWidth - linkedWidth - 24, targetGrid.x))
      : 24;

    let nextY = targetGrid ? targetGrid.y : Math.max(75, y - 20);
    if ((isHeadline || isSubHeadline) && targetGrid) {
      const headers = basePageEls.filter(
        (el) =>
          (el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE') &&
          (el.parentRectId === targetGrid.id || Math.abs(el.x - targetGrid.x) < 25)
      );
      if (headers.length > 0) nextY = Math.max(...headers.map((h) => h.y + h.height));
    }

    const defaultText = isHeadline
      ? 'హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...'
      : isSubHeadline
        ? 'సబ్-హెడ్‌లైన్ టైప్ చేయండి...'
        : '';
    const autoSize = isHeadline
      ? calculateSingleLineFontSize(defaultText, linkedWidth, false)
      : isSubHeadline
        ? calculateSingleLineFontSize(defaultText, linkedWidth, true)
        : 12;
    const rawH =
      selectedShape === 'DIVIDER'
        ? 4
        : isPhoto
          ? photoH
          : isHeadline
            ? 42
            : isSubHeadline
              ? 32
              : gridDims[1];

    const newEl = {
      id: Date.now(),
      type: selectedShape,
      x: isPhoto ? photoX : linkedX,
      y: isPhoto ? photoY : nextY,
      width: isPhoto ? photoW : linkedWidth,
      height: Math.max(
        4,
        Math.min(Math.max(20, rawPaperHeight - 48 - (isPhoto ? photoY : nextY)), rawH)
      ),
      text: '',
      fontSize: autoSize,
      manualFontSize: isHeadline || isSubHeadline,
      fontFamily: selectedFont,
      color: textColor,
      bgColor: 'transparent',
      parentRectId: targetGrid ? targetGrid.id : null,
      singleLine: isHeadline || isSubHeadline
    };

    updateElementsOnCurrentPage((els) => [...els, newEl]);
    setSelectedElementId(newEl.id);
    setSelectedShape(null);
    setActiveTool('POINTER');
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const tabBtnStyle = (active, activeBg) => ({
    flex: 1,
    padding: '9px 6px',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '12px',
    background: active ? activeBg : '#383838',
    color: '#fff'
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#1e1e1e' }}>
      <PanelGuard label="టాప్ టూల్‌బార్">
        {activeMode === 'MASTER' ? (
          <MasterToolbar
            paperSize={paperSize}
            pageCount={pageCount}
            savedMastersCount={savedMasters.length}
            onSaveMaster={handleSaveNamedMasterLayout}
            onToggleSavedMasters={() => setShowSavedMastersPanel((p) => !p)}
            onOpenDaily={() => {
              openDailyLayout(selectedMasterId || 'default');
              setActiveMode('DAILY');
            }}
            onOpenPdf={() => setShowPdfModal(true)}
          />
        ) : (
          <DailyToolbar
            activeMasterName={
              savedMasters.find((m) => m.id === selectedMasterId)?.name || 'మాస్టర్ లేఅవుట్'
            }
            onBackToMaster={() => setActiveMode('MASTER')}
            onOpenPdf={() => setShowPdfModal(true)}
          />
        )}
      </PanelGuard>

      {showSavedMastersPanel && savedMasters.length > 0 && (
        <div
          style={{
            background: '#263238',
            color: '#fff',
            padding: '8px 14px',
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            alignItems: 'center',
            fontSize: '12px'
          }}
        >
          <strong>సేవ్డ్ మాస్టర్లు:</strong>
          {savedMasters.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setSelectedMasterId(m.id);
                setPaperSize(m.paperSize || 'BROADSHEET');
                setPageCount(m.pageCount || 1);
                setBgColor(m.bgColor || '#ffffff');
                setSelectedFont(m.selectedFont || 'Gidugu');
                setPagesElements(m.pagesElements || {});
                setCurrentPage(1);
              }}
              style={{
                padding: '4px 8px',
                background: selectedMasterId === m.id ? '#2e7d32' : '#455a64',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              {m.name}
            </button>
          ))}
        </div>
      )}

      {isMobileView && (
        <div
          style={{
            background: '#181818',
            padding: '8px 10px',
            borderBottom: '1px solid #333',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', gap: '6px' }}>
            <button onClick={() => setMobilePanel('CANVAS')} style={tabBtnStyle(mobilePanel === 'CANVAS', '#2e7d32')}>
              📄 వైట్ పేపర్ వ్యూ
            </button>
            <button onClick={() => setMobilePanel('TOOLS')} style={tabBtnStyle(mobilePanel === 'TOOLS', '#1976d2')}>
              🛠 టూల్స్ & గ్రిడ్స్
            </button>
            <button onClick={() => setMobilePanel('STYLE')} style={tabBtnStyle(mobilePanel === 'STYLE', '#8e24aa')}>
              🎨 ఫాంట్ & కలర్స్
            </button>
            <button onClick={() => setMobilePanel('NEWS_FORM')} style={tabBtnStyle(mobilePanel === 'NEWS_FORM', '#d32f2f')}>
              📰 న్యూస్ ఫారమ్
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              color: '#ddd',
              fontSize: '12px'
            }}
          >
            <span>వర్క్‌స్పేస్: {paperSize}</span>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <button
                onClick={() => setZoomBoost((z) => Math.max(-0.5, +(z - 0.1).toFixed(2)))}
                style={{ padding: '2px 8px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '3px', cursor: 'pointer' }}
              >
                -
              </button>
              <span>{Math.round(effectiveScale * 100)}%</span>
              <button
                onClick={() => setZoomBoost((z) => Math.min(0.6, +(z + 0.1).toFixed(2)))}
                style={{ padding: '2px 8px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '3px', cursor: 'pointer' }}
              >
                +
              </button>
              <button
                onClick={() => setZoomBoost(0)}
                style={{ padding: '2px 8px', background: '#1976d2', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer', fontWeight: 'bold' }}
              >
                Fit
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flex: 1,
          flexDirection: isMobileView ? 'column' : 'row'
        }}
      >
        {(!isMobileView || mobilePanel === 'TOOLS') && (
          <PanelGuard label="లెఫ్ట్ ప్యానెల్">
            <LeftToolPanel
              activeTool={activeTool}
              selectedShape={selectedShape}
              selectedElement={selectedElementObj}
              onSelectTool={setActiveTool}
              onSelectShape={setSelectedShape}
              onUpdateSelectedElement={(patch) =>
                selectedElementId && handleUpdateSingleElement(selectedElementId, patch)
              }
              onPageSizeChange={setPaperSize}
              onPageCountChange={setPageCount}
              onAutoPageSetup={handleAutoPageSetup}
            />
          </PanelGuard>
        )}

        {(!isMobileView || mobilePanel === 'CANVAS') && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div
              style={{
                padding: '6px 12px',
                background: '#252525',
                color: '#fff',
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
                fontSize: '12px',
                flexWrap: 'wrap'
              }}
            >
              <span>ప్రస్తుత పేజీ:</span>
              {[...Array(Math.max(1, Number(pageCount) || 1))].map((_, i) => (
                <button
                  key={i + 1}
                  onClick={() => setCurrentPage(i + 1)}
                  style={{
                    padding: '3px 9px',
                    borderRadius: '3px',
                    border: 'none',
                    cursor: 'pointer',
                    background: currentPage === i + 1 ? '#d32f2f' : '#444',
                    color: '#fff'
                  }}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <div
              ref={pageRef}
              style={{
                flex: 1,
                overflow: 'auto',
                display: 'flex',
                justifyContent: 'center'
              }}
            >
              <PanelGuard label="వైట్ పేపర్ (కాన్వాస్)">
                <PageCanvas
                  pageNumber={currentPage}
                  bgColor={bgColor}
                  selectedFont={selectedFont}
                  dimensions={dimensions}
                  onCanvasClick={handleCanvasClick}
                  canvasElements={currentCanvasElements}
                  onUpdateElement={handleUpdateSingleElement}
                  onDeleteElement={(id) => {
                    updateElementsOnCurrentPage((els) => els.filter((el) => el.id !== id));
                    if (selectedElementId === id) setSelectedElementId(null);
                  }}
                  selectedElementId={selectedElementId}
                  onSelectElement={handleSelectElement}
                  fontSize={activeDisplayFontSize}
                  isMasterDesignMode={activeMode === 'MASTER'}
                  activeTool={activeTool}
                  selectedShape={selectedShape}
                  onClearShape={() => setSelectedShape(null)}
                  isMobileView={isMobileView}
                />
              </PanelGuard>
            </div>
          </div>
        )}

        {isMobileView && mobilePanel === 'NEWS_FORM' && (
          <PanelGuard label="మొబైల్ న్యూస్ ఫారమ్">
            <div style={{ padding: '12px', background: '#fff' }}>
              <MobileToolbar onUploadClick={() => setMobilePanel('CANVAS')} />
            </div>
          </PanelGuard>
        )}

        {(!isMobileView || mobilePanel === 'STYLE') && (
          <PanelGuard label="రైట్ ప్యానెల్">
            <RightStylePanel
              selectedFont={activeDisplayFont}
              fontSize={activeDisplayFontSize}
              onSelectFont={(f) => {
                setSelectedFont(f);
                if (selectedElementId) handleUpdateSingleElement(selectedElementId, { fontFamily: f });
                window.dispatchEvent(
                  new CustomEvent('SATHVIKA_APPLY_FORMAT', {
                    detail: { kind: 'FONT_FAMILY', value: f, targetId: selectedElementId }
                  })
                );
              }}
              onFontSizeChange={(s) => {
                setFontSize(s);
                if (selectedElementId)
                  handleUpdateSingleElement(selectedElementId, { fontSize: s, manualFontSize: true });
              }}
              onColorSelect={(type, color, mode) => {
                if (type === 'LIGHT' && !selectedElementId && mode !== 'TEXT_ONLY') {
                  setBgColor(color);
                } else if (selectedElementId) {
                  handleUpdateSingleElement(
                    selectedElementId,
                    type === 'LIGHT' && mode !== 'TEXT_ONLY' ? { bgColor: color } : { color }
                  );
                }
              }}
            />
          </PanelGuard>
        )}
      </div>

      <PanelGuard label="బాటమ్ ప్యానెల్">
        <BottomStyleBar
          activeTool={activeTool}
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
                                                
