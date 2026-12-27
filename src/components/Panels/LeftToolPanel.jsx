import React, { useState, useRef, useEffect } from 'react';
import { isNewsGridType } from '../../utils/appLayoutHelpers';
import {
  NEWS_MODEL_OPTIONS,
  BULLET_OPTIONS,
  buildGridContentPatch,
  buildPhotoUploadPatch,
  normalizeGridPhotos,
  getDefaultFieldStyles
} from '../../utils/leftToolPanelHelper';

const FONTS = ['Gidugu', 'Ramabhadra', 'Mallanna', 'NTR', 'Ponnala', 'Suranna', 'TenaliRamakrishna'];
const STYLE_KEY_MAP = { H: 'headlineStyle', Sub: 'subStyle', Date: 'dateStyle', Body: 'bodyStyle' };

export function LeftToolPanel({
  isMobileView = false, activeTool = 'POINTER', selectedShape = null, selectedElement = null,
  totalPages = 1, savedLayoutsCount = 0, onAddPage = () => {}, onOpenSavedMasters = () => {},
  onOpenPdfModal = () => {}, onSelectTool = () => {}, onSelectShape = () => {},
  onClearSelection = () => {}, onUpdateSelectedElement = () => {}
}) {
  const fileInputRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const isGridSelected = Boolean(selectedElement && isNewsGridType(selectedElement.type));

  const [activeField, setActiveField] = useState('H');
  const [headline, setHeadline] = useState('');
  const [subHeadlines, setSubHeadlines] = useState('');
  const [dateLine, setDateLine] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [photoMoveArmed, setPhotoMoveArmed] = useState(false);
  const [photoMoveHint, setPhotoMoveHint] = useState('');

  useEffect(() => {
    if (!selectedElement) {
      setHeadline(''); setSubHeadlines(''); setDateLine(''); setBodyText('');
      setPhotoMoveArmed(false); setPhotoMoveHint('');
      return;
    }
    setHeadline(selectedElement.headline || '');
    setSubHeadlines(selectedElement.subHeadlines || '');
    setDateLine(selectedElement.dateLine || '');
    setBodyText(selectedElement.text || '');
  }, [selectedElement?.id]);

  useEffect(() => () => { if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current); }, []);

  const photos = selectedElement ? normalizeGridPhotos(selectedElement) : [];
  const activePhoto = photos.find((p) => p.id === selectedElement?.activePhotoId) || photos[photos.length - 1] || null;

  const defaults = getDefaultFieldStyles(selectedElement?.fontFamily || 'Gidugu', selectedElement?.color || '#000000');
  const styleKey = STYLE_KEY_MAP[activeField] || 'headlineStyle';
  const currentFieldStyle = { ...(defaults[styleKey] || {}), ...(selectedElement?.[styleKey] || {}) };

  const emitGridContentPatch = (patch) => {
    if (!isGridSelected || !selectedElement) return;
    const nextPatch = buildGridContentPatch(selectedElement, patch, { headline, subHeadlines, dateLine, bodyText });
    onUpdateSelectedElement(nextPatch);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('SATHVIKA_QUICK_NEWS_PLACE', {
        detail: {
          targetGridId: selectedElement.id,
          headline: nextPatch.headline,
          subHeadlines: nextPatch.subHeadlines,
          dateLine: nextPatch.dateLine,
          bodyText: nextPatch.text,
          gridType: nextPatch.type || selectedElement.type
        }
      }));
    }
  };

  const updateActiveFieldStyle = (stylePatch) => {
    if (!selectedElement) return;
    const nextStyle = { ...currentFieldStyle, ...stylePatch };
    const rootPatch = { [styleKey]: nextStyle };
    if (activeField === 'Body') {
      if (stylePatch.color) rootPatch.color = stylePatch.color;
      if (stylePatch.bgColor) rootPatch.bgColor = stylePatch.bgColor;
      if (stylePatch.fontFamily) rootPatch.fontFamily = stylePatch.fontFamily;
      if (stylePatch.align) rootPatch.textAlign = stylePatch.align;
    }
    onUpdateSelectedElement(rootPatch);
  };

  const applyBulletToSub = (bullet) => {
    const lines = String(subHeadlines || '').split('\n').filter((l) => l.trim().length > 0);
    const baseLines = lines.length ? lines : ['సబ్ హెడ్ లైన్'];
    const nextSub = baseLines.map((line) => {
      const cleaned = line.replace(/^[•▸▪❖—★]\s*/, '').trim();
      return `${bullet} ${cleaned}`;
    }).join('\n');
    setSubHeadlines(nextSub);
    emitGridContentPatch({ subHeadlines: nextSub });
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target?.files?.[0];
    if (!file || !selectedElement) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = String(ev.target?.result || '');
      if (url) onUpdateSelectedElement(buildPhotoUploadPatch(selectedElement, url));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateActivePhoto = (patch) => {
    if (!selectedElement || !activePhoto) return;
    const nextPhotos = photos.map((p) => (p.id === activePhoto.id ? { ...p, ...patch } : p));
    const cur = nextPhotos.find((p) => p.id === activePhoto.id) || activePhoto;
    onUpdateSelectedElement({
      photos: nextPhotos,
      activePhotoId: cur.id,
      photoUrl: cur.url,
      photoShape: cur.shape,
      photoWidth: cur.width,
      photoHeight: cur.height,
      photoX: cur.x,
      photoY: cur.y
    });
  };

  const deleteActivePhoto = () => {
    if (!selectedElement || !activePhoto) return;
    const remaining = photos.filter((p) => p.id !== activePhoto.id);
    const nextCur = remaining[remaining.length - 1] || null;
    onUpdateSelectedElement({
      photos: remaining,
      activePhotoId: nextCur?.id || '',
      photoUrl: nextCur?.url || '',
      photoShape: nextCur?.shape || 'RECT',
      photoWidth: nextCur?.width || 140,
      photoHeight: nextCur?.height || 100,
      photoX: nextCur?.x ?? 10,
      photoY: nextCur?.y ?? 92
    });
  };

  const startPhotoLongPress = () => {
    if (!selectedElement || !activePhoto) return;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    setPhotoMoveHint('ఒత్తి పడుతున్నారు...');
    longPressTimerRef.current = setTimeout(() => {
      setPhotoMoveArmed(true);
      onSelectTool('POINTER');
      onUpdateSelectedElement({ activePhotoId: activePhoto.id });
      setPhotoMoveHint('ఫోటో మీద టచ్ చేసి మూవ్ చేయండి');
    }, 420);
  };

  const cancelPhotoLongPress = () => {
    if (longPressTimerRef.current) { clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; }
    if (!photoMoveArmed) setPhotoMoveHint('');
  };

  const inputStyle = { width: '100%', padding: '4px 5px', borderRadius: '4px', border: '1px solid #57606f', background: '#11161b', color: '#fff', fontSize: '10px', boxSizing: 'border-box' };

  return (
    <div style={{ width: isMobileView ? '164px' : '220px', height: '100%', background: '#1c242b', color: '#f5f6fa', borderRight: '1px solid #3c4852', padding: isMobileView ? '7px' : '10px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11px', boxSizing: 'border-box', overflowY: 'auto' }}>
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoFileChange} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
        <button type="button" onClick={() => { onSelectShape(null); onSelectTool('POINTER'); }} style={{ padding: '5px', borderRadius: '4px', border: '1px solid #70a1ff', background: activeTool === 'POINTER' ? '#1565c0' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold' }}>↖ మూవ్</button>
        <button type="button" onClick={() => { onSelectShape(null); onSelectTool('TEXT'); }} style={{ padding: '5px', borderRadius: '4px', border: '1px solid #7bed9f', background: activeTool === 'TEXT' ? '#2e7d32' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold' }}>T టెక్స్ట్</button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px', opacity: isGridSelected ? 1 : 0.65 }}>
        <label style={{ fontSize: '10px', color: '#7bed9f', fontWeight: 'bold' }}>📰 కంటెంట్ & ఫీల్డ్ స్టైల్</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2px' }}>
          {['H', 'Sub', 'Date', 'Body'].map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveField(tab)} style={{ padding: '3px 2px', fontSize: '9.5px', fontWeight: 'bold', borderRadius: '3px', border: '1px solid #607d8b', background: activeField === tab ? '#00838f' : '#263238', color: '#fff' }}>{tab}</button>
          ))}
        </div>

        <input type="text" value={headline} disabled={!isGridSelected} placeholder="హెడ్ లైన్" onFocus={() => setActiveField('H')} onChange={(e) => { setHeadline(e.target.value); emitGridContentPatch({ headline: e.target.value }); }} style={inputStyle} />
        <input type="text" value={subHeadlines} disabled={!isGridSelected} placeholder="సబ్ హెడ్ లైన్స్" onFocus={() => setActiveField('Sub')} onChange={(e) => { setSubHeadlines(e.target.value); emitGridContentPatch({ subHeadlines: e.target.value }); }} style={inputStyle} />
        {activeField === 'Sub' && (
          <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
            {BULLET_OPTIONS.map((b) => (
              <button key={b} type="button" disabled={!isGridSelected} onClick={() => applyBulletToSub(b)} style={{ padding: '2px 5px', fontSize: '10px', background: '#37474f', color: '#fff', border: '1px solid #78909c', borderRadius: '3px' }}>{b}</button>
            ))}
          </div>
        )}
        <input type="text" value={dateLine} disabled={!isGridSelected} placeholder="డేట్ లైన్" onFocus={() => setActiveField('Date')} onChange={(e) => { setDateLine(e.target.value); emitGridContentPatch({ dateLine: e.target.value }); }} style={inputStyle} />
        <textarea rows={3} value={bodyText} disabled={!isGridSelected} placeholder="బాడీ వార్త" onFocus={() => setActiveField('Body')} onChange={(e) => { setBodyText(e.target.value); emitGridContentPatch({ bodyText: e.target.value }); }} style={{ ...inputStyle, resize: 'vertical' }} />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '3px', alignItems: 'center' }}>
          <button type="button" disabled={!isGridSelected} onClick={() => updateActiveFieldStyle({ bold: !currentFieldStyle.bold })} style={{ padding: '3px', fontSize: '10px', fontWeight: 'bold', background: currentFieldStyle.bold ? '#ef6c00' : '#2f3542', color: '#fff', border: '1px solid #ffa726', borderRadius: '3px' }}>B</button>
          <label title="అక్షర రంగు" style={{ fontSize: '9px', display: 'flex', alignItems: 'center', gap: '2px', background: '#263238', padding: '2px', borderRadius: '3px' }}>A<input type="color" disabled={!isGridSelected} value={currentFieldStyle.color || '#000000'} onChange={(e) => updateActiveFieldStyle({ color: e.target.value })} style={{ width: '100%', height: '16px', border: 'none', padding: 0 }} /></label>
          <label title="బ్యాక్‌గ్రౌండ్ రంగు" style={{ fontSize: '9px', display: 'flex', alignItems: 'center', gap: '2px', background: '#263238', padding: '2px', borderRadius: '3px' }}>BG<input type="color" disabled={!isGridSelected} value={currentFieldStyle.bgColor && currentFieldStyle.bgColor !== 'transparent' ? currentFieldStyle.bgColor : '#ffffff'} onChange={(e) => updateActiveFieldStyle({ bgColor: e.target.value })} style={{ width: '100%', height: '16px', border: 'none', padding: 0 }} /></label>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '3px' }}>
          <select disabled={!isGridSelected} value={currentFieldStyle.fontFamily || 'Gidugu'} onChange={(e) => updateActiveFieldStyle({ fontFamily: e.target.value })} style={inputStyle}>
            {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <button type="button" disabled={!isGridSelected} onClick={() => updateActiveFieldStyle({ bgColor: 'transparent' })} style={{ fontSize: '9px', background: '#37474f', color: '#fff', border: '1px solid #78909c', borderRadius: '3px' }}>Clear BG</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2px' }}>
          {[['left', 'L'], ['center', 'C'], ['justify', 'Full']].map(([al, lbl]) => (
            <button key={al} type="button" disabled={!isGridSelected} onClick={() => updateActiveFieldStyle({ align: al })} style={{ padding: '3px', fontSize: '9.5px', background: currentFieldStyle.align === al ? '#1565c0' : '#2f3542', color: '#fff', border: '1px solid #64b5f6', borderRadius: '3px' }}>{lbl}</button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
        <label style={{ fontSize: '10px', color: '#80cbc4', fontWeight: 'bold' }}>🖼️ ఫోటోలు ({photos.length})</label>
        <button type="button" disabled={!isGridSelected} onClick={() => fileInputRef.current?.click()} style={{ padding: '5px', borderRadius: '4px', border: '1px solid #4fc3f7', background: isGridSelected ? '#0277bd' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold' }}>+ ఫోటో అప్‌లోడ్</button>
        {photos.length > 0 && (
          <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
            {photos.map((p, i) => (
              <button key={p.id} type="button" onClick={() => onUpdateSelectedElement({ activePhotoId: p.id })} style={{ padding: '2px 6px', fontSize: '9.5px', borderRadius: '3px', background: activePhoto?.id === p.id ? '#00897b' : '#263238', color: '#fff', border: '1px solid #80cbc4' }}>#{i + 1}</button>
            ))}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ shape: 'ROUND' })} style={{ padding: '4px', fontSize: '9.5px' }}>⭕ రౌండ్</button>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ shape: 'RECT' })} style={{ padding: '4px', fontSize: '9.5px' }}>▭ రెక్ట్</button>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ width: Math.max(48, activePhoto.width - 14), height: Math.max(48, activePhoto.height - 10) })} style={{ padding: '4px', fontSize: '9.5px' }}>ఫోటో -</button>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ width: activePhoto.width + 14, height: activePhoto.height + 10 })} style={{ padding: '4px', fontSize: '9.5px' }}>ఫోటో +</button>
        </div>
        <button type="button" disabled={!activePhoto} onMouseDown={startPhotoLongPress} onMouseUp={cancelPhotoLongPress} onMouseLeave={cancelPhotoLongPress} onTouchStart={startPhotoLongPress} onTouchEnd={cancelPhotoLongPress} onTouchCancel={cancelPhotoLongPress} style={{ padding: '5px', borderRadius: '4px', border: '1px solid #ffb74d', background: photoMoveArmed ? '#ef6c00' : '#2f3542', color: '#fff', fontSize: '9.5px', fontWeight: 'bold' }}>
          {photoMoveArmed ? '✅ ఫోటో మూవ్ యాక్టివ్' : '✋ ఒత్తి పట్టి ఫోటో మూవ్'}
        </button>
        {photoMoveHint && <div style={{ fontSize: '9px', color: '#ffcc80' }}>{photoMoveHint}</div>}
        {activePhoto && <button type="button" onClick={deleteActivePhoto} style={{ padding: '3px', fontSize: '9.5px', background: '#b71c1c', color: '#fff', border: 'none', borderRadius: '3px' }}>ఫోటో తొలగించు</button>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
        <label style={{ fontSize: '10px', color: '#eccc68', fontWeight: 'bold' }}>📐 వార్త మోడల్ మార్చు</label>
        {NEWS_MODEL_OPTIONS.map(([type, label]) => (
          <button key={type} type="button" onClick={() => {
            if (isGridSelected && type !== 'DIVIDER') { onUpdateSelectedElement({ type }); onSelectShape(null); }
            else onSelectShape(selectedShape === type ? null : type);
          }} style={{ padding: '5px 6px', borderRadius: '4px', border: '1px solid #90caf9', background: (isGridSelected && selectedElement.type === type) || selectedShape === type ? '#1565c0' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold', textAlign: 'left' }}>
            {label}
          </button>
        ))}
      </div>

      {selectedElement && (
        <button type="button" onClick={() => { setPhotoMoveArmed(false); setPhotoMoveHint(''); onClearSelection(); }} style={{ padding: '4px', fontSize: '10px', background: '#485460', color: '#fff', border: 'none', borderRadius: '4px' }}>సెలక్షన్ తీసివేయి</button>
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
