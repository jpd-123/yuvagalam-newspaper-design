import React, { useState, useRef, useEffect } from 'react';
import { isNewsGridType } from '../../utils/appLayoutHelpers';
import { NEWS_MODEL_OPTIONS, buildGridContentPatch, buildPhotoUploadPatch } from '../../utils/leftToolPanelHelper';

export function LeftToolPanel({
  isMobileView = false, activeTool = 'POINTER', selectedShape = null, selectedElement = null,
  totalPages = 1, savedLayoutsCount = 0, onAddPage = () => {}, onOpenSavedMasters = () => {},
  onOpenPdfModal = () => {}, onSelectTool = () => {}, onSelectShape = () => {},
  onClearSelection = () => {}, onUpdateSelectedElement = () => {}
}) {
  const fileInputRef = useRef(null), longPressTimerRef = useRef(null);
  const isGridSelected = Boolean(selectedElement && isNewsGridType(selectedElement.type));
  const isPhotoSelected = Boolean(selectedElement && (selectedElement.type === 'PICTURE' || selectedElement.photoUrl || selectedElement.imageUrl));
  const [headline, setHeadline] = useState(''), [subHeadlines, setSubHeadlines] = useState(''), [dateLine, setDateLine] = useState(''), [bodyText, setBodyText] = useState('');
  const [photoMoveArmed, setPhotoMoveArmed] = useState(false), [photoMoveHint, setPhotoMoveHint] = useState('');

  useEffect(() => {
    if (!selectedElement) { setHeadline(''); setSubHeadlines(''); setDateLine(''); setBodyText(''); setPhotoMoveArmed(false); return; }
    setHeadline(selectedElement.headline || ''); setSubHeadlines(selectedElement.subHeadlines || ''); setDateLine(selectedElement.dateLine || ''); setBodyText(selectedElement.text || '');
  }, [selectedElement?.id]);
  useEffect(() => () => { if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current); }, []);

  const emitGridContentPatch = (patch) => {
    if (!isGridSelected || !selectedElement) return;
    const nextPatch = buildGridContentPatch(selectedElement, patch, { headline, subHeadlines, dateLine, bodyText });
    onUpdateSelectedElement(nextPatch);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('SATHVIKA_QUICK_NEWS_PLACE', {
        detail: {
          targetGridId: selectedElement.id, headline: nextPatch.headline, subHeadlines: nextPatch.subHeadlines,
          dateLine: nextPatch.dateLine, bodyText: nextPatch.text, gridType: nextPatch.type || selectedElement.type
        }
      }));
    }
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target?.files?.[0];
    if (!file || !selectedElement) return;
    const reader = new FileReader();
    reader.onload = (ev) => { const url = String(ev.target?.result || ''); if (url) onUpdateSelectedElement(buildPhotoUploadPatch(selectedElement, url)); };
    reader.readAsDataURL(file); e.target.value = '';
  };
  const applyPhotoShape = (shape) => { if (selectedElement) onUpdateSelectedElement(isGridSelected ? { photoShape: shape, photoBorderRadius: shape === 'ROUND' ? '50%' : '0px' } : { photoShape: shape, borderRadius: shape === 'ROUND' ? '50%' : '0px' }); };
  const resizePhotoBy = (dw, dh) => { if (!selectedElement) return; onUpdateSelectedElement(isGridSelected ? { photoWidth: Math.max(48, (selectedElement.photoWidth || 140) + dw), photoHeight: Math.max(48, (selectedElement.photoHeight || 100) + dh) } : { width: Math.max(48, (selectedElement.width || 140) + dw), height: Math.max(48, (selectedElement.height || 100) + dh) }); };
  const startPhotoLongPress = () => { if (!selectedElement) return; if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current); setPhotoMoveHint('ఒత్తి పడుతున్నారు...'); longPressTimerRef.current = setTimeout(() => { setPhotoMoveArmed(true); onSelectTool('POINTER'); setPhotoMoveHint('ఇప్పుడు ఫోటోను మూవ్ చేయండి'); }, 450); };
  const cancelPhotoLongPress = () => { if (longPressTimerRef.current) { clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; } if (!photoMoveArmed) setPhotoMoveHint(''); };
  const nudgePhotoPosition = (dx, dy) => { if (!selectedElement) return; onUpdateSelectedElement(isGridSelected ? { photoX: (selectedElement.photoX ?? 12) + dx, photoY: (selectedElement.photoY ?? 56) + dy } : { x: (selectedElement.x || 0) + dx, y: (selectedElement.y || 0) + dy }); };
  const inputStyle = { width: '100%', padding: '4px 5px', borderRadius: '4px', border: '1px solid #57606f', background: '#11161b', color: '#fff', fontSize: '10px', boxSizing: 'border-box' };
  return (
    <div style={{ width: isMobileView ? '156px' : '210px', height: '100%', background: '#1c242b', color: '#f5f6fa', borderRight: '1px solid #3c4852', padding: isMobileView ? '8px' : '10px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: isMobileView ? '10.5px' : '12px', boxSizing: 'border-box', overflowY: 'auto' }}>
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoFileChange} />
      <div style={{ borderBottom: '1px solid #34404a', paddingBottom: '5px' }}><strong style={{ color: '#70a1ff' }}>🛠️ లెఫ్ట్ టూల్స్</strong></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
        <button type="button" onClick={() => { onSelectShape(null); onSelectTool('POINTER'); }} style={{ padding: '5px', borderRadius: '4px', border: '1px solid #70a1ff', background: activeTool === 'POINTER' ? '#1565c0' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold' }}>↖ మూవ్</button>
        <button type="button" onClick={() => { onSelectShape(null); onSelectTool('TEXT'); }} style={{ padding: '5px', borderRadius: '4px', border: '1px solid #7bed9f', background: activeTool === 'TEXT' ? '#2e7d32' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold' }}>T టెక్స్ట్</button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px', opacity: isGridSelected ? 1 : 0.65 }}>
        <label style={{ fontSize: '10px', color: '#7bed9f', fontWeight: 'bold' }}>📰 వార్త గ్రిడ్ కంటెంట్</label>
        {!isGridSelected && <div style={{ fontSize: '9.5px', color: '#ffcc80', background: '#3b2d15', padding: '4px', borderRadius: '4px' }}>ముందుగా పేజీ మీద వార్త గ్రిడ్‌ను సెలక్ట్ చేయండి.</div>}
        <input type="text" value={headline} disabled={!isGridSelected} placeholder="హెడ్ లైన్ పేస్ట్ చేయండి" onChange={(e) => { setHeadline(e.target.value); emitGridContentPatch({ headline: e.target.value }); }} style={inputStyle} />
        <input type="text" value={subHeadlines} disabled={!isGridSelected} placeholder="సబ్ హెడ్ లైన్స్" onChange={(e) => { setSubHeadlines(e.target.value); emitGridContentPatch({ subHeadlines: e.target.value }); }} style={inputStyle} />
        <input type="text" value={dateLine} disabled={!isGridSelected} placeholder="డేట్ లైన్" onChange={(e) => { setDateLine(e.target.value); emitGridContentPatch({ dateLine: e.target.value }); }} style={inputStyle} />
        <textarea rows={3} value={bodyText} disabled={!isGridSelected} placeholder="బాడీ వార్త పేస్ట్ చేయండి" onChange={(e) => { setBodyText(e.target.value); emitGridContentPatch({ bodyText: e.target.value }); }} style={{ ...inputStyle, resize: 'vertical' }} />
        <button type="button" disabled={!isGridSelected} onClick={() => fileInputRef.current?.click()} style={{ padding: '5px 6px', borderRadius: '4px', border: '1px solid #4fc3f7', background: isGridSelected ? '#0277bd' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold' }}>🖼️ ఫోటో అప్‌లోడ్</button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px', opacity: selectedElement ? 1 : 0.6 }}>
        <label style={{ fontSize: '10px', color: '#80cbc4', fontWeight: 'bold' }}>🖼️ ఫోటో ఆకారం & సైజ్</label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <button type="button" disabled={!selectedElement} onClick={() => applyPhotoShape('ROUND')} style={{ padding: '4px', fontSize: '9.5px' }}>⭕ రౌండ్ ఫోటో</button>
          <button type="button" disabled={!selectedElement} onClick={() => applyPhotoShape('RECT')} style={{ padding: '4px', fontSize: '9.5px' }}>▭ దీర్ఘ చతురస్రం</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <button type="button" disabled={!selectedElement} onClick={() => resizePhotoBy(-14, -10)} style={{ padding: '4px', fontSize: '9.5px' }}>ఫోటో -</button>
          <button type="button" disabled={!selectedElement} onClick={() => resizePhotoBy(14, 10)} style={{ padding: '4px', fontSize: '9.5px' }}>ఫోటో +</button>
        </div>
        <button type="button" disabled={!selectedElement} onMouseDown={startPhotoLongPress} onMouseUp={cancelPhotoLongPress} onMouseLeave={cancelPhotoLongPress} onTouchStart={startPhotoLongPress} onTouchEnd={cancelPhotoLongPress} onTouchCancel={cancelPhotoLongPress} style={{ padding: '5px 6px', borderRadius: '4px', border: '1px solid #ffb74d', background: photoMoveArmed ? '#ef6c00' : '#2f3542', color: '#fff', fontSize: '9.5px', fontWeight: 'bold' }}>{photoMoveArmed ? '✅ ఫోటో మూవ్ యాక్టివ్' : '✋ ఒత్తి పట్టి ఫోటో మూవ్'}</button>
        {photoMoveArmed && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3px' }}><button type="button" onClick={() => nudgePhotoPosition(-8, 0)}>←</button><button type="button" onClick={() => nudgePhotoPosition(8, 0)}>→</button><button type="button" onClick={() => nudgePhotoPosition(0, -8)}>↑</button><button type="button" onClick={() => nudgePhotoPosition(0, 8)}>↓</button></div>}
        {photoMoveHint && <div style={{ fontSize: '9px', color: '#ffcc80' }}>{photoMoveHint}</div>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label style={{ fontSize: '10px', color: '#eccc68', fontWeight: 'bold' }}>📐 వార్త మోడల్స్ & గీతలు</label>
        {NEWS_MODEL_OPTIONS.map(([type, label]) => (
          <button
            key={type}
            type="button"
            onClick={() => {
              if (isGridSelected && type !== 'DIVIDER') {
                onUpdateSelectedElement({ type });
                onSelectShape(null);
              } else {
                onSelectShape(selectedShape === type ? null : type);
              }
            }}
            style={{
              padding: '5px 6px', borderRadius: '4px', border: '1px solid #90caf9',
              background: (isGridSelected && selectedElement.type === type) || selectedShape === type ? '#1565c0' : '#2f3542',
              color: '#fff', fontSize: '10px', fontWeight: 'bold', textAlign: 'left'
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {selectedElement && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
          <label style={{ fontSize: '10px', color: '#ffa502', fontWeight: 'bold' }}>సెలెక్ట్ అయిన అంశం {isPhotoSelected ? '(ఫోటో)' : ''}</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}><button type="button" onClick={() => onUpdateSelectedElement({ width: Math.max(80, (selectedElement.width || 240) - 12) })} style={{ padding: '4px', fontSize: '10px' }}>W -</button><button type="button" onClick={() => onUpdateSelectedElement({ width: (selectedElement.width || 240) + 12 })} style={{ padding: '4px', fontSize: '10px' }}>W +</button></div>
          <button type="button" onClick={() => { setPhotoMoveArmed(false); setPhotoMoveHint(''); onClearSelection(); }} style={{ padding: '4px', fontSize: '10px', background: '#485460', color: '#fff', border: 'none', borderRadius: '4px' }}>సెలక్షన్ తీసివేయి</button>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: 'auto', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
        <button type="button" onClick={onAddPage} style={{ padding: '6px', background: '#2e7d32', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold' }}>+ పేజీ ({totalPages})</button>
        <button type="button" onClick={onOpenSavedMasters} style={{ padding: '6px', background: '#37474f', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold' }}>సేవ్డ్ మాస్టర్స్ ({savedLayoutsCount})</button>
        <button type="button" onClick={onOpenPdfModal} style={{ padding: '6px', background: '#e65100', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold' }}>PDF ఎగుమతి</button>
      </div>
    </div>
  );
}
export default LeftToolPanel;
