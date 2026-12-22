import React, { useState } from 'react';

export function MasterPageSetupPanel({
  paperSize = 'BROADSHEET',
  onPageSizeChange = () => {},
  pageCount = 1,
  onPageCountChange = () => {},
  currentPage = 1,
  totalPages = 1,
  savedPagesMap = {},
  logoEnabled = true,
  onToggleLogoEnabled = () => {},
  mainLogoUrl = '',
  onUploadMainLogo = () => {},
  onClearMainLogo = () => {},
  onMoveMainLogo = () => {},
  onResizeMainLogo = () => {},
  paperMeta = {},
  onUpdatePaperMeta = () => {},
  headerBarEnabled = true,
  onToggleHeaderBarEnabled = () => {},
  footerBarEnabled = true,
  onToggleFooterBarEnabled = () => {},
  onApplyHeaderAndFooterBars = () => {},
  onAddVerticalDividers = () => {},
  guideLineCount = 4,
  onGuideLineCountChange = () => {},
  showGuideLines = true,
  onToggleGuideLines = () => {},
  onAddNewsGrid = () => {},
  hasSelectedElement = false,
  onResizeSelectedElement = () => {},
  onSaveCurrentPageAndNext = () => {},
  onSaveFinalMasterDesign = () => {},
  onClose = () => {},
  compact = false
}) {
  const [statusNote, setStatusNote] = useState('');
  const activeCount = Math.max(1, Number(pageCount || totalPages) || 1);
  const savedCount = Object.values(savedPagesMap || {}).filter(Boolean).length;

  const handleLogoFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        onUploadMainLogo(ev.target.result);
        setStatusNote('లోగో అప్‌లోడ్ అయింది');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div style={{ width: '100%', height: '100%', background: '#1e272e', color: '#f5f6fa', borderRight: '1px solid #485460', padding: compact ? '8px' : '10px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: compact ? '10.5px' : '12px', boxSizing: 'border-box', overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #3c4852', paddingBottom: '5px' }}>
        <strong style={{ color: '#ffd32a' }}>📐 పేజీ సెటప్ ({currentPage}/{activeCount})</strong>
        <button type="button" onClick={onClose} style={{ background: '#485460', color: '#fff', border: 'none', borderRadius: '4px', padding: '3px 7px', cursor: 'pointer' }}>✕</button>
      </div>

      <div style={{ fontSize: '10px', color: '#80cbc4' }}>సేవ్ అయిన పేజీలు: {savedCount} / {activeCount}</div>

      <select value={paperSize} onChange={(e) => onPageSizeChange(e.target.value)} style={{ padding: '5px', background: '#111827', color: '#fff', border: '1px solid #576574', borderRadius: '4px' }}>
        <option value="BROADSHEET">బ్రాడ్ షీట్</option>
        <option value="A3 సైజ్">A3 సైజ్</option>
        <option value="జిల్లా టాబ్లెట్">జిల్లా టాబ్లెట్</option>
        <option value="మీడియం సైజ్">మీడియం సైజ్</option>
      </select>

      <select value={activeCount} onChange={(e) => onPageCountChange(Number(e.target.value) || 1)} style={{ padding: '5px', background: '#111827', color: '#fff', border: '1px solid #576574', borderRadius: '4px' }}>
        {[...Array(16)].map((_, i) => <option key={i + 1} value={i + 1}>{i + 1} పేజీలు</option>)}
      </select>

      {/* లోగో ON/OFF (పేజీ 1 ON, 2+ OFF) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ color: '#ffa502', fontSize: '10.5px' }}>లోగో</strong>
          <button type="button" onClick={onToggleLogoEnabled} style={{ padding: '2px 8px', borderRadius: '4px', border: 'none', background: logoEnabled ? '#2ed573' : '#576574', color: logoEnabled ? '#000' : '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
            {logoEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
        {logoEnabled && (
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            <label style={{ padding: '4px 6px', background: '#1e90ff', color: '#fff', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>
              అప్లోడ్ <input type="file" accept="image/*" onChange={handleLogoFile} style={{ display: 'none' }} />
            </label>
            <button type="button" onClick={() => onResizeMainLogo(-24, -6)} style={{ padding: '4px 6px' }}>-</button>
            <button type="button" onClick={() => onResizeMainLogo(24, 6)} style={{ padding: '4px 6px' }}>+</button>
            <button type="button" onClick={() => onMoveMainLogo(-15)} style={{ padding: '4px 6px' }}>←</button>
            <button type="button" onClick={() => onMoveMainLogo(15)} style={{ padding: '4px 6px' }}>→</button>
            {mainLogoUrl && <button type="button" onClick={onClearMainLogo} style={{ padding: '4px 6px', background: '#c0392b', color: '#fff', border: 'none', borderRadius: '4px' }}>✕</button>}
          </div>
        )}
      </div>
      {/* నిలువు గీతలు */}
      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
        <select value={guideLineCount} onChange={(e) => { const n = Number(e.target.value) || 4; onGuideLineCountChange(n); onAddVerticalDividers(n); }} style={{ flex: 1, padding: '5px', background: '#111827', color: '#fff', border: '1px solid #7bed9f', borderRadius: '4px' }}>
          {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>{n} నిలువు గీతలు</option>)}
        </select>
        <button type="button" onClick={onToggleGuideLines} style={{ padding: '5px 7px', border: 'none', borderRadius: '4px', background: showGuideLines ? '#2ed573' : '#576574', color: showGuideLines ? '#000' : '#fff', fontSize: '10px', fontWeight: 'bold' }}>
          {showGuideLines ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* టాప్ హెడర్ బార్ & బాటమ్ బార్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button type="button" onClick={onToggleHeaderBarEnabled} style={{ flex: 1, padding: '4px', fontSize: '10px', background: headerBarEnabled ? '#1565c0' : '#37474f', color: '#fff', border: 'none', borderRadius: '4px' }}>టాప్ బార్: {headerBarEnabled ? 'ON' : 'OFF'}</button>
          <button type="button" onClick={onToggleFooterBarEnabled} style={{ flex: 1, padding: '4px', fontSize: '10px', background: footerBarEnabled ? '#2e7d32' : '#37474f', color: '#fff', border: 'none', borderRadius: '4px' }}>బాటమ్ బార్: {footerBarEnabled ? 'ON' : 'OFF'}</button>
        </div>
        <input type="text" value={paperMeta.headerText || ''} onChange={(e) => onUpdatePaperMeta({ headerText: e.target.value })} placeholder="పత్రిక పేరు   జనరల్ వార్తలు   తేదీ" style={{ padding: '5px', background: '#111827', color: '#fff', border: '1px solid #576574', borderRadius: '4px', fontSize: '10.5px' }} />
        <button type="button" onClick={() => { onApplyHeaderAndFooterBars(); setStatusNote('బార్లు అప్లై అయ్యాయి'); }} style={{ padding: '6px', background: '#2e7d32', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 'bold', fontSize: '10.5px' }}>బార్లు అప్లై చేయి</button>
      </div>

      {/* వార్తల గ్రిడ్ & ప్యానెల్ హైట్/విడ్త్ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <button type="button" onClick={() => { onAddNewsGrid(); setStatusNote('వార్తల గ్రిడ్ చేర్చబడింది'); }} style={{ padding: '6px', background: '#0288d1', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 'bold', fontSize: '10.5px' }}>+ వార్తల గ్రిడ్</button>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <button type="button" disabled={!hasSelectedElement} onClick={() => onResizeSelectedElement(-12, 0)} style={{ padding: '4px', fontSize: '10px' }}>W -</button>
          <button type="button" disabled={!hasSelectedElement} onClick={() => onResizeSelectedElement(12, 0)} style={{ padding: '4px', fontSize: '10px' }}>W +</button>
          <button type="button" disabled={!hasSelectedElement} onClick={() => onResizeSelectedElement(0, -12)} style={{ padding: '4px', fontSize: '10px' }}>H -</button>
          <button type="button" disabled={!hasSelectedElement} onClick={() => onResizeSelectedElement(0, 12)} style={{ padding: '4px', fontSize: '10px' }}>H +</button>
        </div>
      </div>

      {/* పేజీ-వారీ సేవ్ & ఫైనల్ సేవ్ */}
      <button type="button" onClick={() => { onSaveCurrentPageAndNext(); setStatusNote(`పేజీ ${currentPage} సేవ్ అయింది`); }} style={{ padding: '7px', background: '#00a8ff', color: '#000', border: 'none', borderRadius: '4px', fontWeight: 'bold', fontSize: '11px' }}>
        {currentPage < activeCount ? `💾 పేజీ ${currentPage} సేవ్ & నెక్స్ట్` : `💾 పేజీ ${currentPage} సేవ్`}
      </button>
      <button type="button" onClick={onSaveFinalMasterDesign} style={{ padding: '8px', background: '#ff9f43', color: '#000', border: 'none', borderRadius: '4px', fontWeight: 'bold', fontSize: '11px' }}>
        ✅ చివరగా సేవ్ డిజైన్
      </button>
      {statusNote && <div style={{ color: '#7bed9f', fontSize: '10px' }}>✔ {statusNote}</div>}
    </div>
  );
}

export default MasterPageSetupPanel;
