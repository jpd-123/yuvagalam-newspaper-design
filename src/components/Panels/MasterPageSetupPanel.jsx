import React, { useState } from 'react';

export function MasterPageSetupPanel({
  paperSize = 'BROADSHEET',
  onPageSizeChange = () => {},
  pageCount = 1,
  onPageCountChange = () => {},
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
  onSetPageSetup = () => {},
  selectedShape = null,
  onSelectShape = () => {},
  onSaveMasterLayout = () => {},
  onClose = () => {},
  compact = false
}) {
  const [columnCount, setColumnCount] = useState(4);
  const [statusNote, setStatusNote] = useState('');

  const handleLogoFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        onUploadMainLogo(ev.target.result);
        setStatusNote('లోగో అప్‌డేట్ అయింది');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const activeCount = Math.max(1, Number(pageCount || totalPages) || 1);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#1e272e',
        color: '#f5f6fa',
        borderRight: '1px solid #485460',
        padding: compact ? '8px' : '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '7px' : '9px',
        fontSize: compact ? '10.5px' : '12px',
        boxSizing: 'border-box',
        overflowY: 'auto'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #3c4852',
          paddingBottom: '5px',
          gap: '4px'
        }}
      >
        <strong style={{ color: '#ffd32a', fontSize: compact ? '11px' : '13px' }}>
          📐 పేజీ సెటప్ ({currentPage}/{activeCount})
        </strong>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: '#485460',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            padding: '3px 7px',
            cursor: 'pointer',
            fontSize: '10px',
            fontWeight: 'bold'
          }}
        >
          ✕
        </button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        <label style={{ fontWeight: 'bold', color: '#70a1ff', fontSize: '10.5px' }}>
          1. పేజీ సైజ్ & పేజీల సంఖ్య
        </label>
        <select
          value={paperSize}
          onChange={(e) => {
            onPageSizeChange(e.target.value);
            setStatusNote('పేజీ సైజ్ మారింది');
          }}
          style={{
            width: '100%', padding: '5px 6px', borderRadius: '4px',
            background: '#111827', color: '#fff', border: '1px solid #576574',
            fontSize: '11px', boxSizing: 'border-box'
          }}
        >
          <option value="BROADSHEET">బ్రాడ్ షీట్</option>
          <option value="A3 సైజ్">A3 సైజ్</option>
          <option value="జిల్లా టాబ్లెట్">జిల్లా టాబ్లెట్</option>
          <option value="మీడియం సైజ్">మీడియం సైజ్</option>
        </select>

        <select
          value={activeCount}
          onChange={(e) => {
            onPageCountChange(Number(e.target.value) || 1);
            setStatusNote('పేజీల సంఖ్య మారింది');
          }}
          style={{
            width: '100%', padding: '5px 6px', borderRadius: '4px',
            background: '#111827', color: '#fff', border: '1px solid #576574',
            fontSize: '11px', boxSizing: 'border-box'
          }}
        >
          {[...Array(16)].map((_, idx) => (
            <option key={idx + 1} value={idx + 1}>{idx + 1} పేజీలు</option>
          ))}
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#7bed9f', fontSize: '10.5px' }}>
          2. నిలువు గీతలు
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          {[2, 3, 4, 6].map((cols) => (
            <button
              key={cols} type="button"
              onClick={() => {
                setColumnCount(cols);
                onAddVerticalDividers(cols);
                setStatusNote(`${cols} కాలమ్ గీతలు వేసాం`);
              }}
              style={{
                padding: '5px 4px', borderRadius: '4px', border: '1px solid #7bed9f',
                background: columnCount === cols ? '#2ed573' : '#2f3542',
                color: columnCount === cols ? '#000' : '#fff',
                fontWeight: 'bold', fontSize: '10px', cursor: 'pointer'
              }}
            >
              {cols} కాలమ్
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#ffa502', fontSize: '10.5px' }}>
          3. మెయిన్ లోగో
        </label>
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          <label style={{ padding: '5px 7px', background: '#1e90ff', color: '#fff', borderRadius: '4px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}>
            అప్లోడ్
            <input type="file" accept="image/*" onChange={handleLogoFileChange} style={{ display: 'none' }} />
          </label>
          <button type="button" onClick={() => onMoveMainLogo(-15)} style={{ padding: '5px 7px', background: '#2f3542', color: '#fff', border: '1px solid #ffa502', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>←</button>
          <button type="button" onClick={() => onMoveMainLogo(15)} style={{ padding: '5px 7px', background: '#2f3542', color: '#fff', border: '1px solid #ffa502', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>→</button>
          {mainLogoUrl && (
            <button type="button" onClick={onClearMainLogo} style={{ padding: '5px 7px', background: '#c0392b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>✕</button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#ff7eb6', fontSize: '10.5px' }}>
          4. సంపుటి-సంచిక బార్
        </label>
        <input
          type="text" value={paperMeta.volume || ''}
          onChange={(e) => onUpdatePaperMeta({ volume: e.target.value })}
          placeholder="సంపుటి:02"
          style={{ padding: '5px', borderRadius: '4px', background: '#111827', color: '#fff', border: '1px solid #576574', fontSize: '10.5px', boxSizing: 'border-box' }}
        />
        <input
          type="text" value={paperMeta.issue || ''}
          onChange={(e) => onUpdatePaperMeta({ issue: e.target.value })}
          placeholder="సంచిక:307"
          style={{ padding: '5px', borderRadius: '4px', background: '#111827', color: '#fff', border: '1px solid #576574', fontSize: '10.5px', boxSizing: 'border-box' }}
        />
        <button
          type="button"
          onClick={() => {
            onApplyHeaderAndFooterBars();
            setStatusNote('బార్లు సెట్ అయ్యాయి');
          }}
          style={{ padding: '6px', background: '#2e7d32', color: '#fff', border: '1px solid #a5d6a7', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '10px' }}
        >
          బార్లు అప్లై చేయి
        </button>
      </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#eccc68', fontSize: '10.5px' }}>
          5. వార్త గ్రిడ్‌లు
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '4px' }}>
          {[
            { type: 'SINGLE_COL', label: 'సింగిల్ కాలమ్' },
            { type: 'DOUBLE_COL', label: 'డబుల్ కాలమ్' },
            { type: 'L_SHAPE', label: 'L-షేప్' },
            { type: 'L_SHAPE_OPP', label: 'L-రివర్స్' }
          ].map((g) => (
            <button
              key={g.type} type="button"
              onClick={() => onSelectShape(selectedShape === g.type ? null : g.type)}
              style={{
                padding: '6px', borderRadius: '4px', border: '1px solid #90caf9',
                background: selectedShape === g.type ? '#1565c0' : '#2f3542',
                color: '#fff', fontSize: '10.5px', fontWeight: 'bold',
                cursor: 'pointer', textAlign: 'left'
              }}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          onSetPageSetup();
          setStatusNote('పేజీ సెటప్ సెట్ అయింది!');
        }}
        style={{ padding: '8px 6px', background: '#00a8ff', color: '#000', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' }}
      >
        ✅ సెట్ ది పేజీ సెటప్
      </button>

      <button
        type="button"
        onClick={onSaveMasterLayout}
        style={{ padding: '8px 6px', background: '#ff9f43', color: '#000', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' }}
      >
        💾 మాస్టర్ సేవ్ చేయి
      </button>

      {statusNote && (
        <div style={{ color: '#7bed9f', fontSize: '10px', fontWeight: 'bold' }}>
          ✔ {statusNote}
        </div>
      )}
    </div>
  );
}

export default MasterPageSetupPanel;
