import React, { useState } from 'react';
import { BULLET_TYPES } from '../../constants/themeConstants';

export function LeftToolPanel({
  activeTool = 'POINTER',
  selectedShape = null,
  selectedElement = null,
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
    if (onSelectShape) onSelectShape(null);
    if (onClearSelection) onClearSelection();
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

  return (
    <div
      onMouseDown={(e) => {
        if (e.target.tagName !== 'SELECT' && e.target.tagName !== 'OPTION') {
          e.preventDefault();
        }
      }}
      style={{
        width: '220px',
        background: '#2c2c2c',
        color: '#fff',
        padding: '12px',
        paddingBottom: '120px',
        borderRight: '1px solid #444',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        fontSize: '12px',
        boxSizing: 'border-box',
        flexShrink: 0
      }}
    >
      <div
        style={{
          fontWeight: 'bold',
          color: '#ffcc00',
          borderBottom: '1px solid #444',
          paddingBottom: '4px'
        }}
      >
        టూల్స్ & వార్త గ్రిడ్స్
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button
          type="button"
          onClick={activatePointer}
          style={{
            background: isPurePointerActive ? '#1976d2' : '#444',
            color: '#fff',
            border: isPurePointerActive ? '1px solid #90caf9' : '1px solid #555',
            padding: '8px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          ↖ పాయింటర్
        </button>
        <button
          type="button"
          onClick={activateText}
          style={{
            background: activeTool === 'TEXT' ? '#d32f2f' : '#444',
            color: '#fff',
            border: activeTool === 'TEXT' ? '1px solid #ef9a9a' : '1px solid #555',
            padding: '8px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          T టెక్స్ట్
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button
          type="button"
          onClick={() => activateShape('HEADLINE')}
          style={{
            background: selectedShape === 'HEADLINE' ? '#b71c1c' : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          H1 హెడ్‌లైన్
        </button>
        <button
          type="button"
          onClick={() => activateShape('SUB_HEADLINE')}
          style={{
            background: selectedShape === 'SUB_HEADLINE' ? '#0d47a1' : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          H2 సబ్‌హెడ్
        </button>
      </div>

      <button
        type="button"
        onClick={() => activateShape('SINGLE_COL')}
        style={{
          background: selectedShape === 'SINGLE_COL' ? '#1b5e20' : '#2e7d32',
          color: '#fff',
          border: '1px solid #66bb6a',
          padding: '8px',
          borderRadius: '4px',
          cursor: 'pointer',
          fontWeight: 'bold',
          fontSize: '12px'
        }}
      >
        📰 వార్త గ్రిడ్ (సింగిల్ వార్త)
      </button>

      <div style={{ fontWeight: 'bold', color: '#90caf9', marginTop: '2px' }}>
        వార్త మోడల్ మార్పు:
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button
          type="button"
          onClick={() => applyGridModelToSelected('DOUBLE_COL')}
          style={{
            background:
              selectedElement?.type === 'DOUBLE_COL' || selectedShape === 'DOUBLE_COL'
                ? '#2e7d32'
                : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px 4px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 'bold'
          }}
        >
          ▮▮ డబుల్ కాలం
        </button>
        <button
          type="button"
          onClick={() => applyGridModelToSelected('L_SHAPE')}
          style={{
            background:
              selectedElement?.type === 'L_SHAPE' || selectedShape === 'L_SHAPE'
                ? '#2e7d32'
                : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px 4px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 'bold'
          }}
        >
          ⌊ L-షేప్ వార్త
        </button>
        <button
          type="button"
          onClick={() => applyGridModelToSelected('L_SHAPE_OPP')}
          style={{
            background:
              selectedElement?.type === 'L_SHAPE_OPP' || selectedShape === 'L_SHAPE_OPP'
                ? '#2e7d32'
                : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px 4px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 'bold'
          }}
        >
          ⌋ L-ఆపోజిట్
        </button>
        <button
          type="button"
          onClick={applyRoundPhotoToSelected}
          style={{
            background:
              selectedElement?.type === 'CIRCLE_PHOTO' || selectedShape === 'CIRCLE_PHOTO'
                ? '#ef6c00'
                : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px 4px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 'bold'
          }}
        >
          ⊗ రౌండ్ షేప్
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button
          type="button"
          onClick={() => activateShape('PICTURE')}
          style={{
            background: selectedShape === 'PICTURE' ? '#ef6c00' : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '11px'
          }}
        >
          🖼 ఫోటో బాక్స్
        </button>
        <button
          type="button"
          onClick={() => activateShape('DIVIDER')}
          style={{
            background: selectedShape === 'DIVIDER' ? '#555' : '#3d3d3d',
            color: '#fff',
            border: '1px solid #555',
            padding: '7px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '11px'
          }}
        >
          — డివైడర్
        </button>
      </div>

      <div>
        <label style={{ display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>
          బుల్లెట్ గుర్తులు (సబ్-హెడ్‌లైన్):
        </label>
        <div style={{ display: 'flex', gap: '4px' }}>
          <select
            value={selectedBullet}
            onChange={handleBulletChange}
            style={{
              flex: 1,
              padding: '5px',
              background: '#1e1e1e',
              color: '#fff',
              border: '1px solid #555',
              borderRadius: '4px'
            }}
          >
            {bulletOptions.map((b, i) => (
              <option key={i} value={b}>
                {b} బుల్లెట్ ({i + 1})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('SATHVIKA_INSERT_BULLET', { detail: { bullet: selectedBullet } })
              )
            }
            title="సెలెక్ట్ చేసిన సబ్-హెడ్‌లైన్ ముందు బుల్లెట్ వేయండి"
            style={{
              background: '#1976d2',
              color: '#fff',
              border: 'none',
              padding: '5px 8px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            +
          </button>
        </div>
      </div>

      <div>
        <label style={{ display: 'block', marginBottom: '3px', fontWeight: 'bold' }}>
          పేపర్ సైజ్:
        </label>
        <select
          value={selectedPageSizeLocal}
          onChange={(e) => {
            setSelectedPageSizeLocal(e.target.value);
            if (onPageSizeChange) onPageSizeChange(e.target.value);
          }}
          style={{
            width: '100%',
            padding: '5px',
            background: '#1e1e1e',
            color: '#fff',
            border: '1px solid #555',
            borderRadius: '4px'
          }}
        >
          <option value="BROADSHEET">బ్రాడ్ షీట్</option>
          <option value="A3 సైజ్">A3 సైజ్</option>
          <option value="మీడియం సైజ్">మీడియం సైజ్</option>
          <option value="జిల్లా టాబ్లెట్">జిల్లా టాబ్లెట్</option>
        </select>
      </div>

      <div>
        <label style={{ display: 'block', marginBottom: '3px', fontWeight: 'bold' }}>
          పేజీలు (1-16):
        </label>
        <select
          value={selectedPageCountLocal}
          onChange={(e) => {
            const count = Number(e.target.value) || 1;
            setSelectedPageCountLocal(count);
            if (onPageCountChange) onPageCountChange(count);
          }}
          style={{
            width: '100%',
            padding: '5px',
            background: '#1e1e1e',
            color: '#fff',
            border: '1px solid #555',
            borderRadius: '4px'
          }}
        >
          {[...Array(16)].map((_, idx) => (
            <option key={idx + 1} value={idx + 1}>
              {idx + 1} పేజీ
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={() => onAutoPageSetup && onAutoPageSetup()}
        style={{
          background: '#2e7d32',
          color: '#fff',
          border: 'none',
          padding: '8px',
          borderRadius: '4px',
          cursor: 'pointer',
          fontWeight: 'bold',
          marginTop: '4px'
        }}
      >
        ఆటో పేజీ సెటప్ (Auto Fit)
      </button>

      <button
        type="button"
        onClick={handleMirrorSetupClick}
        style={{
          background: '#1565c0',
          color: '#fff',
          border: '1px solid #64b5f6',
          padding: '8px',
          borderRadius: '4px',
          cursor: 'pointer',
          fontWeight: 'bold'
        }}
      >
        ⇄ ఆటో పేజీ గ్రిడ్ సెటప్ (2 → చివరి పేజీ)
      </button>
    </div>
  );
}
