import React, { useState } from 'react';
import { BULLET_TYPES } from '../../constants/themeConstants';

export function LeftToolPanel({
  activeTool = 'POINTER',
  selectedShape = null,
  selectedElement = null,
  currentPage = 1,
  totalPages = 1,
  savedLayoutsCount = 0,
  isGridSelectionLocked = false,
  onToggleGridSelectionLock,
  onJumpToPage,
  onScrollCanvasBy,
  onOpenSavedMasters,
  onOpenPdfModal,
  onSelectTool,
  onSelectShape,
  onClearSelection,
  onUpdateSelectedElement,
  onPageSizeChange,
  onPageCountChange,
  onAutoPageSetup,
  onMirrorGridSetupFromPageTwo
}) {
  const bulletOptions =
    Array.isArray(BULLET_TYPES) && BULLET_TYPES.length > 0
      ? BULLET_TYPES
      : ['•', '■', '◆', '▲', '►', '★'];

  const [selectedBullet, setSelectedBullet] = useState(bulletOptions[0]);
  const [selectedPageSizeLocal, setSelectedPageSizeLocal] = useState('BROADSHEET');
  const [selectedPageCountLocal, setSelectedPageCountLocal] = useState(1);

  const handleBulletChange = (e) => {
    const bullet = e.target.value;
    setSelectedBullet(bullet);
    window.dispatchEvent(new CustomEvent('SATHVIKA_INSERT_BULLET', { detail: { bullet } }));
  };

  const activatePointer = () => {
    if (onClearSelection) onClearSelection();
    if (onSelectShape) onSelectShape(null);
    if (onSelectTool) onSelectTool('POINTER');
  };

  const activateText = () => {
    if (onClearSelection) onClearSelection();
    if (onSelectShape) onSelectShape(null);
    if (onSelectTool) onSelectTool('TEXT');
  };

  const activateShape = (shapeName) => {
    if (onClearSelection) onClearSelection();
    if (onSelectShape) onSelectShape(shapeName);
    if (onSelectTool) onSelectTool('SHAPE');
  };

  const applyGridModelToSelected = (modelType) => {
    if (selectedElement && onUpdateSelectedElement) {
      const nextWidth = modelType === 'SINGLE_COL' ? 240 : 420;
      onUpdateSelectedElement({ type: modelType, width: nextWidth });
      activatePointer();
      return;
    }
    activateShape(modelType);
  };

  const applyRoundPhotoToSelected = () => {
    if (selectedElement && onUpdateSelectedElement) {
      const size = Math.max(
        90,
        Math.min(selectedElement.width || 110, selectedElement.height || 110, 140)
      );
      onUpdateSelectedElement({
        type: 'CIRCLE_PHOTO',
        width: size,
        height: size,
        photoZoom: selectedElement.photoZoom || 1,
        photoOffsetY: selectedElement.photoOffsetY || 0
      });
      activatePointer();
      return;
    }
    activateShape('CIRCLE_PHOTO');
  };

  const handleMirrorSetupClick = () => {
    if (typeof onMirrorGridSetupFromPageTwo === 'function') {
      onMirrorGridSetupFromPageTwo({
        paperSize: selectedPageSizeLocal,
        pageCount: selectedPageCountLocal
      });
      return;
    }
    window.dispatchEvent(
      new CustomEvent('SATHVIKA_MIRROR_GRID_SETUP', {
        detail: {
          paperSize: selectedPageSizeLocal,
          pageCount: selectedPageCountLocal
        }
      })
    );
  };

  const isPurePointerActive =
    activeTool === 'POINTER' && !selectedShape && !selectedElement;

  const safePage = Math.max(1, Number(currentPage) || 1);
  const safeTotal = Math.max(1, Number(totalPages) || 1);
