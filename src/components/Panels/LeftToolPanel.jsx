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
      {/* గ్రిడ్ & షేప్స్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontSize: '10px', color: '#eccc68', fontWeight: 'bold' }}>గ్రిడ్స్ & గీతలు</label>
        {[
          ['SINGLE_COL', 'సింగిల్ కాలమ్'],
          ['DOUBLE_COL', 'డబుల్ కాలమ్'],
          ['L_SHAPE', 'L-షేప్'],
          ['DIVIDER', 'విభజన గీత']
        ].map(([type, label]) => (
          <button
            key={type}
            type="button"
            onClick={() => onSelectShape(selectedShape === type ? null : type)}
            style={{
              padding: '5px 6px',
              borderRadius: '4px',
              border: '1px solid #90caf9',
              background: selectedShape === type ? '#1565c0' : '#2f3542',
              color: '#fff',
              fontSize: '10px',
              fontWeight: 'bold',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* సెలెక్ట్ అయిన ఎలిమెంట్ శీఘ్ర చర్యలు */}
      {selectedElement && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
          <label style={{ fontSize: '10px', color: '#ffa502', fontWeight: 'bold' }}>సెలెక్ట్ అయిన అంశం</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
            <button
              type="button"
              onClick={() => onUpdateSelectedElement({ width: Math.max(80, (selectedElement.width || 240) - 12) })}
              style={{ padding: '4px', fontSize: '10px' }}
            >
              W -
            </button>
            <button
              type="button"
              onClick={() => onUpdateSelectedElement({ width: (selectedElement.width || 240) + 12 })}
              style={{ padding: '4px', fontSize: '10px' }}
            >
              W +
            </button>
          </div>
          <button
            type="button"
            onClick={onClearSelection}
            style={{ padding: '4px', fontSize: '10px', background: '#485460', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
          >
            సెలక్షన్ తీసివేయి
          </button>
        </div>
      )}

      {/* పేజీ & ఎగుమతి చర్యలు */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: 'auto', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
        <button type="button" onClick={onAddPage} style={{ padding: '6px', background: '#2e7d32', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}>
          + పేజీ ({totalPages})
        </button>
        <button type="button" onClick={onOpenSavedMasters} style={{ padding: '6px', background: '#37474f', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}>
          సేవ్డ్ మాస్టర్స్ ({savedLayoutsCount})
        </button>
        <button type="button" onClick={onOpenPdfModal} style={{ padding: '6px', background: '#e65100', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}>
          PDF ఎగుమతి
        </button>
      </div>
    </div>
  );
}

export default LeftToolPanel;
