import React, { useState } from 'react';

export function MasterPageSetupPanel({
  paperSize = 'BROADSHEET', onPageSizeChange = () => {},
  pageCount = 1, onPageCountChange = () => {},
  currentPage = 1, totalPages = 1, onSelectPage = () => {},
  savedPagesMap = {}, logoEnabled = true, onToggleLogoEnabled = () => {},
  mainLogoUrl = '', onUploadMainLogo = () => {}, onClearMainLogo = () => {},
  onMoveMainLogo = () => {}, onAddMastheadSideSlot = () => {},
  paperMeta = {}, onUpdatePaperMeta = () => {},
  headerBarEnabled = true, onToggleHeaderBarEnabled = () => {},
  footerBarEnabled = true, onToggleFooterBarEnabled = () => {},
  onAddVerticalDividers = () => {}, guideLineCount = 4, onGuideLineCountChange = () => {},
  showGuideLines = true, onToggleGuideLines = () => {},
  pendingGridPlacement = false, onArmNewsGridPlacement = () => {},
  hasSelectedElement = false, onResizeSelectedElement = () => {},
  onSaveCurrentPageAndNext = () => {}, onSaveFinalMasterDesign = () => {},
  onClose = () => {}, compact = false
}) {
  const [statusNote, setStatusNote] = useState('');
  const [slotSide, setSlotSide] = useState('LEFT');
  const activeCount = Math.max(1, Number(pageCount || totalPages) || 1);
  const savedCount = Object.values(savedPagesMap || {}).filter(Boolean).length;

  const handleLogoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        onUploadMainLogo(ev.target.result);
        setStatusNote('లోగో సెట్ అయింది');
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

      {/* పేజీ సెలెక్టర్ (సేవ్ చేసినా వెనక్కి వచ్చి మార్చడానికి) */}
      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
        {[...Array(activeCount)].map((_, i) => {
          const p = i + 1;
          const isSaved = Boolean(savedPagesMap?.[p]);
          return (
            <button key={p} type="button" onClick={() => onSelectPage(p)} style={{ padding: '3px 7px', borderRadius: '4px', border: '1px solid #70a1ff', background: currentPage === p ? '#1565c0' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
              P{p}{isSaved ? ' ✓' : ''}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: '10px', color: '#80cbc4' }}>సేవ్ అయినవి: {savedCount}/{activeCount}</div>

      <select value={paperSize} onChange={(e) => onPageSizeChange(e.target.value)} style={{ padding: '5px', background: '#111827', color: '#fff', border: '1px solid #576574', borderRadius: '4px' }}>
        <option value="BROADSHEET">బ్రాడ్ షీట్</option>
        <option value="A3 సైజ్">A3 సైజ్</option>
        <option value="జిల్లా టాబ్లెట్">జిల్లా టాబ్లెట్</option>
        <option value="మీడియం సైజ్">మీడియం సైజ్</option>
      </select>
      <select value={activeCount} onChange={(e) => onPageCountChange(Number(e.target.value) || 1)} style={{ padding: '5px', background: '#111827', color: '#fff', border: '1px solid #576574', borderRadius: '4px' }}>
        {[...Array(16)].map((_, i) => <option key={i + 1} value={i + 1}>{i + 1} పేజీలు</option>)}
      </select>

      {/* లోగో: పేజీ 1లో మాత్రమే ON; సైజ్ +/- లేదు, స్థానం మాత్రమే */}
      {currentPage === 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ color: '#ffa502', fontSize: '10.5px' }}>లోగో (పేజీ 1)</strong>
            <button type="button" onClick={onToggleLogoEnabled} style={{ padding: '2px 8px', borderRadius: '4px', border: 'none', background: logoEnabled ? '#2ed573' : '#576574', color: logoEnabled ? '#000' : '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
              {logoEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {logoEnabled && (
            <>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                <label style={{ padding: '4px 6px', background: '#1e90ff', color: '#fff', borderRadius: '4px', cursor: 'pointer', fontSize: '10px' }}>
                  అప్లోడ్ <input type="file" accept="image/*" onChange={handleLogoFile} style={{ display: 'none' }} />
                </label>
                <button type="button" onClick={() => onMoveMainLogo(-15, 0)} style={{ padding: '4px 6px' }}>←</button>
                <button type="button" onClick={() => onMoveMainLogo(15, 0)} style={{ padding: '4px 6px' }}>→</button>
                <button type="button" onClick={() => onMoveMainLogo(0, -8)} style={{ padding: '4px 6px' }}>↑</button>
                <button type="button" onClick={() => onMoveMainLogo(0, 8)} style={{ padding: '4px 6px' }}>↓</button>
                {mainLogoUrl && <button type="button" onClick={onClearMainLogo} style={{ padding: '4px 6px', background: '#c0392b', color: '#fff', border: 'none', borderRadius: '4px' }}>✕</button>}
              </div>

              {typeof onAddMastheadSideSlot === 'function' && (
                <div style={{ marginTop: '6px', padding: '6px', background: '#263238', borderRadius: '4px', border: '1px solid #455a64' }}>
                  <div style={{ fontSize: '10.5px', color: '#ffcc80', fontWeight: 'bold', marginBottom: '4px' }}>
                    లోగో పక్కన స్లాట్ (ఎడమ / కుడి)
                  </div>
                  <div style={{ display: 'flex', gap: '4px', marginBottom: '4px' }}>
                    <button
                      type="button"
                      onClick={() => setSlotSide('LEFT')}
                      style={{ flex: 1, fontSize: '10px', padding: '3px', borderRadius: '3px', border: 'none', cursor: 'pointer', background: slotSide === 'LEFT' ? '#1565c0' : '#37474f', color: '#fff', fontWeight: 'bold' }}
                    >
                      ఎడమ
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlotSide('RIGHT')}
                      style={{ flex: 1, fontSize: '10px', padding: '3px', borderRadius: '3px', border: 'none', cursor: 'pointer', background: slotSide === 'RIGHT' ? '#1565c0' : '#37474f', color: '#fff', fontWeight: 'bold' }}
                    >
                      కుడి
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => { onAddMastheadSideSlot(slotSide, 'IMAGE'); setStatusNote(`${slotSide === 'LEFT' ? 'ఎడమ' : 'కుడి'}వైపు ఇమేజ్ స్లాట్ చేరింది`); }} style={{ fontSize: '10px', padding: '4px 6px', borderRadius: '4px', border: 'none', cursor: 'pointer' }}>
                      🖼 ఇమేజ్
                    </button>
                    <button type="button" onClick={() => { onAddMastheadSideSlot(slotSide, 'NEWS'); setStatusNote(`${slotSide === 'LEFT' ? 'ఎడమ' : 'కుడి'}వైపు చిన్న వార్త స్లాట్ చేరింది`); }} style={{ fontSize: '10px', padding: '4px 6px', borderRadius: '4px', border: 'none', cursor: 'pointer' }}>
                      📰 చిన్న వార్త
                    </button>
                    <button type="button" onClick={() => { onAddMastheadSideSlot(slotSide, 'REPORTERS_AD'); setStatusNote(`${slotSide === 'LEFT' ? 'ఎడమ' : 'కుడి'}వైపు విలేకరులు కావలెను యాడ్ చేరింది`); }} style={{ fontSize: '10px', padding: '4px 6px', background: '#b71c1c', color: '#fff', borderRadius: '4px', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
                      📢 విలేకరులు కావలెను
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
