import React from 'react';

export function LeftToolPanel({
  isMobileView = false,
  activeTool = 'POINTER',
  selectedShape = null,
  selectedElement = null,
  totalPages = 1,
  savedLayoutsCount = 0,
  lockSettings = { bgColor: false, photo: false, font: false, dimensions: false },
  onToggleLockSetting = () => {},
  onAddPage = () => {},
  onOpenSavedMasters = () => {},
  onOpenPdfModal = () => {},
  onSelectTool = () => {},
  onSelectShape = () => {},
  onClearSelection = () => {},
  onUpdateSelectedElement = () => {}
}) {
  const lockItems = [
    ['bgColor', 'BG కలర్ లాక్'],
    ['photo', 'ఫోటో లాక్'],
    ['font', 'ఫాంట్ లాక్'],
    ['dimensions', 'H & W లాక్ (ఫాంట్ మారుతుంది)']
  ];

  return (
    <div
      style={{
        width: isMobileView ? '156px' : '210px',
        height: '100%',
        background: '#1c242b',
        color: '#f5f6fa',
        borderRight: '1px solid #3c4852',
        padding: isMobileView ? '8px' : '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        fontSize: isMobileView ? '10.5px' : '12px',
        boxSizing: 'border-box',
        overflowY: 'auto'
      }}
    >
      <div style={{ borderBottom: '1px solid #34404a', paddingBottom: '5px' }}>
        <strong style={{ color: '#70a1ff' }}>🛠️ లెఫ్ట్ టూల్స్ & లాక్స్</strong>
      </div>

      {/* టూల్స్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontSize: '10px', color: '#a4b0be', fontWeight: 'bold' }}>టూల్స్</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <button
            type="button"
            onClick={() => { onSelectShape(null); onSelectTool('POINTER'); }}
            style={{
              padding: '5px',
              borderRadius: '4px',
              border: '1px solid #70a1ff',
              background: activeTool === 'POINTER' ? '#1565c0' : '#2f3542',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            ↖ మూవ్
          </button>
          <button
            type="button"
            onClick={() => { onSelectShape(null); onSelectTool('TEXT'); }}
            style={{
              padding: '5px',
              borderRadius: '4px',
              border: '1px solid #7bed9f',
              background: activeTool === 'TEXT' ? '#2e7d32' : '#2f3542',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            T టెక్స్ట్
          </button>
        </div>
      </div>

      {/* MasterPageSetupPanel నుండి మార్చిన లాక్ ఆప్షన్లు */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontSize: '10px', color: '#ffd32a', fontWeight: 'bold' }}>మాస్టర్ లాక్ (ఫాంట్ ఆటో-ఫిట్)</label>
        {lockItems.map(([key, label]) => {
          const active = Boolean(lockSettings?.[key]);
          return (
            <button
              key={key}
              type="button"
              onClick={() => onToggleLockSetting(key)}
              style={{
                padding: '5px 6px',
                borderRadius: '4px',
                border: '1px solid #ffd32a',
                background: active ? '#f9ca24' : '#2f3542',
                color: active ? '#000' : '#fff',
                fontSize: '10px',
                fontWeight: 'bold',
                cursor: 'pointer',
                textAlign: 'left'
              }}
            >
              {active ? '🔒 ' : '🔓 '} {label}
            </button>
          );
        })}
      </div>
