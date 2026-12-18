import React, { useState } from 'react';
import { BULLET_TYPES } from '../../constants/themeConstants';

function classifyNewsVolume(bodyText = '', subHeadlineText = '', photoCount = 0) {
  const combined = `${String(subHeadlineText || '')} ${String(bodyText || '')}`.trim();
  const words = combined ? combined.split(/\s+/).filter(Boolean).length : 0;
  if (words >= 280 || photoCount >= 3) {
    return { tier: 'BIG', label: 'పెద్ద వార్త', preferredGrid: 'DOUBLE_COL', wordCount: words };
  }
  if (words >= 120 || photoCount === 2) {
    return { tier: 'MEDIUM', label: 'మధ్యస్థ వార్త', preferredGrid: 'L_SHAPE', wordCount: words };
  }
  return { tier: 'SMALL', label: 'చిన్న వార్త', preferredGrid: 'SINGLE_COL', wordCount: words };
}

export function LeftToolPanel({
  isMobileView = false,
  activeTool = null,
  selectedShape = null,
  selectedElement = null,
  totalPages = 1,
  savedLayoutsCount = 0,
  onAddPage,
  onOpenSavedMasters,
  onOpenPdfModal,
  onSelectTool,
  onSelectShape,
  onClearSelection,
  onUpdateSelectedElement,
  onAutoPageSetup,
  onMirrorGridSetupFromPageTwo
}) {
  const bulletOptions =
    Array.isArray(BULLET_TYPES) && BULLET_TYPES.length > 0
      ? BULLET_TYPES
      : ['•', '■', '◆', '▲', '►', '★'];

  const [selectedBullet, setSelectedBullet] = useState(bulletOptions[0]);
  const [showQuickComposer, setShowQuickComposer] = useState(true);
  const [quickHeadline, setQuickHeadline] = useState('');
  const [quickSubHeadline, setQuickSubHeadline] = useState('');
  const [quickDateLine, setQuickDateLine] = useState(() => new Date().toLocaleDateString('te-IN'));
  const [showDateInPreview, setShowDateInPreview] = useState(true);
  const [quickBodyText, setQuickBodyText] = useState('');
  const [quickPhotoLimit, setQuickPhotoLimit] = useState(1);
  const [quickPhotoShape, setQuickPhotoShape] = useState('SQUARE');
  const [quickPhotos, setQuickPhotos] = useState([]);
  const [quickModel, setQuickModel] = useState('AUTO');
  const [quickFontFamily, setQuickFontFamily] = useState('Gidugu');
  const [quickBoldStyle, setQuickBoldStyle] = useState('EXTRA_BOLD');
  const [quickFontColor, setQuickFontColor] = useState('#000000');
  const [quickFontBgColor, setQuickFontBgColor] = useState('transparent');
  const [quickNewsBgColor, setQuickNewsBgColor] = useState('transparent');
  const [quickStatusMsg, setQuickStatusMsg] = useState('');

  const newsClassification = classifyNewsVolume(
    quickBodyText,
    quickSubHeadline,
    quickPhotos.length
  );
  const handleBulletChange = (e) => {
    const bullet = e.target.value;
    setSelectedBullet(bullet);
    window.dispatchEvent(new CustomEvent('SATHVIKA_INSERT_BULLET', { detail: { bullet } }));
  };

  const activatePointer = () => {
    if (onSelectShape) onSelectShape(null);
    if (onSelectTool) onSelectTool('POINTER');
  };

  const activateText = () => {
    if (onSelectShape) onSelectShape(null);
    if (onSelectTool) onSelectTool('TEXT');
  };

  const activateShape = (shapeName) => {
    if (onSelectShape) onSelectShape(shapeName);
    if (onSelectTool) onSelectTool('SHAPE');
  };

  const applyGridModelToSelected = (modelType) => {
    if (selectedElement && onUpdateSelectedElement) {
      onUpdateSelectedElement({ type: modelType, width: modelType === 'SINGLE_COL' ? 240 : 420 });
      activatePointer();
      return;
    }
    activateShape(modelType);
  };

  const applyRoundPhotoToSelected = () => {
    if (selectedElement && onUpdateSelectedElement) {
      const size = Math.max(90, Math.min(selectedElement.width || 110, selectedElement.height || 110, 140));
      onUpdateSelectedElement({
        type: 'CIRCLE_PHOTO', width: size, height: size,
        photoZoom: selectedElement.photoZoom || 1, photoOffsetY: selectedElement.photoOffsetY || 0
      });
      activatePointer();
      return;
    }
    activateShape('CIRCLE_PHOTO');
  };

  const handleQuickPhotosSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const allowed = files.slice(0, Math.max(1, Number(quickPhotoLimit) || 1));
    Promise.all(
      allowed.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => resolve({ id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name: file.name, url: ev.target?.result || '' });
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    ).then((loaded) => {
      const valid = loaded.filter((item) => item && item.url);
      setQuickPhotos(valid);
      setQuickStatusMsg(`${valid.length} ఫొటోలు సిద్ధంగా ఉన్నాయి.`);
    });
    e.target.value = '';
  };

  const buildQuickPayload = () => ({
    headline: quickHeadline.trim() || 'ముఖ్య వార్త',
    subHeadline: quickSubHeadline.trim(),
    dateLine: showDateInPreview ? quickDateLine.trim() || new Date().toLocaleDateString('te-IN') : '',
    bodyText: quickBodyText.trim(),
    photos: quickPhotos.slice(0, Math.max(1, Number(quickPhotoLimit) || 1)),
    photoShape: quickPhotoShape,
    gridType: quickModel === 'AUTO' ? newsClassification.preferredGrid : quickModel,
    volumeTier: newsClassification.tier,
    fontFamily: quickFontFamily,
    boldStyle: quickBoldStyle,
    fontColor: quickFontColor,
    fontBgColor: quickFontBgColor,
    newsBgColor: quickNewsBgColor
  });

  const handleQuickNewsOk = () => {
    if (!quickHeadline.trim() && !quickSubHeadline.trim() && !quickBodyText.trim() && !quickPhotos.length) {
      setQuickStatusMsg('ముందుగా హెడ్‌లైన్ లేదా వార్త టెక్స్ట్ పేస్ట్ చేయండి.');
      return;
    }
    const payload = buildQuickPayload();
    window.dispatchEvent(new CustomEvent('SATHVIKA_QUICK_NEWS_PLACE', { detail: payload }));
    setQuickStatusMsg(`✔ ${newsClassification.label} (${payload.gridType}) పంపబడింది!`);
  };

  const handleOpenClippingMode = () => {
    if (!isMobileView) return;
    window.dispatchEvent(new CustomEvent('SATHVIKA_OPEN_CLIPPING_MODE', { detail: buildQuickPayload() }));
  };

  const handleClearQuickComposer = () => {
    setQuickHeadline(''); setQuickSubHeadline(''); setQuickBodyText('');
    setQuickPhotos([]); setQuickPhotoShape('SQUARE'); setQuickModel('AUTO');
    setQuickFontBgColor('transparent'); setQuickNewsBgColor('transparent');
    setQuickStatusMsg('క్విక్ ఫామ్ క్లియర్ అయింది.');
  };
                     return (
    <div
      onMouseDown={(e) => {
        const tag = e.target.tagName;
        if (!['SELECT', 'OPTION', 'INPUT', 'TEXTAREA', 'LABEL'].includes(tag)) e.preventDefault();
      }}
      style={{
        width: '232px', background: '#2c2c2c', color: '#fff', padding: '10px',
        paddingBottom: '120px', borderRight: '1px solid #444', overflowY: 'auto',
        display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px',
        boxSizing: 'border-box', flexShrink: 0
      }}
    >
      <div style={{ background: '#1f2933', border: '1px solid #486581', borderRadius: '6px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #3e4c59', paddingBottom: '4px' }}>
          <span style={{ fontWeight: 'bold', color: '#80cbc4' }}>⚡ క్విక్ న్యూస్ కంపోజర్</span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {isMobileView && (
              <button type="button" onClick={handleOpenClippingMode} style={{ background: '#0d47a1', color: '#fff', border: '1px solid #90caf9', borderRadius: '3px', padding: '2px 5px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>✂ క్లిప్</button>
            )}
            <button type="button" onClick={() => setShowQuickComposer((p) => !p)} style={{ background: '#323f4b', color: '#fff', border: '1px solid #52606d', borderRadius: '3px', padding: '2px 6px', fontSize: '10px', cursor: 'pointer' }}>
              {showQuickComposer ? 'దాచు' : 'తెరువు'}
            </button>
          </div>
        </div>

        {showQuickComposer && (
          <>
            <input type="text" placeholder="హెడ్‌లైన్ పేస్ట్ చేయండి..." value={quickHeadline} onChange={(e) => setQuickHeadline(e.target.value)} style={{ width: '100%', padding: '5px 6px', borderRadius: '4px', border: '1px solid #52606d', background: '#111827', color: '#fff', fontSize: '11px', boxSizing: 'border-box' }} />
            <textarea rows={2} placeholder="సబ్-హెడ్‌లైన్స్..." value={quickSubHeadline} onChange={(e) => setQuickSubHeadline(e.target.value)} style={{ width: '100%', padding: '5px 6px', borderRadius: '4px', border: '1px solid #52606d', background: '#111827', color: '#fff', fontSize: '11px', resize: 'vertical', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: '4px' }}>
              <input type="text" placeholder="డేట్‌లైన్..." value={quickDateLine} onChange={(e) => setQuickDateLine(e.target.value)} style={{ flex: 1, padding: '5px 6px', borderRadius: '4px', border: '1px solid #52606d', background: '#111827', color: '#fff', fontSize: '11px', boxSizing: 'border-box' }} />
              <button type="button" onClick={() => setShowDateInPreview((p) => !p)} style={{ padding: '5px 6px', borderRadius: '4px', border: '1px solid #616e7c', background: showDateInPreview ? '#1b5e20' : '#323f4b', color: '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
                {showDateInPreview ? 'తేదీ ON' : 'తేదీ OFF'}
              </button>
            </div>
            <textarea rows={3} placeholder="వార్త పూర్తి పాఠం పేస్ట్ చేయండి..." value={quickBodyText} onChange={(e) => setQuickBodyText(e.target.value)} style={{ width: '100%', padding: '5px 6px', borderRadius: '4px', border: '1px solid #52606d', background: '#111827', color: '#fff', fontSize: '11px', resize: 'vertical', boxSizing: 'border-box' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: '#cbd2d9' }}>ఫొటోలు:</span>
              {[1, 2, 3].map((cnt) => (
                <button key={cnt} type="button" onClick={() => { setQuickPhotoLimit(cnt); setQuickPhotos((p) => p.slice(0, cnt)); }} style={{ flex: 1, padding: '3px 0', borderRadius: '3px', border: '1px solid #616e7c', background: quickPhotoLimit === cnt ? '#0284c7' : '#323f4b', color: '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>{cnt}</button>
              ))}
              <label style={{ background: '#2e7d32', color: '#fff', borderRadius: '3px', padding: '3px 6px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>
                గ్యాలరీ
                <input type="file" accept="image/*" multiple onChange={handleQuickPhotosSelect} style={{ display: 'none' }} />
              </label>
            </div>

            <div style={{ display: 'flex', gap: '4px' }}>
              <button type="button" onClick={() => setQuickPhotoShape('SQUARE')} style={{ flex: 1, padding: '3px', borderRadius: '3px', border: '1px solid #616e7c', background: quickPhotoShape === 'SQUARE' ? '#0284c7' : '#323f4b', color: '#fff', fontSize: '10px', cursor: 'pointer' }}>📷 స్క్వేర్</button>
              <button type="button" onClick={() => setQuickPhotoShape('CIRCLE')} style={{ flex: 1, padding: '3px', borderRadius: '3px', border: '1px solid #616e7c', background: quickPhotoShape === 'CIRCLE' ? '#ef6c00' : '#323f4b', color: '#fff', fontSize: '10px', cursor: 'pointer' }}>⊗ రౌండ్</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              <select value={quickFontFamily} onChange={(e) => setQuickFontFamily(e.target.value)} style={{ padding: '4px', borderRadius: '3px', border: '1px solid #52606d', background: '#111827', color: '#fff', fontSize: '10px' }}>
                <option value="Gidugu">Gidugu</option>
                <option value="Mandali">Mandali</option>
                <option value="Ramabhadra">Ramabhadra</option>
                <option value="NTR">NTR</option>
              </select>
              <select value={quickBoldStyle} onChange={(e) => setQuickBoldStyle(e.target.value)} style={{ padding: '4px', borderRadius: '3px', border: '1px solid #52606d', background: '#111827', color: '#fff', fontSize: '10px' }}>
                <option value="EXTRA_BOLD">Extra Bold</option>
                <option value="MEDIUM_BOLD">Medium Bold</option>
                <option value="NORMAL_BOLD">Bold</option>
                <option value="NORMAL">Normal</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px' }}>
              <label style={{ fontSize: '10px', display: 'flex', alignItems: 'center', gap: '3px' }}>టెక్స్ట్ <input type="color" value={quickFontColor} onChange={(e) => setQuickFontColor(e.target.value)} style={{ width: '18px', height: '18px' }} /></label>
              <label style={{ fontSize: '10px', display: 'flex', alignItems: 'center', gap: '3px' }}>హైలైట్ <input type="color" value={quickFontBgColor === 'transparent' ? '#fff59d' : quickFontBgColor} onChange={(e) => setQuickFontBgColor(e.target.value)} style={{ width: '18px', height: '18px' }} /></label>
              <label style={{ fontSize: '10px', display: 'flex', alignItems: 'center', gap: '3px' }}>BG <input type="color" value={quickNewsBgColor === 'transparent' ? '#f1f8e9' : quickNewsBgColor} onChange={(e) => setQuickNewsBgColor(e.target.value)} style={{ width: '18px', height: '18px' }} /></label>
            </div>

            <div style={{ background: quickNewsBgColor === 'transparent' ? '#fff' : quickNewsBgColor, color: quickFontColor, borderRadius: '4px', padding: '6px', border: '1px solid #90caf9', fontFamily: quickFontFamily }}>
              <div style={{ fontSize: '9px', color: '#475569' }}>డమ్మీ ప్రివ్యూ • <strong>{newsClassification.label}</strong> ({newsClassification.wordCount} పదాలు)</div>
              <div style={{ fontSize: '11px', fontWeight: 'bold' }}>{quickHeadline.trim() || 'హెడ్‌లైన్ ప్రివ్యూ'}</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              {[
                { key: 'AUTO', label: `స్మార్ట్ (${newsClassification.preferredGrid === 'DOUBLE_COL' ? '2-Col' : newsClassification.preferredGrid === 'L_SHAPE' ? 'L-Shape' : '1-Col'})` },
                { key: 'DOUBLE_COL', label: 'డబుల్ కాలం' },
                { key: 'L_SHAPE', label: 'L-షేప్' },
                { key: 'L_SHAPE_OPP', label: 'L-ఆపోజిట్' }
              ].map((m) => (
                <button key={m.key} type="button" onClick={() => setQuickModel(m.key)} style={{ padding: '4px', borderRadius: '3px', border: '1px solid #64b5f6', background: quickModel === m.key ? '#1565c0' : '#323f4b', color: '#fff', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>{m.label}</button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" onClick={handleQuickNewsOk} style={{ flex: 2, background: '#2e7d32', color: '#fff', border: '1px solid #a5d6a7', borderRadius: '4px', padding: '6px', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer' }}>✓ OK (గ్రిడ్‌లో పెట్టు)</button>
              <button type="button" onClick={handleClearQuickComposer} style={{ flex: 1, background: '#455a64', color: '#fff', border: '1px solid #90a4ae', borderRadius: '4px', padding: '6px', fontWeight: 'bold', fontSize: '10px', cursor: 'pointer' }}>క్లియర్</button>
            </div>
            {quickStatusMsg && <div style={{ fontSize: '10px', color: '#ffcc80' }}>{quickStatusMsg}</div>}
          </>
        )}
      </div>
                      <div style={{ fontWeight: 'bold', color: '#ffcc00', borderBottom: '1px solid #444', paddingBottom: '4px' }}>టూల్స్ & వార్త గ్రిడ్స్</div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button type="button" onClick={activatePointer} style={{ background: activeTool === 'POINTER' && !selectedShape ? '#1976d2' : '#444', color: '#fff', border: '1px solid #555', padding: '8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>↖ బాణం</button>
        <button type="button" onClick={activateText} style={{ background: activeTool === 'TEXT' && !selectedShape ? '#d32f2f' : '#444', color: '#fff', border: '1px solid #555', padding: '8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>T టెక్స్ట్</button>
      </div>

      {selectedElement && (
        <div style={{ background: '#1b3a2b', border: '1px solid #66bb6a', borderRadius: '4px', padding: '6px', fontSize: '11px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>✔ గ్రిడ్ సెలెక్ట్</span>
          <button type="button" onClick={() => onClearSelection && onClearSelection()} style={{ background: '#333', color: '#fff', border: '1px solid #777', borderRadius: '3px', padding: '2px 6px', cursor: 'pointer', fontSize: '10px' }}>✕ వదిలేయి</button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button type="button" onClick={() => activateShape('HEADLINE')} style={{ background: selectedShape === 'HEADLINE' ? '#b71c1c' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>H1 హెడ్‌లైన్</button>
        <button type="button" onClick={() => activateShape('SUB_HEADLINE')} style={{ background: selectedShape === 'SUB_HEADLINE' ? '#0d47a1' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>H2 సబ్‌హెడ్</button>
      </div>

      <button type="button" onClick={() => activateShape('DATE_LINE')} style={{ background: selectedShape === 'DATE_LINE' ? '#6a1b9a' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' }}>📅 డేట్‌లైన్</button>
      <button type="button" onClick={() => activateShape('SINGLE_COL')} style={{ background: selectedShape === 'SINGLE_COL' ? '#1b5e20' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}>📰 వార్త గ్రిడ్ (సింగిల్ వార్త)</button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button type="button" onClick={() => applyGridModelToSelected('DOUBLE_COL')} style={{ background: selectedShape === 'DOUBLE_COL' ? '#2e7d32' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px 4px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}>▮▮ డబుల్ కాలం</button>
        <button type="button" onClick={() => applyGridModelToSelected('L_SHAPE')} style={{ background: selectedShape === 'L_SHAPE' ? '#2e7d32' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px 4px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}>⌊ L-షేప్ వార్త</button>
        <button type="button" onClick={() => applyGridModelToSelected('L_SHAPE_OPP')} style={{ background: selectedShape === 'L_SHAPE_OPP' ? '#2e7d32' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px 4px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}>⌋ L-ఆపోజిట్</button>
        <button type="button" onClick={applyRoundPhotoToSelected} style={{ background: selectedShape === 'CIRCLE_PHOTO' ? '#ef6c00' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px 4px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}>⊗ రౌండ్ షేప్</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <button type="button" onClick={() => activateShape('PICTURE')} style={{ background: selectedShape === 'PICTURE' ? '#ef6c00' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}>🖼 ఫోటో బాక్స్</button>
        <button type="button" onClick={() => activateShape('DIVIDER')} style={{ background: selectedShape === 'DIVIDER' ? '#607d8b' : '#3d3d3d', color: '#fff', border: '1px solid #555', padding: '7px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}>— డివైడర్</button>
      </div>

      <div style={{ display: 'flex', gap: '4px' }}>
        <select value={selectedBullet} onChange={handleBulletChange} style={{ flex: 1, padding: '5px', background: '#1e1e1e', color: '#fff', border: '1px solid #555', borderRadius: '4px' }}>
          {bulletOptions.map((b, i) => <option key={i} value={b}>{b} బుల్లెట్ ({i + 1})</option>)}
        </select>
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('SATHVIKA_INSERT_BULLET', { detail: { bullet: selectedBullet } }))} style={{ background: '#1976d2', color: '#fff', border: 'none', padding: '5px 8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>+</button>
      </div>

      <button type="button" onClick={() => onAddPage && onAddPage()} style={{ background: '#2e7d32', color: '#fff', border: '1px solid #a5d6a7', padding: '8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
        + యాడ్ పేజీ (ప్రస్తుతం: {totalPages})
      </button>

      <button type="button" onClick={() => onAutoPageSetup && onAutoPageSetup()} style={{ background: '#1b5e20', color: '#fff', border: 'none', padding: '8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>ఆటో పేజీ సెటప్ (Auto Fit)</button>
      <button type="button" onClick={() => onMirrorGridSetupFromPageTwo && onMirrorGridSetupFromPageTwo({ pageCount: totalPages })} style={{ background: '#1565c0', color: '#fff', border: '1px solid #64b5f6', padding: '8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>⇄ ఆటో పేజీ గ్రిడ్ సెటప్ (2 → చివరి పేజీ)</button>

      <div style={{ borderTop: '1px solid #444', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <button type="button" onClick={() => onOpenSavedMasters && onOpenSavedMasters()} style={{ background: '#263238', color: '#fff', border: '1px solid #80cbc4', padding: '7px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '11px' }}>📂 సేవ్డ్ మాస్టర్ లేఅవుట్ ({Number(savedLayoutsCount) || 0})</button>
        <button type="button" onClick={() => onOpenPdfModal && onOpenPdfModal()} style={{ background: '#37474f', color: '#fff', border: '1px solid #90a4ae', padding: '8px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>📄 PDF డౌన్‌లోడ్</button>
      </div>
    </div>
  );
                                                                      }
