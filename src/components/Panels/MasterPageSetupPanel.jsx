import React, { useState } from 'react';

export function MasterPageSetupPanel({
  paperSize = 'BROADSHEET',
  onPageSizeChange = () => {},
  currentPage = 1,
  totalPages = 1,
  mainLogoUrl = '',
  onUploadMainLogo = () => {},
  onClearMainLogo = () => {},
  onMoveMainLogo = () => {},
  paperMeta = {},
  onUpdatePaperMeta = () => {},
  onApplyHeaderAndFooterBars = () => {},
  onAddVerticalDividers = () => {},
  selectedShape = null,
  onSelectShape = () => {},
  onSaveMasterLayout = () => {},
  onClose = () => {}
}) {
  const [columnCount, setColumnCount] = useState(4);

  const handleLogoFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        onUploadMainLogo(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      style={{
        width: '100%',
        background: '#1e272e',
        color: '#f5f6fa',
        border: '1px solid #485460',
        borderRadius: '6px',
        padding: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        fontSize: '12px',
        boxSizing: 'border-box'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #3c4852',
          paddingBottom: '6px'
        }}
      >
        <strong style={{ color: '#ffd32a', fontSize: '13px' }}>
          📐 మాస్టర్ పేజీ సెటప్ (పేజీ {currentPage} / {totalPages})
        </strong>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: '#485460',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            padding: '4px 10px',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 'bold'
          }}
        >
          ✕ మూసివేయి
        </button>
      </div>

      {/* 1. పేజీ సైజ్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#70a1ff', fontSize: '11px' }}>
          1. పేజీ సైజ్ ఎంచుకోండి
        </label>
        <select
          value={paperSize}
          onChange={(e) => onPageSizeChange(e.target.value)}
          style={{
            width: '100%',
            padding: '7px 8px',
            borderRadius: '4px',
            background: '#111827',
            color: '#fff',
            border: '1px solid #576574',
            fontSize: '12px',
            boxSizing: 'border-box'
          }}
        >
          <option value="BROADSHEET">బ్రాడ్ షీట్</option>
          <option value="A3 సైజ్">A3 సైజ్</option>
          <option value="జిల్లా టాబ్లెట్">జిల్లా టాబ్లెట్</option>
          <option value="మీడియం సైజ్">మీడియం సైజ్ (A4 / మీడియం)</option>
        </select>
      </div>

      {/* 2. నిలువు గీతలు */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <label style={{ fontWeight: 'bold', color: '#7bed9f', fontSize: '11px' }}>
          2. నిలువు గీతలు (Vertical Lines)
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
          {[2, 3, 4, 6].map((cols) => (
            <button
              key={cols}
              type="button"
              onClick={() => {
                setColumnCount(cols);
                onAddVerticalDividers(cols);
              }}
              style={{
                padding: '6px 8px',
                borderRadius: '4px',
                border: '1px solid #7bed9f',
                background: columnCount === cols ? '#2ed573' : '#2f3542',
                color: columnCount === cols ? '#000' : '#fff',
                fontWeight: 'bold',
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              {cols} కాలమ్ గీతలు
            </button>
          ))}
        </div>
      </div>

      {/* 3. మెయిన్ లోగో ప్లేస్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <label style={{ fontWeight: 'bold', color: '#ffa502', fontSize: '11px' }}>
          3. మెయిన్ లోగో ప్లేస్ & స్థానం
        </label>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <label
            style={{
              padding: '6px 10px',
              background: '#1e90ff',
              color: '#fff',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 'bold'
            }}
          >
            లోగో అప్లోడ్
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoFileChange}
              style={{ display: 'none' }}
            />
          </label>
          <button
            type="button"
            onClick={() => onMoveMainLogo(-15)}
            style={{
              padding: '6px 9px',
              background: '#2f3542',
              color: '#fff',
              border: '1px solid #ffa502',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 'bold'
            }}
          >
            లోగో ←
          </button>
          <button
            type="button"
            onClick={() => onMoveMainLogo(15)}
            style={{
              padding: '6px 9px',
              background: '#2f3542',
              color: '#fff',
              border: '1px solid #ffa502',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 'bold'
            }}
          >
            లోగో →
          </button>
          {mainLogoUrl && (
            <button
              type="button"
              onClick={onClearMainLogo}
              style={{
                padding: '6px 9px',
                background: '#c0392b',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '11px'
              }}
            >
              తొలగించు
            </button>
          )}
        </div>
      </div>

      {/* 4 & 5. సంపుటి-సంచిక బార్ & క్లోజింగ్ బార్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <label style={{ fontWeight: 'bold', color: '#ff7eb6', fontSize: '11px' }}>
          4 & 5. సంపుటి-సంచిక బార్ & క్లోజింగ్ బార్
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
          <input
            type="text"
            value={paperMeta.volume || ''}
            onChange={(e) => onUpdatePaperMeta({ volume: e.target.value })}
            placeholder="సంపుటి:02"
            style={{
              padding: '6px',
              borderRadius: '4px',
              background: '#111827',
              color: '#fff',
              border: '1px solid #576574',
              fontSize: '11px',
              boxSizing: 'border-box'
            }}
          />
          <input
            type="text"
            value={paperMeta.issue || ''}
            onChange={(e) => onUpdatePaperMeta({ issue: e.target.value })}
            placeholder="సంచిక:307"
            style={{
              padding: '6px',
              borderRadius: '4px',
              background: '#111827',
              color: '#fff',
              border: '1px solid #576574',
              fontSize: '11px',
              boxSizing: 'border-box'
            }}
          />
        </div>
        <button
          type="button"
          onClick={onApplyHeaderAndFooterBars}
          style={{
            padding: '7px 8px',
            background: '#2e7d32',
            color: '#fff',
            border: '1px solid #a5d6a7',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '11px'
          }}
        >
          ✓ లోగో, సంపుటి బార్ & క్లోజింగ్ బార్ సెట్ చేయి
        </button>
      </div>

      {/* 6. వార్త గ్రిడ్‌లు */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <label style={{ fontWeight: 'bold', color: '#eccc68', fontSize: '11px' }}>
          6. వార్త గ్రిడ్‌లు (News Grids)
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
          {[
            { type: 'SINGLE_COL', label: 'సింగిల్ కాలమ్ గ్రిడ్' },
            { type: 'DOUBLE_COL', label: 'డబుల్ కాలమ్ గ్రిడ్' },
            { type: 'L_SHAPE', label: 'L-షేప్ గ్రిడ్' },
            { type: 'L_SHAPE_OPP', label: 'L-షేప్ (రివర్స్) గ్రిడ్' }
          ].map((g) => (
            <button
              key={g.type}
              type="button"
              onClick={() => onSelectShape(selectedShape === g.type ? null : g.type)}
              style={{
                padding: '7px 6px',
                borderRadius: '4px',
                border: '1px solid #90caf9',
                background: selectedShape === g.type ? '#1565c0' : '#2f3542',
                color: '#fff',
                fontSize: '11px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onSaveMasterLayout}
        style={{
          padding: '8px 10px',
          background: '#ff9f43',
          color: '#000',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontWeight: 'bold',
          fontSize: '12px'
        }}
      >
        💾 మాస్టర్ లేఅవుట్ సేవ్ చేయి
      </button>
    </div>
  );
}

export default MasterPageSetupPanel;
