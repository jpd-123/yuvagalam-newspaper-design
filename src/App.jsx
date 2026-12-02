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

const NEWS_GRID_TYPES = ['RECTANGLE', 'SINGLE_COL', 'DOUBLE_COL', 'L_SHAPE', 'L_SHAPE_OPP'];

export const isNewsGridType = (type) => NEWS_GRID_TYPES.includes(type);

export const isDarkHexColor = (hex) => {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.48;
};

export const calculateSingleLineFontSize = (text, boxWidth, isSubHeadline = false) => {
  const usableWidth = Math.max(70, (boxWidth || 300) - 24);
  const cleanText = (text || '').replace(/\s+/g, ' ').trim();
  const cleanLength = Math.max(1, cleanText.length);
  const maxAllowed = isSubHeadline ? 20 : 28;
  const minAllowed = isSubHeadline ? 8 : 10;

  const estimatedPt = Math.floor((usableWidth / cleanLength) * 1.05);
  return Math.max(minAllowed, Math.min(maxAllowed, estimatedPt));
};

export const splitPageOneNewsAndContinuation = (fullText, gridWidth, gridHeight, ptSize = 12, hasPhoto = false) => {
  const text = fullText || '';
  if (!text.trim()) {
    return { page1Text: '', continuedText: '', hasContinuation: false };
  }

  const effectiveWidth = Math.max(120, hasPhoto ? (gridWidth - 130) : gridWidth);
  const charsPerLine = Math.max(18, Math.floor((effectiveWidth - 14) / ((ptSize || 12) * 0.78)));
  const lineHeightPx = (ptSize || 12) * 1.4;
  const maxLines = Math.max(3, Math.floor((Math.max(70, gridHeight || 140) - 26) / lineHeightPx));
  const maxChars = charsPerLine * maxLines;

  if (text.length <= maxChars) {
    return { page1Text: text, continuedText: '', hasContinuation: false };
  }

  const sliceAt = text.lastIndexOf(' ', maxChars);
  const cutIndex = sliceAt > Math.floor(maxChars * 0.6) ? sliceAt : maxChars;

  const firstPart = text.slice(0, cutIndex).trim();
  const restPart = text.slice(cutIndex).trim();

  if (!restPart) {
    return { page1Text: text, continuedText: '', hasContinuation: false };
  }

  return {
    page1Text: `${firstPart} ... (తరువాయి భాగం 2 లో)`,
    continuedText: `(మొదటి పేజీ తరువాయి) ${restPart}`,
    hasContinuation: true
  };
};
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

  const getPaperDimensions = () => {
    switch (paperSize) {
      case 'A3 సైజ్': return { width: '700px', minHeight: '990px' };
      case 'మీడియం సైజ్': return { width: '750px', minHeight: '1050px' };
      case 'జిల్లా టాబ్లెట్': return { width: '650px', minHeight: '900px' };
      default: return { width: '820px', minHeight: '1160px' };
    }
  };
  const dimensions = getPaperDimensions();
  const rawPaperWidth = parseInt(dimensions.width, 10) || 820;
  const rawPaperHeight = parseInt(dimensions.minHeight, 10) || 1160;

  const fitScale = isMobileView
    ? Math.max(0.25, Math.min(1, (screenWidth - 24) / rawPaperWidth))
    : 1;
  const effectiveScale = isMobileView
    ? Math.max(0.25, Math.min(1.5, +(fitScale + zoomBoost).toFixed(2)))
    : 1;

  const buildPageTwoFlowElements = (page1Els) => {
    const page1Rects = (page1Els || []).filter(el => isNewsGridType(el.type));
    const page1Photos = (page1Els || []).filter(el => el.type === 'PICTURE' || el.type === 'CIRCLE_PHOTO');
    const page1Headers = (page1Els || []).filter(el => el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE');

    const flowedEls = [];
    let currentFlowY = 70;

    page1Rects.forEach((rectEl) => {
      const hasPhotoInside = page1Photos.some(
        p =>
          p.x < rectEl.x + rectEl.width &&
          p.x + p.width > rectEl.x &&
          p.y < rectEl.y + rectEl.height &&
          p.y + p.height > rectEl.y
      );

      const flowInfo = splitPageOneNewsAndContinuation(
        rectEl.text || '',
        rectEl.width,
        rectEl.height,
        12,
        hasPhotoInside
      );

      if (flowInfo.hasContinuation && flowInfo.continuedText) {
        const linkedHeadlines = page1Headers.filter(
          h => h.parentRectId === rectEl.id || Math.abs(h.x - rectEl.x) < 25
        );

        linkedHeadlines.forEach((hEl, idx) => {
          flowedEls.push({
            ...hEl,
            id: `p2-hdr-${rectEl.id}-${hEl.id}-${idx}`,
            isContinuedHeader: true,
            x: 40,
            y: currentFlowY,
            width: Math.max(280, rectEl.width),
            fontSize: calculateSingleLineFontSize(hEl.text, Math.max(280, rectEl.width), hEl.type === 'SUB_HEADLINE')
          });
          currentFlowY += (hEl.height || 42);
        });

        flowedEls.push({
          ...rectEl,
          id: `p2-news-${rectEl.id}`,
          isContinuedNews: true,
          x: 40,
          y: currentFlowY + 4,
          width: Math.max(280, rectEl.width),
          height: 220,
          fontSize: 12,
          text: flowInfo.continuedText
        });
        currentFlowY += 245;
      }
    });

    return flowedEls;
  };

  const syncPageTwoFromPageOne = (nextPage1Els) => {
    const continuedItems = buildPageTwoFlowElements(nextPage1Els);
    setPagesElements(prev => {
      const existingPage2 = (prev[2] || []).filter(el => !el.isContinuedHeader && !el.isContinuedNews);
      const nextPageCount = continuedItems.length > 0 ? Math.max(Number(pageCount) || 1, 2) : pageCount;
      if (nextPageCount !== pageCount) {
        setPageCount(nextPageCount);
      }
      return {
        ...prev,
        1: nextPage1Els,
        2: [...continuedItems, ...existingPage2]
      };
    });
  };

  const currentCanvasElements = currentPage === 1
    ? (pagesElements[1] || []).map(el => {
        if (!isNewsGridType(el.type)) return el;
        const page1Photos = (pagesElements[1] || []).filter(
          p => p.type === 'PICTURE' || p.type === 'CIRCLE_PHOTO'
        );
        const hasPhotoInside = page1Photos.some(
          p =>
            p.x < el.x + el.width &&
            p.x + p.width > el.x &&
            p.y < el.y + el.height &&
            p.y + p.height > el.y
        );
        const info = splitPageOneNewsAndContinuation(
          el.text || '',
          el.width,
          el.height,
          12,
          hasPhotoInside
        );
        return {
          ...el,
          fontSize: 12,
          text: info.hasContinuation ? info.page1Text : el.text
        };
      })
    : (pagesElements[currentPage] || []);

  const selectedElementObj = currentCanvasElements.find(el => el.id === selectedElementId) || null;
  const activeDisplayFontSize = selectedElementObj && typeof selectedElementObj.fontSize === 'number'
    ? selectedElementObj.fontSize
    : (currentPage === 1 ? 12 : fontSize);

  const handleSelectElement = (id) => {
    setSelectedElementId(id);
    const found = (pagesElements[currentPage] || []).find(el => el.id === id);
    if (found && typeof found.fontSize === 'number') {
      setFontSize(found.fontSize);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId !== null) {
        if (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'INPUT' || document.activeElement.isContentEditable) {
          return;
        }
        const filtered = (pagesElements[currentPage] || []).filter(el => el.id !== selectedElementId);
        if (currentPage === 1) {
          syncPageTwoFromPageOne(filtered);
        } else {
          setPagesElements(prev => ({
            ...prev,
            [currentPage]: filtered
          }));
        }
        setSelectedElementId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedElementId, currentPage, pagesElements, pageCount]);

  const handleFontSizeChange = (newSize) => {
    setFontSize(newSize);
    window.dispatchEvent(
      new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'FONT_SIZE', value: newSize } })
    );
    if (selectedElementId !== null) {
      const nextEls = (pagesElements[currentPage] || []).map(el =>
        el.id === selectedElementId
          ? { ...el, fontSize: newSize, manualFontSize: true }
          : el
      );
      if (currentPage === 1) {
        syncPageTwoFromPageOne(nextEls);
      } else {
        setPagesElements(prev => ({ ...prev, [currentPage]: nextEls }));
      }
    }
  };

  const handleFontSelect = (font) => {
    setSelectedFont(font);
    window.dispatchEvent(
      new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'FONT_FAMILY', value: font } })
    );
    if (selectedElementId !== null) {
      const nextEls = (pagesElements[currentPage] || []).map(el =>
        el.id === selectedElementId ? { ...el, fontFamily: font } : el
      );
      if (currentPage === 1) {
        syncPageTwoFromPageOne(nextEls);
      } else {
        setPagesElements(prev => ({ ...prev, [currentPage]: nextEls }));
      }
    }
  };

  const handleColorSelect = (type, color, targetMode = 'AUTO') => {
    if (targetMode === 'TEXT_ONLY') {
      setTextColor(color);
      window.dispatchEvent(
        new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'COLOR', value: color } })
      );
      if (selectedElementId !== null) {
        const nextEls = (pagesElements[currentPage] || []).map(el =>
          el.id === selectedElementId ? { ...el, color } : el
        );
        if (currentPage === 1) syncPageTwoFromPageOne(nextEls);
        else setPagesElements(prev => ({ ...prev, [currentPage]: nextEls }));
      }
      return;
    }

    if (type === 'LIGHT') {
      if (selectedElementId !== null) {
        const nextEls = (pagesElements[currentPage] || []).map(el =>
          el.id === selectedElementId ? { ...el, bgColor: color } : el
        );
        if (currentPage === 1) syncPageTwoFromPageOne(nextEls);
        else setPagesElements(prev => ({ ...prev, [currentPage]: nextEls }));
      } else {
        setBgColor(color);
      }
    } else {
      const selection = window.getSelection();
      const hasTextSelected = selection && selection.rangeCount > 0 && !selection.getRangeAt(0).collapsed;

      if (hasTextSelected) {
        setTextColor(color);
        window.dispatchEvent(
          new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'COLOR', value: color } })
        );
      } else if (selectedElementId !== null) {
        const darkBg = isDarkHexColor(color);
        const nextEls = (pagesElements[currentPage] || []).map(el =>
          el.id === selectedElementId
            ? {
                ...el,
                color: darkBg ? color : '#000000'
              }
            : el
        );
        if (currentPage === 1) syncPageTwoFromPageOne(nextEls);
        else setPagesElements(prev => ({ ...prev, [currentPage]: nextEls }));
      } else {
        setTextColor(color);
        window.dispatchEvent(
          new CustomEvent('SATHVIKA_APPLY_FORMAT', { detail: { kind: 'COLOR', value: color } })
        );
      }
    }
  };

  const findTargetNewsGrid = (elements, clickX, clickY) => {
    const rectGrids = elements.filter(el => isNewsGridType(el.type));
    if (rectGrids.length === 0) return null;

    const containing = rectGrids.find(
      g => clickX >= g.x - 20 && clickX <= g.x + g.width + 20 && clickY >= g.y - 120 && clickY <= g.y + g.height + 20
    );
    if (containing) return containing;

    return rectGrids[rectGrids.length - 1];
  };

  const handleCanvasClick = (e) => {
    if (!selectedShape) return;

    const canvasRect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - canvasRect.left) / effectiveScale;
    const y = (e.clientY - canvasRect.top) / effectiveScale;

    const isHeadline = selectedShape === 'HEADLINE';
    const isSubHeadline = selectedShape === 'SUB_HEADLINE';
    const isCirclePhoto = selectedShape === 'CIRCLE_PHOTO';
    const isGrid = isNewsGridType(selectedShape);
    const basePageEls = pagesElements[currentPage] || [];
    const targetGrid = (isHeadline || isSubHeadline) ? findTargetNewsGrid(basePageEls, x, y) : null;

    let defaultGridWidth = 240;
    let defaultGridHeight = 160;
    if (selectedShape === 'SINGLE_COL') {
      defaultGridWidth = 185;
      defaultGridHeight = 220;
    } else if (selectedShape === 'DOUBLE_COL') {
      defaultGridWidth = 380;
      defaultGridHeight = 220;
    } else if (selectedShape === 'L_SHAPE' || selectedShape === 'L_SHAPE_OPP') {
      defaultGridWidth = 380;
      defaultGridHeight = 260;
    }

    const linkedWidth = targetGrid
      ? targetGrid.width
      : (isHeadline || isSubHeadline ? 340 : (isGrid ? defaultGridWidth : 240));
    const linkedX = targetGrid ? targetGrid.x : Math.max(10, x - 90);

    let nextY = targetGrid ? targetGrid.y : Math.max(10, y - 25);
    if ((isHeadline || isSubHeadline) && targetGrid) {
      const existingHeaders = basePageEls.filter(
        el =>
          (el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE') &&
          (el.parentRectId === targetGrid.id || Math.abs(el.x - targetGrid.x) < 25)
      );
      if (existingHeaders.length > 0) {
        nextY = Math.max(...existingHeaders.map(h => h.y + h.height));
      }
    }

    const defaultHeadlineText = 'ప్రధాన హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...';
    const defaultSubHeadlineText = 'సబ్-హెడ్‌లైన్ ఇక్కడ టైప్ చేయండి...';

    const autoSize = isHeadline
      ? calculateSingleLineFontSize(defaultHeadlineText, linkedWidth, false)
      : (isSubHeadline ? calculateSingleLineFontSize(defaultSubHeadlineText, linkedWidth, true) : (currentPage === 1 ? 12 : fontSize));

    const newElement = {
      id: Date.now(),
      type: selectedShape,
      parentRectId: targetGrid ? targetGrid.id : null,
      x: linkedX,
      y: nextY,
      width: isCirclePhoto ? 140 : linkedWidth,
      height: selectedShape === 'DIVIDER'
        ? 4
        : (isCirclePhoto ? 140 : (isHeadline ? 44 : (isSubHeadline ? 34 : (isGrid ? defaultGridHeight : 140)))),
      color: isHeadline ? '#b71c1c' : (isSubHeadline ? '#0d47a1' : (textColor || '#000000')),
      text: isHeadline
        ? defaultHeadlineText
        : (isSubHeadline ? defaultSubHeadlineText : (isGrid ? 'ఇక్కడ మీ వార్త టైప్ చేయండి...' : '')),
      fontSize: autoSize,
      singleLine: isHeadline || isSubHeadline,
      manualFontSize: false,
      bgColor: isHeadline ? '#fff8e1' : (isSubHeadline ? '#f3f8ff' : '#ffffff'),
      imageUrl: null,
      isVerticalPhoto: false,
      photoZoom: 1,
      photoOffsetY: 0
    };

    const nextEls = [...basePageEls, newElement];
    if (currentPage === 1) {
      syncPageTwoFromPageOne(nextEls);
    } else {
      setPagesElements(prev => ({
        ...prev,
        [currentPage]: nextEls
      }));
    }
    setSelectedElementId(newElement.id);
    setFontSize(autoSize);
    setSelectedShape(null);
    setActiveTool('POINTER');
    if (isMobileView) setMobilePanel('CANVAS');
  };

  const handleUpdateElement = (id, updates) => {
    setPagesElements(prev => {
      const pageEls = prev[currentPage] || [];
      const targetEl = pageEls.find(el => el.id === id);
      const isResizingGrid = targetEl && isNewsGridType(targetEl.type) && typeof updates.width === 'number';

      const updatedEls = pageEls.map(el => {
        if (el.id === id) {
          const nextEl = { ...el, ...updates };
          if ((nextEl.type === 'HEADLINE' || nextEl.type === 'SUB_HEADLINE') && nextEl.singleLine) {
            if (!updates.manualFontSize) {
              nextEl.fontSize = calculateSingleLineFontSize(
                nextEl.text,
                nextEl.width,
                nextEl.type === 'SUB_HEADLINE'
              );
            }
          } else if (isNewsGridType(nextEl.type) && currentPage === 1 && !updates.manualFontSize) {
            nextEl.fontSize = 12;
          }
          return nextEl;
        }

        if (
          isResizingGrid &&
          (el.type === 'HEADLINE' || el.type === 'SUB_HEADLINE') &&
          (el.parentRectId === id || Math.abs(el.x - targetEl.x) < 25)
        ) {
          const nextWidth = updates.width;
          const nextX = typeof updates.x === 'number' ? updates.x : el.x;
          const nextFontSize = !el.manualFontSize
            ? calculateSingleLineFontSize(el.text, nextWidth, el.type === 'SUB_HEADLINE')
            : el.fontSize;

          return {
            ...el,
            width: nextWidth,
            x: nextX,
            fontSize: nextFontSize
          };
        }

        return el;
      });

      if (currentPage === 1) {
        const continuedItems = buildPageTwoFlowElements(updatedEls);
        const existingPage2 = (prev[2] || []).filter(el => !el.isContinuedHeader && !el.isContinuedNews);
        if (continuedItems.length > 0 && Number(pageCount) < 2) {
          setPageCount(2);
        }
        return {
          ...prev,
          1: updatedEls,
          2: [...continuedItems, ...existingPage2]
        };
      }

      return {
        ...prev,
        [currentPage]: updatedEls
      };
    });
  };

  const handleDeleteElement = (id) => {
    const filtered = (pagesElements[currentPage] || []).filter(el => el.id !== id);
    if (currentPage === 1) {
      syncPageTwoFromPageOne(filtered);
    } else {
      setPagesElements(prev => ({
        ...prev,
        [currentPage]: filtered
      }));
    }
    if (selectedElementId === id) setSelectedElementId(null);
  };
        
