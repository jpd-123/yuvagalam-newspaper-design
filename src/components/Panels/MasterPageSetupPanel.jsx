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
