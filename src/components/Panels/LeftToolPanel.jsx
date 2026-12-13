import React, { useState } from 'react';
import { BULLET_TYPES } from '../../constants/themeConstants';

export function LeftToolPanel({
  activeTool = null,
  selectedShape = null,
  selectedElement = null,
  paperSize = 'BROADSHEET',
  totalPages = 1,
  savedLayoutsCount = 0,
  onOpenSavedMasters,
  onSaveMasterLayout,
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

  const handleBulletChange = (e) => {
    const bullet = e.target.value;
    setSelectedBullet(bullet);
    window.dispatchEvent(new CustomEvent('SATHVIKA_INSERT_BULLET', { detail: { bullet } }));
  };

  const activatePointer = () => {
    if (onSelectShape) onSelectShape(null);
    if (onSelectTool) onSelectTool('POINTER');
  };

  const activateText = () => {
    if (onSelectShape) onSelectShape(null);
    if (onSelectTool) onSelectTool('TEXT');
  };

  const activateShape = (shapeName) => {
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
        paperSize,
        pageCount: totalPages
      });
    }
  };
