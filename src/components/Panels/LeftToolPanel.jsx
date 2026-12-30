import React, { useState, useRef, useEffect } from 'react';
import { isNewsGridType } from '../../utils/appLayoutHelpers';
import {
  NEWS_MODEL_OPTIONS,
  BULLET_OPTIONS,
  buildGridContentPatch,
  buildPhotoUploadPatch,
  normalizeGridPhotos
} from '../../utils/leftToolPanelHelper';

const HAIRLINE_WHITE_SHADOW =
  '0 0 1px #ffffff, 0 0 1.5px #ffffff, -0.6px -0.6px 0 #ffffff, 0.6px -0.6px 0 #ffffff, -0.6px 0.6px 0 #ffffff, 0.6px 0.6px 0 #ffffff';

const PHOTO_GRID_MODELS = [
  { id: 'RECT_TOP_RIGHT', label: 'దీర్ఘ చతురస్రం (కుడి)' },
  { id: 'RECT_TOP_LEFT', label: 'దీర్ఘ చతురస్రం (ఎడమ)' },
  { id: 'RECT_TOP_CENTER', label: 'టాప్ సెంటర్ బాక్స్' },
  { id: 'ROUND_FLOAT', label: 'రౌండ్ ఫోటో గ్రిడ్' },
  { id: 'OVAL_FLOAT', label: 'ఓవల్ ఫోటో గ్రిడ్' },
  { id: 'CARD_FRAME', label: 'బార్డర్ కార్డ్ గ్రిడ్' }
];

const getPhotoModelMeta = (modelId) => {
  if (modelId === 'ROUND_FLOAT') return { shape: 'ROUND', align: 'right' };
  if (modelId === 'OVAL_FLOAT') return { shape: 'OVAL', align: 'right' };
  if (modelId === 'RECT_TOP_LEFT') return { shape: 'RECT', align: 'left' };
  if (modelId === 'RECT_TOP_CENTER') return { shape: 'RECT', align: 'center' };
  return { shape: 'RECT', align: 'right' };
};

function PhotoGridModelSection({
  selectedElement,
  activePhotoModel,
  armPhotoGridMode,
  onSelectOrSwapModel
}) {
  const isNewsGrid = Boolean(
    selectedElement && (selectedElement.isNewsGrid || isNewsGridType(selectedElement.type))
  );

  return (
    <div style={{ marginTop: '4px', padding: '7px', background: '#1f2933', borderRadius: '6px', border: '1px solid #3e4c59' }}>
      <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#ffcc80', marginBottom: '5px' }}>
        ఫోటో గ్రిడ్ మోడల్స్ (వార్తకు ముందు/మధ్యలో)
      </div>

      <button
        type="button"
        onClick={armPhotoGridMode}
        style={{
          width: '100%',
          padding: '5px 6px',
          marginBottom: '5px',
          borderRadius: '4px',
          border: 'none',
          cursor: 'pointer',
          fontWeight: 700,
          fontSize: '10px',
          background: '#0288d1',
          color: '#fff'
        }}
      >
        + వార్త గ్రిడ్‌పై టచ్ చేసి ఫోటో గ్రిడ్ పెట్టు
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
        {PHOTO_GRID_MODELS.map((m) => {
          const active = activePhotoModel === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectOrSwapModel(m.id)}
              style={{
                padding: '4px',
                fontSize: '9.5px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: active ? 700 : 500,
                background: active ? '#ef6c00' : '#323f4b',
                color: '#fff',
                border: active ? '1px solid #ffe082' : '1px solid #52606d'
              }}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: '5px', fontSize: '9.5px', color: '#cbd2d9', lineHeight: 1.35 }}>
        {isNewsGrid
          ? 'చిట్కా: మోడల్ ఎంచుకుని వార్త గ్రిడ్‌పై టచ్ చేయండి. ఉన్న ఫోటోపై క్లిక్ చేస్తే మోడల్ మారుతుంది.'
          : 'ముందుగా పేజీలోని వార్త గ్రిడ్‌ను సెలెక్ట్ చేయండి.'}
      </div>
    </div>
  );
}

export function LeftToolPanel({
  isMobileView = false,
  activeTool = 'POINTER',
  selectedShape = null,
  selectedElement = null,
  activeField = 'H',
  onSelectField = () => {},
  totalPages = 1,
  savedLayoutsCount = 0,
  onAddPage = () => {},
  onOpenSavedMasters = () => {},
  onOpenPdfModal = () => {},
  onSelectTool = () => {},
  onSelectShape = () => {},
  onClearSelection = () => {},
  onUpdateSelectedElement = () => {},
  headlineFitState = null,
  onHeadlineFitAction = () => {}
}) {
  const fileInputRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const isGridSelected = Boolean(selectedElement && isNewsGridType(selectedElement.type));

  const [headline, setHeadline] = useState('');
  const [subHeadlines, setSubHeadlines] = useState('');
  const [dateLine, setDateLine] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [photoMoveArmed, setPhotoMoveArmed] = useState(false);
  const [photoMoveHint, setPhotoMoveHint] = useState('');
  const [activePhotoModel, setActivePhotoModel] = useState('RECT_TOP_RIGHT');
  const [photoGridArmed, setPhotoGridArmed] = useState(false);

  useEffect(() => {
    if (!selectedElement) {
      setHeadline('');
      setSubHeadlines('');
      setDateLine('');
      setBodyText('');
      setPhotoMoveArmed(false);
      setPhotoMoveHint('');
      setPhotoGridArmed(false);
      return;
    }
    setHeadline(selectedElement.headline || '');
    setSubHeadlines(selectedElement.subHeadlines || '');
    setDateLine(selectedElement.dateLine || '');
    setBodyText(selectedElement.text || '');
  }, [selectedElement?.id]);

  useEffect(() => () => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
  }, []);
  const rawPhotos = selectedElement ? normalizeGridPhotos(selectedElement) : [];
  const photos = Array.isArray(rawPhotos) ? rawPhotos : [];
  const activePhoto =
    photos.find((p) => p.id === selectedElement?.activePhotoId) ||
    photos[photos.length - 1] ||
    null;

  const isAutoFit = headlineFitState
    ? headlineFitState.autoFitHeadline !== false
    : selectedElement?.autoFitHeadline !== false;
  const isTwoLines = headlineFitState
    ? headlineFitState.headlineLines === 2
    : selectedElement?.headlineLines === 2;
  const currentHeadlinePt =
    headlineFitState?.headlinePt || selectedElement?.headlineStyle?.fontSize || '';

  const dispatchPhotoGridAction = (action, modelId = activePhotoModel) => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('SATHVIKA_PHOTO_GRID_ACTION', {
      detail: {
        action,
        model: modelId,
        targetGridId: selectedElement?.id || null,
        targetPhotoId: activePhoto?.id || null
      }
    }));
  };

  const armPhotoGridMode = () => {
    setPhotoMoveArmed(false);
    setPhotoGridArmed(true);
    setPhotoMoveHint('వార్త గ్రిడ్‌పై టచ్ చేయండి — ఎంచుకున్న మోడల్ ఫోటో గ్రిడ్ పడుతుంది');
    dispatchPhotoGridAction('ARM_PLACE', activePhotoModel);
  };

  const handleSelectOrSwapPhotoModel = (modelId) => {
    setActivePhotoModel(modelId);
    const meta = getPhotoModelMeta(modelId);
    if (activePhoto && selectedElement) {
      const nextPhotos = photos.map((p) =>
        p.id === activePhoto.id
          ? { ...p, model: modelId, shape: meta.shape, align: meta.align }
          : p
      );
      onUpdateSelectedElement({
        photos: nextPhotos,
        activePhotoModel: modelId,
        photoShape: meta.shape,
        photoAlign: meta.align
      });
      dispatchPhotoGridAction('SWAP_MODEL', modelId);
      setPhotoMoveHint('ఎంచుకున్న ఫోటో మోడల్ మారింది');
    } else {
      setPhotoGridArmed(true);
      dispatchPhotoGridAction('SELECT_MODEL', modelId);
      setPhotoMoveHint('ఇప్పుడు వార్త గ్రిడ్‌పై టచ్ చేసి ఫోటో గ్రిడ్ పెట్టండి');
    }
  };

  const emitGridContentPatch = (patch) => {
    if (!isGridSelected || !selectedElement) return;
    const nextPatch = buildGridContentPatch(selectedElement, patch, {
      headline,
      subHeadlines,
      dateLine,
      bodyText
    });
    const mergedDateAndBody = [nextPatch.dateLine, nextPatch.text].filter(Boolean).join(' — ');
    onUpdateSelectedElement({
      ...nextPatch,
      dateLineInline: true,
      bodyWithDate: mergedDateAndBody,
      color: '#000000'
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('SATHVIKA_QUICK_NEWS_PLACE', {
        detail: {
          targetGridId: selectedElement.id,
          headline: nextPatch.headline,
          subHeadlines: nextPatch.subHeadlines,
          dateLine: nextPatch.dateLine,
          bodyText: nextPatch.text,
          gridType: nextPatch.type || selectedElement.type,
          fontColor: '#000000'
        }
      }));
    }
  };

  const applyBulletToSub = (bullet) => {
    const lines = String(subHeadlines || '').split('\n').filter((l) => l.trim().length > 0);
    const baseLines = lines.length ? lines : ['సబ్ హెడ్ లైన్'];
    const nextSub = baseLines
      .map((line) => `${bullet} ${line.replace(/^[•▸▪❖—★]\s*/, '').trim()}`)
      .join('\n');
    setSubHeadlines(nextSub);
    emitGridContentPatch({ subHeadlines: nextSub });
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target?.files?.[0];
    if (e.target) e.target.value = '';
    if (!file || !selectedElement) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = String(ev.target?.result || '');
      if (!url) return;
      const basePatch = buildPhotoUploadPatch(selectedElement, url);
      const colW = Math.max(120, selectedElement.width || 220);
      const photoW = Math.min(colW - 8, basePatch.photoWidth || 160);
      const photoH = Math.max(76, Math.min(135, basePatch.photoHeight || 105));
      onUpdateSelectedElement({
        ...basePatch,
        type: 'L_SHAPE_OPPOSITE',
        textFlowMode: 'L_OPPOSITE_WRAP',
        photoX: 4,
        photoY: 4,
        photoWidth: photoW,
        photoHeight: photoH,
        textWrapTopOffset: photoH + 8,
        color: '#000000'
      });
    };
    reader.onerror = () => setPhotoMoveHint('ఫోటో లోడ్ కాలేదు');
    reader.readAsDataURL(file);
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
      photoY: cur.y,
      textWrapTopOffset: (cur.height || 100) + 8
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
      photoX: nextCur?.x ?? 4,
      photoY: nextCur?.y ?? 4,
      textWrapTopOffset: 0
    });
  };

  const startPhotoLongPress = () => {
    if (!selectedElement) return;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    setPhotoMoveHint('ఒత్తి పడుతున్నారు...');
    longPressTimerRef.current = setTimeout(() => {
      setPhotoMoveArmed(true);
      onSelectTool?.('PHOTO_MOVE');
      if (activePhoto) onUpdateSelectedElement({ activePhotoId: activePhoto.id, photoMoveMode: true });
      setPhotoMoveHint('ఫోటో మూవ్ సెలెక్ట్ అయింది — పేజీలో ఫోటో లాగండి');
    }, 320);
  };

  const cancelPhotoLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (!photoMoveArmed) setPhotoMoveHint('');
  };

  const triggerFitAction = (action) => {
    if (!isGridSelected || !selectedElement) return;
    if (typeof onHeadlineFitAction === 'function' && (headlineFitState?.id || selectedElement.id)) {
      onHeadlineFitAction(action);
      return;
    }
    const hlStyle = selectedElement.headlineStyle || {};
    const curPt = Number(hlStyle.fontSize) || 24;
    if (action === 'AUTO') onUpdateSelectedElement({ autoFitHeadline: true });
    else if (action === 'PLUS') {
      onUpdateSelectedElement({ autoFitHeadline: false, headlineStyle: { ...hlStyle, fontSize: curPt + 2 } });
    } else if (action === 'MINUS') {
      onUpdateSelectedElement({
        autoFitHeadline: false,
        headlineStyle: { ...hlStyle, fontSize: Math.max(10, curPt - 2) }
      });
    } else if (action === 'TOGGLE_LINES') {
      onUpdateSelectedElement({ headlineLines: selectedElement.headlineLines === 2 ? 1 : 2 });
    }
  };
  
  const inputStyle = {
    width: '100%',
    padding: '4px 5px',
    borderRadius: '4px',
    border: '1px solid #57606f',
    background: '#11161b',
    color: '#fff',
    fontSize: '10px',
    boxSizing: 'border-box'
  };

  const btnStyle = (enabled, extra = {}) => ({
    cursor: enabled ? 'pointer' : 'not-allowed',
    opacity: enabled ? 1 : 0.55,
    ...extra
  });

  return (
    <div style={{
      width: isMobileView ? '164px' : '220px',
      height: '100%',
      background: '#1c242b',
      color: '#f5f6fa',
      borderRight: '1px solid #3c4852',
      padding: isMobileView ? '7px' : '10px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      fontSize: '11px',
      boxSizing: 'border-box',
      overflowY: 'auto'
    }}>
      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoFileChange} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
        <button
          type="button"
          onClick={() => { setPhotoMoveArmed(false); setPhotoGridArmed(false); onSelectShape(null); onSelectTool('POINTER'); }}
          style={{ padding: '5px', borderRadius: '4px', border: '1px solid #70a1ff', background: activeTool === 'POINTER' ? '#1565c0' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          ↖ మూవ్
        </button>
        <button
          type="button"
          onClick={() => { setPhotoMoveArmed(false); setPhotoGridArmed(false); onSelectShape(null); onSelectTool('TEXT'); }}
          style={{ padding: '5px', borderRadius: '4px', border: '1px solid #7bed9f', background: activeTool === 'TEXT' ? '#2e7d32' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          T టెక్స్ట్
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px', opacity: isGridSelected ? 1 : 0.65 }}>
        <label style={{ fontSize: '10px', color: '#7bed9f', fontWeight: 'bold' }}>📰 కంటెంట్ (డేట్ + బాడీ కలిపి)</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2px' }}>
          {['H', 'Sub', 'Date', 'Body'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onSelectField(tab)}
              style={{ padding: '3px 2px', fontSize: '9.5px', fontWeight: 'bold', borderRadius: '3px', border: '1px solid #607d8b', background: activeField === tab ? '#00838f' : '#263238', color: '#fff', cursor: 'pointer' }}
            >
              {tab}
            </button>
          ))}
        </div>
        <input type="text" value={headline} disabled={!isGridSelected} placeholder="హెడ్ లైన్" onFocus={() => onSelectField('H')} onChange={(e) => { setHeadline(e.target.value); emitGridContentPatch({ headline: e.target.value }); }} style={inputStyle} />
        <input type="text" value={subHeadlines} disabled={!isGridSelected} placeholder="సబ్ హెడ్ లైన్స్" onFocus={() => onSelectField('Sub')} onChange={(e) => { setSubHeadlines(e.target.value); emitGridContentPatch({ subHeadlines: e.target.value }); }} style={inputStyle} />
        {activeField === 'Sub' && (
          <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
            {BULLET_OPTIONS.map((b) => (
              <button key={b} type="button" disabled={!isGridSelected} onClick={() => applyBulletToSub(b)} style={btnStyle(isGridSelected, { padding: '2px 5px', fontSize: '10px', background: '#37474f', color: '#fff', border: '1px solid #78909c', borderRadius: '3px' })}>{b}</button>
            ))}
          </div>
        )}
        <input type="text" value={dateLine} disabled={!isGridSelected} placeholder="డేట్ లైన్ (బాడీతో కలిసి)" onFocus={() => onSelectField('Date')} onChange={(e) => { setDateLine(e.target.value); emitGridContentPatch({ dateLine: e.target.value }); }} style={inputStyle} />
        <textarea rows={3} value={bodyText} disabled={!isGridSelected} placeholder="బాడీ వార్త" onFocus={() => onSelectField('Body')} onChange={(e) => { setBodyText(e.target.value); emitGridContentPatch({ bodyText: e.target.value }); }} style={{ ...inputStyle, resize: 'vertical' }} />

        <div style={{ padding: '5px', background: '#263238', borderRadius: '4px', border: '1px solid #455a64', display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
          <div style={{ fontSize: '9.5px', color: '#ffcc80', fontWeight: 'bold' }}>
            హెడ్‌లైన్ ఫిట్ {currentHeadlinePt ? `(${currentHeadlinePt}pt)` : ''}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px' }}>
            <button type="button" disabled={!isGridSelected} onClick={() => triggerFitAction('AUTO')} style={btnStyle(isGridSelected, { padding: '3px 4px', fontSize: '9.5px', border: 'none', borderRadius: '3px', background: isAutoFit ? '#1976d2' : '#37474f', color: '#fff', fontWeight: 'bold' })}>ఆటో-ఫిట్</button>
            <button type="button" disabled={!isGridSelected} onClick={() => triggerFitAction('PLUS')} style={btnStyle(isGridSelected, { padding: '3px 4px', fontSize: '9.5px', border: 'none', borderRadius: '3px', background: !isAutoFit ? '#e65100' : '#37474f', color: '#fff', fontWeight: 'bold' })}>మాన్యువల్ +pt</button>
            <button type="button" disabled={!isGridSelected} onClick={() => triggerFitAction('MINUS')} style={btnStyle(isGridSelected, { padding: '3px 4px', fontSize: '9.5px', border: 'none', borderRadius: '3px', background: '#37474f', color: '#fff' })}>-pt</button>
            <button type="button" disabled={!isGridSelected} onClick={() => triggerFitAction('TOGGLE_LINES')} style={btnStyle(isGridSelected, { padding: '3px 4px', fontSize: '9.5px', border: 'none', borderRadius: '3px', background: '#455a64', color: '#fff', fontWeight: 'bold' })}>{isTwoLines ? '1 లైన్' : '2 లైన్లు'}</button>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
        <label style={{ fontSize: '10px', color: '#80cbc4', fontWeight: 'bold' }}>🖼️ ఫోటోలు ({photos.length})</label>
        <button type="button" disabled={!isGridSelected} onClick={() => fileInputRef.current?.click()} style={btnStyle(isGridSelected, { padding: '5px', borderRadius: '4px', border: '1px solid #4fc3f7', background: isGridSelected ? '#0277bd' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold' })}>+ ఫోటో అప్‌లోడ్</button>
        {photos.length > 0 && (
          <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
            {photos.map((p, i) => (
              <button key={p.id} type="button" onClick={() => onUpdateSelectedElement({ activePhotoId: p.id })} style={{ padding: '2px 6px', fontSize: '9.5px', borderRadius: '3px', background: activePhoto?.id === p.id ? '#00897b' : '#263238', color: '#fff', border: '1px solid #80cbc4', cursor: 'pointer' }}>#{i + 1}</button>
            ))}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ shape: 'ROUND' })} style={btnStyle(Boolean(activePhoto), { padding: '4px', fontSize: '9.5px' })}>⭕ రౌండ్</button>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ shape: 'RECT' })} style={btnStyle(Boolean(activePhoto), { padding: '4px', fontSize: '9.5px' })}>▭ రెక్ట్</button>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ width: Math.max(48, activePhoto.width - 14), height: Math.max(48, activePhoto.height - 10) })} style={btnStyle(Boolean(activePhoto), { padding: '4px', fontSize: '9.5px' })}>ఫోటో -</button>
          <button type="button" disabled={!activePhoto} onClick={() => updateActivePhoto({ width: activePhoto.width + 14, height: activePhoto.height + 10 })} style={btnStyle(Boolean(activePhoto), { padding: '4px', fontSize: '9.5px' })}>ఫోటో +</button>
        </div>

        <PhotoGridModelSection
          selectedElement={selectedElement}
          activePhotoModel={activePhotoModel}
          armPhotoGridMode={armPhotoGridMode}
          onSelectOrSwapModel={handleSelectOrSwapPhotoModel}
        />

        <button
          type="button"
          disabled={!selectedElement}
          onClick={() => { setPhotoGridArmed(false); setPhotoMoveArmed(true); onSelectTool?.('PHOTO_MOVE'); setPhotoMoveHint('ఫోటో మూవ్ సెలెక్ట్ అయింది'); }}
          onMouseDown={startPhotoLongPress}
          onMouseUp={cancelPhotoLongPress}
          onMouseLeave={cancelPhotoLongPress}
          onTouchStart={startPhotoLongPress}
          onTouchEnd={cancelPhotoLongPress}
          onTouchCancel={cancelPhotoLongPress}
          style={btnStyle(Boolean(selectedElement), { padding: '5px', borderRadius: '4px', border: '1px solid #ffb74d', background: photoMoveArmed || activeTool === 'PHOTO_MOVE' ? '#ef6c00' : '#2f3542', color: '#fff', fontSize: '9.5px', fontWeight: 'bold' })}
        >
          {photoMoveArmed || activeTool === 'PHOTO_MOVE' ? '✅ ఫోటో మూవ్ సెలెక్ట్ అయింది' : '✋ ఒత్తి పట్టి ఫోటో మూవ్'}
        </button>
        {photoMoveHint && <div style={{ fontSize: '9px', color: photoGridArmed ? '#81d4fa' : '#ffcc80' }}>{photoMoveHint}</div>}
        {activePhoto && <button type="button" onClick={deleteActivePhoto} style={{ padding: '3px', fontSize: '9.5px', background: '#b71c1c', color: '#fff', border: 'none', borderRadius: '3px', cursor: 'pointer' }}>ఫోటో తొలగించు</button>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
        <label style={{ fontSize: '10px', color: '#eccc68', fontWeight: 'bold' }}>📐 వార్త మోడల్ మార్చు</label>
        {NEWS_MODEL_OPTIONS.map(([type, label]) => (
          <button
            key={type}
            type="button"
            onClick={() => {
              if (isGridSelected && type !== 'DIVIDER') { onUpdateSelectedElement({ type }); onSelectShape(null); }
              else onSelectShape(selectedShape === type ? null : type);
            }}
            style={{ padding: '5px 6px', borderRadius: '4px', border: '1px solid #90caf9', background: (isGridSelected && selectedElement.type === type) || selectedShape === type ? '#1565c0' : '#2f3542', color: '#fff', fontSize: '10px', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}
          >
            {label}
          </button>
        ))}
      </div>

      {selectedElement && (
        <button type="button" onClick={() => { setPhotoMoveArmed(false); setPhotoGridArmed(false); setPhotoMoveHint(''); onClearSelection(); }} style={{ padding: '4px', fontSize: '10px', background: '#485460', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          సెలక్షన్ తీసివేయి
        </button>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: 'auto', borderTop: '1px solid #34404a', paddingTop: '6px' }}>
        <button type="button" onClick={onAddPage} style={{ padding: '6px', background: '#2e7d32', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}>+ పేజీ ({totalPages})</button>
        <button type="button" onClick={onOpenSavedMasters} style={{ padding: '6px', background: '#37474f', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}>సేవ్డ్ మాస్టర్స్ ({savedLayoutsCount})</button>
        <button type="button" onClick={onOpenPdfModal} style={{ padding: '6px', background: '#e65100', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10.5px', fontWeight: 'bold', cursor: 'pointer' }}>PDF ఎగుమతి</button>
      </div>
    </div>
  );
}

export { HAIRLINE_WHITE_SHADOW };
export default LeftToolPanel;
