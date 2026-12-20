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
  onResizeMainLogo = () => {},
  paperMeta = {},
  onUpdatePaperMeta = () => {},
  onApplyHeaderAndFooterBars = () => {},
  onAddVerticalDividers = () => {},
  guideLineCount = 4,
  onGuideLineCountChange = () => {},
  showGuideLines = true,
  onToggleGuideLines = () => {},
  lockSettings = { bgColor: false, photo: false, font: false, dimensions: false },
  onToggleLockSetting = () => {},
  onSetPageSetup = () => {},
  selectedShape = null,
  onSelectShape = () => {},
  onSaveMasterLayout = () => {},
  onClose = () => {},
  compact = false
}) {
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #3c4852', paddingBottom: '5px' }}>
        <strong style={{ color: '#ffd32a', fontSize: compact ? '11px' : '13px' }}>
          📐 పేజీ సెటప్ ({currentPage}/{activeCount})
        </strong>
        <button
          type="button"
          onClick={onClose}
          style={{ background: '#485460', color: '#fff', border: 'none', borderRadius: '4px', padding: '3px 7px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}
        >
          ✕
        </button>
      </div>

      {/* 1. పేజీ సైజ్ & పేజీల సంఖ్య */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#70a1ff', fontSize: '10.5px' }}>1. పేజీ సైజ్ & పేజీల సంఖ్య</label>
        <select
          value={paperSize}
          onChange={(e) => { onPageSizeChange(e.target.value); setStatusNote('సైజ్ మారింది'); }}
          style={{ width: '100%', padding: '5px', borderRadius: '4px', background: '#111827', color: '#fff', border: '1px solid #576574', fontSize: '11px' }}
        >
          <option value="BROADSHEET">బ్రాడ్ షీట్</option>
          <option value="A3 సైజ్">A3 సైజ్</option>
          <option value="జిల్లా టాబ్లెట్">జిల్లా టాబ్లెట్</option>
          <option value="మీడియం సైజ్">మీడియం సైజ్</option>
        </select>
        <select
          value={activeCount}
          onChange={(e) => { onPageCountChange(Number(e.target.value) || 1); setStatusNote('పేజీల సంఖ్య మారింది'); }}
          style={{ width: '100%', padding: '5px', borderRadius: '4px', background: '#111827', color: '#fff', border: '1px solid #576574', fontSize: '11px' }}
        >
          {[...Array(16)].map((_, i) => <option key={i + 1} value={i + 1}>{i + 1} పేజీలు</option>)}
        </select>
      </div>

      {/* 2. లోగో సైజ్ & స్థానం */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#ffa502', fontSize: '10.5px' }}>2. లోగో సైజ్ & స్థానం</label>
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          <label style={{ padding: '5px 7px', background: '#1e90ff', color: '#fff', borderRadius: '4px', cursor: 'pointer', fontSize: '10px', fontWeight: 'bold' }}>
            అప్లోడ్ <input type="file" accept="image/*" onChange={handleLogoFileChange} style={{ display: 'none' }} />
          </label>
          <button type="button" onClick={() => onResizeMainLogo(-24, -6)} style={{ padding: '5px 7px', background: '#2f3542', color: '#fff', border: '1px solid #90caf9', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>-</button>
          <button type="button" onClick={() => onResizeMainLogo(24, 6)} style={{ padding: '5px 7px', background: '#2f3542', color: '#fff', border: '1px solid #90caf9', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>+</button>
          <button type="button" onClick={() => onMoveMainLogo(-15)} style={{ padding: '5px 7px', background: '#2f3542', color: '#fff', border: '1px solid #ffa502', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>←</button>
          <button type="button" onClick={() => onMoveMainLogo(15)} style={{ padding: '5px 7px', background: '#2f3542', color: '#fff', border: '1px solid #ffa502', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>→</button>
          {mainLogoUrl && <button type="button" onClick={onClearMainLogo} style={{ padding: '5px 7px', background: '#c0392b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>✕</button>}
        </div>
      </div>

      {/* 3. నిలువు గీతలు (గరిష్టంగా 10) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#7bed9f', fontSize: '10.5px' }}>3. నిలువు గీతలు (2 - 10 గైడ్స్)</label>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <select
            value={guideLineCount}
            onChange={(e) => { const n = Number(e.target.value) || 4; onGuideLineCountChange(n); onAddVerticalDividers(n); setStatusNote(`${n} గీతలు సెట్ అయ్యాయి`); }}
            style={{ flex: 1, padding: '5px', borderRadius: '4px', background: '#111827', color: '#fff', border: '1px solid #7bed9f', fontSize: '11px' }}
          >
            {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>{n} గీతలు</option>)}
          </select>
          <button
            type="button"
            onClick={onToggleGuideLines}
            style={{ padding: '5px 7px', borderRadius: '4px', border: 'none', background: showGuideLines ? '#2ed573' : '#576574', color: showGuideLines ? '#000' : '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}
          >
            {showGuideLines ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
      {/* 4. సంపుటి-సంచిక బార్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#ff7eb6', fontSize: '10.5px' }}>4. సంపుటి-సంచిక & బాటమ్ బార్</label>
        <input type="text" value={paperMeta.volume || ''} onChange={(e) => onUpdatePaperMeta({ volume: e.target.value })} placeholder="సంపుటి:02" style={{ padding: '5px', borderRadius: '4px', background: '#111827', color: '#fff', border: '1px solid #576574', fontSize: '10.5px' }} />
        <input type="text" value={paperMeta.issue || ''} onChange={(e) => onUpdatePaperMeta({ issue: e.target.value })} placeholder="సంచిక:307" style={{ padding: '5px', borderRadius: '4px', background: '#111827', color: '#fff', border: '1px solid #576574', fontSize: '10.5px' }} />
        <button type="button" onClick={() => { onApplyHeaderAndFooterBars(); setStatusNote('బార్లు అప్లై అయ్యాయి'); }} style={{ padding: '6px', background: '#2e7d32', color: '#fff', border: '1px solid #a5d6a7', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '10px' }}>బార్లు అప్లై చేయి</button>
      </div>

      {/* 5. మాస్టర్ లాక్ ఆప్షన్లు */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#ffd32a', fontSize: '10.5px' }}>5. మాస్టర్ లాక్ (ఫాంట్ సైజ్ ఆటో-ఫిట్)</label>
        {[
          ['bgColor', 'BG కలర్ లాక్'],
          ['photo', 'ఫోటో లాక్'],
          ['font', 'ఫాంట్ లాక్'],
          ['dimensions', 'H & W లాక్ (ఫాంట్ మారుతుంది)']
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onToggleLockSetting(key)}
            style={{ padding: '5px 6px', borderRadius: '4px', border: '1px solid #ffd32a', background: lockSettings[key] ? '#f9ca24' : '#2f3542', color: lockSettings[key] ? '#000' : '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer', textAlign: 'left' }}
          >
            {lockSettings[key] ? '🔒 ' : '🔓 '} {label}
          </button>
        ))}
      </div>

      {/* 6. వార్త గ్రిడ్‌లు */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontWeight: 'bold', color: '#eccc68', fontSize: '10.5px' }}>6. వార్త గ్రిడ్‌లు</label>
        {[
          ['SINGLE_COL', 'సింగిల్ కాలమ్'],
          ['DOUBLE_COL', 'డబుల్ కాలమ్'],
          ['L_SHAPE', 'L-షేప్'],
          ['L_SHAPE_OPP', 'L-రివర్స్']
        ].map(([type, label]) => (
          <button
            key={type}
            type="button"
            onClick={() => onSelectShape(selectedShape === type ? null : type)}
            style={{ padding: '6px', borderRadius: '4px', border: '1px solid #90caf9', background: selectedShape === type ? '#1565c0' : '#2f3542', color: '#fff', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer', textAlign: 'left' }}
          >
            {label}
          </button>
        ))}
      </div>

      <button type="button" onClick={() => { onSetPageSetup(); setStatusNote('పేజీ సెటప్ సెట్ అయింది!'); }} style={{ padding: '8px 6px', background: '#00a8ff', color: '#000', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' }}>✅ సెట్ ది పేజీ సెటప్</button>
      <button type="button" onClick={onSaveMasterLayout} style={{ padding: '8px 6px', background: '#ff9f43', color: '#000', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' }}>💾 మాస్టర్ సేవ్ చేయి</button>
      {statusNote && <div style={{ color: '#7bed9f', fontSize: '10px', fontWeight: 'bold' }}>✔ {statusNote}</div>}
    </div>
  );
}

export default MasterPageSetupPanel;
