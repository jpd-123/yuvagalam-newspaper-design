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
  paperSize = 'BROADSHEET',
  totalPages = 1,
  savedLayoutsCount = 0,
  mainLogoUrl = '',
  paperMeta = {
    volume: 'సంపుటి:02',
    issue: 'సంచిక:307',
    dateText: 'మంగళవారం 15 డిసెంబర్ 2026',
    priceText: 'వెల:2',
    sectionLabel: 'జనరల్ వార్తలు'
  },
  onUploadMainLogo,
  onClearMainLogo,
  onUpdatePaperMeta,
  onApplyHeaderAndFooterBars,
  onOpenSavedMasters,
  onSaveMasterLayout,
  onOpenPdfModal,
  onSelectTool,
  onSelectShape,
  onClearSelection,
  onUpdateSelectedElement,
  onPageSizeChange,
  onPageCountChange,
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
      const nextWidth = modelType === 'SINGLE_COL' ? 240 : 420;
      onUpdateSelectedElement({ type: modelType, width: nextWidth });
      activatePointer();
      return;
    }
    activateShape(modelType);
  };

  const applyRoundPhotoToSelected = () => {
    if (selectedElement && onUpdateSelectedElement) {
      const size = Math.max(
        90,
        Math.min(selectedElement.width || 110, selectedElement.height || 110, 140)
      );
      onUpdateSelectedElement({
        type: 'CIRCLE_PHOTO',
        width: size,
        height: size,
        photoZoom: selectedElement.photoZoom || 1,
        photoOffsetY: selectedElement.photoOffsetY || 0
      });
      activatePointer();
      return;
    }
    activateShape('CIRCLE_PHOTO');
  };

  const handleMirrorSetupClick = () => {
    if (typeof onMirrorGridSetupFromPageTwo === 'function') {
      onMirrorGridSetupFromPageTwo({
        paperSize,
        pageCount: totalPages
      });
    }
  };

  const handleMainLogoFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result || '';
      if (dataUrl && typeof onUploadMainLogo === 'function') {
        onUploadMainLogo(dataUrl);
        setQuickStatusMsg('✔ మెయిన్ లోగో అప్లోడ్ అయింది!');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleQuickPhotosSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const allowed = files.slice(0, Math.max(1, Number(quickPhotoLimit) || 1));

    Promise.all(
      allowed.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => {
              resolve({
                id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                name: file.name,
                url: ev.target?.result || ''
              });
            };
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

  const buildQuickPayload = () => {
    const trimmedHeadline = quickHeadline.trim();
    const trimmedSub = quickSubHeadline.trim();
    const trimmedBody = quickBodyText.trim();
    const chosenGridType =
      quickModel === 'AUTO' ? newsClassification.preferredGrid : quickModel;

    return {
      headline: trimmedHeadline || 'ముఖ్య వార్త',
      subHeadline: trimmedSub,
      dateLine: showDateInPreview
        ? quickDateLine.trim() || new Date().toLocaleDateString('te-IN')
        : '',
      bodyText: trimmedBody,
      photos: quickPhotos.slice(0, Math.max(1, Number(quickPhotoLimit) || 1)),
      photoShape: quickPhotoShape,
      gridType: chosenGridType,
      volumeTier: newsClassification.tier,
      fontFamily: quickFontFamily,
      boldStyle: quickBoldStyle,
      fontColor: quickFontColor,
      fontBgColor: quickFontBgColor,
      newsBgColor: quickNewsBgColor
    };
  };

  const handleQuickNewsOk = () => {
    const trimmedHeadline = quickHeadline.trim();
    const trimmedSub = quickSubHeadline.trim();
    const trimmedBody = quickBodyText.trim();
    if (!trimmedHeadline && !trimmedSub && !trimmedBody && quickPhotos.length === 0) {
      setQuickStatusMsg('ముందుగా హెడ్‌లైన్ లేదా వార్త టెక్స్ట్ పేస్ట్ చేయండి.');
      return;
    }

    const payload = buildQuickPayload();
    window.dispatchEvent(new CustomEvent('SATHVIKA_QUICK_NEWS_PLACE', { detail: payload }));
    setQuickStatusMsg(`✔ ${newsClassification.label} (${payload.gridType}) పంపబడింది!`);
  };

  const handleOpenClippingMode = () => {
    if (!isMobileView) return;
    const payload = buildQuickPayload();
    window.dispatchEvent(new CustomEvent('SATHVIKA_OPEN_CLIPPING_MODE', { detail: payload }));
  };

  const handleClearQuickComposer = () => {
    setQuickHeadline('');
    setQuickSubHeadline('');
    setQuickBodyText('');
    setQuickPhotos([]);
    setQuickPhotoShape('SQUARE');
    setQuickModel('AUTO');
    setQuickFontBgColor('transparent');
    setQuickNewsBgColor('transparent');
    setQuickStatusMsg('క్విక్ ఫామ్ క్లియర్ అయింది.');
  };
  return (
    <div
      onMouseDown={(e) => {
        const tag = e.target.tagName;
        if (
          tag !== 'SELECT' &&
          tag !== 'OPTION' &&
          tag !== 'INPUT' &&
          tag !== 'TEXTAREA' &&
          tag !== 'LABEL'
        ) {
          e.preventDefault();
        }
      }}
      style={{
        width: '232px',
        background: '#2c2c2c',
        color: '#fff',
        padding: '10px',
        paddingBottom: '120px',
        borderRight: '1px solid #444',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        fontSize: '12px',
        boxSizing: 'border-box',
        flexShrink: 0
      }}
    >
      {/* పత్రిక మెయిన్ లోగో & హెడర్/ఫుటర్ పట్టీ సెట్టింగ్స్ */}
      <div
        style={{
          background: '#1b2631',
          border: '1px solid #5dade2',
          borderRadius: '6px',
          padding: '8px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}
      >
        <div
          style={{
            fontWeight: 'bold',
            color: '#85c1e9',
            borderBottom: '1px solid #34495e',
            paddingBottom: '4px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <span>🗞 మెయిన్ లోగో & పట్టీ</span>
          {mainLogoUrl && (
            <button
              type="button"
              onClick={() => onClearMainLogo && onClearMainLogo()}
              style={{
                background: '#7b241c',
                color: '#fff',
                border: 'none',
                borderRadius: '3px',
                padding: '1px 5px',
                fontSize: '9px',
                cursor: 'pointer'
              }}
            >
              తీసివేయి
            </button>
          )}
        </div>

        <label
          style={{
            background: '#1f618d',
            color: '#fff',
            border: '1px solid #85c1e9',
            borderRadius: '4px',
            padding: '6px',
            textAlign: 'center',
            fontWeight: 'bold',
            fontSize: '11px',
            cursor: 'pointer'
          }}
        >
          {mainLogoUrl ? '↻ మెయిన్ లోగో మార్చు' : '+ మెయిన్ లోగో అప్లోడ్'}
          <input
            type="file"
            accept="image/*"
            onChange={handleMainLogoFileChange}
            style={{ display: 'none' }}
          />
        </label>

        {mainLogoUrl && (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '4px',
              padding: '4px',
              display: 'flex',
              justifyContent: 'center'
            }}
          >
            <img
              src={mainLogoUrl}
              alt="Main Logo"
              style={{ maxHeight: '46px', maxWidth: '100%', objectFit: 'contain' }}
            />
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <input
            type="text"
            placeholder="సంపుటి:02"
            value={paperMeta.volume || ''}
            onChange={(e) =>
              onUpdatePaperMeta && onUpdatePaperMeta({ volume: e.target.value })
            }
            style={{
              padding: '4px 5px',
              borderRadius: '3px',
              border: '1px solid #52606d',
              background: '#111827',
              color: '#fff',
              fontSize: '10px'
            }}
          />
          <input
            type="text"
            placeholder="సంచిక:307"
            value={paperMeta.issue || ''}
            onChange={(e) =>
              onUpdatePaperMeta && onUpdatePaperMeta({ issue: e.target.value })
            }
            style={{
              padding: '4px 5px',
              borderRadius: '3px',
              border: '1px solid #52606d',
              background: '#111827',
              color: '#fff',
              fontSize: '10px'
            }}
          />
        </div>

        <input
          type="text"
          placeholder="మంగళవారం 15 డిసెంబర్ 2026"
          value={paperMeta.dateText || ''}
          onChange={(e) =>
            onUpdatePaperMeta && onUpdatePaperMeta({ dateText: e.target.value })
          }
          style={{
            padding: '4px 5px',
            borderRadius: '3px',
            border: '1px solid #52606d',
            background: '#111827',
            color: '#fff',
            fontSize: '10px'
          }}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
          <input
            type="text"
            placeholder="వెల:2"
            value={paperMeta.priceText || ''}
            onChange={(e) =>
              onUpdatePaperMeta && onUpdatePaperMeta({ priceText: e.target.value })
            }
            style={{
              padding: '4px 5px',
              borderRadius: '3px',
              border: '1px solid #52606d',
              background: '#111827',
              color: '#fff',
              fontSize: '10px'
            }}
          />
          <input
            type="text"
            placeholder="జనరల్ వార్తలు"
            value={paperMeta.sectionLabel || ''}
            onChange={(e) =>
              onUpdatePaperMeta && onUpdatePaperMeta({ sectionLabel: e.target.value })
            }
            style={{
              padding: '4px 5px',
              borderRadius: '3px',
              border: '1px solid #52606d',
              background: '#111827',
              color: '#fff',
              fontSize: '10px'
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => onApplyHeaderAndFooterBars && onApplyHeaderAndFooterBars()}
          style={{
            background: '#1e8449',
            color: '#fff',
            border: '1px solid #82e0aa',
            borderRadius: '4px',
            padding: '6px',
            fontWeight: 'bold',
            fontSize: '10px',
            cursor: 'pointer'
          }}
        >
          ✓ లోగో, పట్టీ & అడుగు బార్ పేజీల్లో పెట్టు
        </button>
      </div>

      {/* క్విక్ న్యూస్ కంపోజర్ */}
      <div
        style={{
          background: '#1f2933',
          border: '1px solid #486581',
          borderRadius: '6px',
          padding: '8px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #3e4c59',
            paddingBottom: '4px',
            gap: '4px'
          }}
        >
          <span style={{ fontWeight: 'bold', color: '#80cbc4' }}>⚡ క్విక్ న్యూస్ కంపోజర్</span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {isMobileView && (
              <button
                type="button"
                onClick={handleOpenClippingMode}
                title="మొబైల్ క్లిప్ మోడ్"
                style={{
                  background: '#0d47a1',
                  color: '#fff',
                  border: '1px solid #90caf9',
                  borderRadius: '3px',
                  padding: '2px 5px',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                ✂ క్లిప్ మోడ్
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowQuickComposer((prev) => !prev)}
              style={{
                background: '#323f4b',
                color: '#fff',
                border: '1px solid #52606d',
                borderRadius: '3px',
                padding: '2px 6px',
                fontSize: '10px',
                cursor: 'pointer'
              }}
            >
              {showQuickComposer ? 'దాచు' : 'తెరువు'}
            </button>
          </div>
        </div>

        {showQuickComposer && (
          <>
            <input
              type="text"
              placeholder="హెడ్‌లైన్ పేస్ట్ చేయండి..."
              value={quickHeadline}
              onChange={(e) => setQuickHeadline(e.target.value)}
              style={{
                width: '100%',
                padding: '5px 6px',
                borderRadius: '4px',
                border: '1px solid #52606d',
                background: '#111827',
                color: '#fff',
                fontSize: '11px',
                boxSizing: 'border-box'
              }}
            />

            <textarea
              rows={2}
              placeholder="సబ్-హెడ్‌లైన్స్ (1, 2 లేదా 3 లైన్లు)..."
              value={quickSubHeadline}
              onChange={(e) => setQuickSubHeadline(e.target.value)}
              style={{
                width: '100%',
                padding: '5px 6px',
                borderRadius: '4px',
                border: '1px solid #52606d',
                background: '#111827',
                color: '#fff',
                fontSize: '11px',
                resize: 'vertical',
                boxSizing: 'border-box'
              }}
            />

            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="డేట్‌లైన్..."
                value={quickDateLine}
                onChange={(e) => setQuickDateLine(e.target.value)}
                style={{
                  flex: 1,
                  padding: '5px 6px',
                  borderRadius: '4px',
                  border: '1px solid #52606d',
                  background: '#111827',
                  color: '#fff',
                  fontSize: '11px',
                  boxSizing: 'border-box'
                }}
              />
              <button
                type="button"
                onClick={() => setShowDateInPreview((prev) => !prev)}
                style={{
                  padding: '5px 6px',
                  borderRadius: '4px',
                  border: '1px solid #616e7c',
                  background: showDateInPreview ? '#1b5e20' : '#323f4b',
                  color: '#fff',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                {showDateInPreview ? 'తేదీ ON' : 'తేదీ OFF'}
              </button>
            </div>

            <textarea
              rows={3}
              placeholder="వార్త పూర్తి పాఠం పేస్ట్ చేయండి..."
              value={quickBodyText}
              onChange={(e) => setQuickBodyText(e.target.value)}
              style={{
                width: '100%',
                padding: '5px 6px',
                borderRadius: '4px',
                border: '1px solid #52606d',
                background: '#111827',
                color: '#fff',
                fontSize: '11px',
                resize: 'vertical',
                boxSizing: 'border-box'
              }}
            />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: '#cbd2d9' }}>ఫొటోలు:</span>
              {[1, 2, 3].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    setQuickPhotoLimit(cnt);
                    setQuickPhotos((prev) => prev.slice(0, cnt));
                  }}
                  style={{
                    flex: 1,
                    padding: '3px 0',
                    borderRadius: '3px',
                    border: '1px solid #616e7c',
                    background: quickPhotoLimit === cnt ? '#0284c7' : '#323f4b',
                    color: '#fff',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  {cnt}
                </button>
              ))}
              <label
                style={{
                  background: '#2e7d32',
                  color: '#fff',
                  borderRadius: '3px',
                  padding: '3px 6px',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                గ్యాలరీ
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleQuickPhotosSelect}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                onClick={() => setQuickPhotoShape('SQUARE')}
                style={{
                  flex: 1,
                  padding: '3px',
                  borderRadius: '3px',
                  border: '1px solid #616e7c',
                  background: quickPhotoShape === 'SQUARE' ? '#0284c7' : '#323f4b',
                  color: '#fff',
                  fontSize: '10px',
                  cursor: 'pointer'
                }}
              >
                📷 స్క్వేర్ ఫొటో
              </button>
              <button
                type="button"
                onClick={() => setQuickPhotoShape('CIRCLE')}
                style={{
                  flex: 1,
                  padding: '3px',
                  borderRadius: '3px',
                  border: '1px solid #616e7c',
                  background: quickPhotoShape === 'CIRCLE' ? '#ef6c00' : '#323f4b',
                  color: '#fff',
                  fontSize: '10px',
                  cursor: 'pointer'
                }}
              >
                ⊗ రౌండ్ ఫొటో
              </button>
            </div>

            {quickPhotos.length > 0 && (
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {quickPhotos.map((p) => (
                  <img
                    key={p.id}
                    src={p.url}
                    alt={p.name || 'photo'}
                    style={{
                      width: '36px',
                      height: '36px',
                      objectFit: 'cover',
                      borderRadius: quickPhotoShape === 'CIRCLE' ? '50%' : '3px',
                      border: '1px solid #90caf9'
                    }}
                  />
                ))}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              <select
                value={quickFontFamily}
                onChange={(e) => setQuickFontFamily(e.target.value)}
                style={{
                  padding: '4px',
                  borderRadius: '3px',
                  border: '1px solid #52606d',
                  background: '#111827',
                  color: '#fff',
                  fontSize: '10px'
                }}
              >
                <option value="Gidugu">Gidugu</option>
                <option value="Mandali">Mandali</option>
                <option value="Ramabhadra">Ramabhadra</option>
                <option value="NTR">NTR</option>
              </select>

              <select
                value={quickBoldStyle}
                onChange={(e) => setQuickBoldStyle(e.target.value)}
                style={{
                  padding: '4px',
                  borderRadius: '3px',
                  border: '1px solid #52606d',
                  background: '#111827',
                  color: '#fff',
                  fontSize: '10px'
                }}
              >
                <option value="EXTRA_BOLD">Extra Bold</option>
                <option value="MEDIUM_BOLD">Medium Bold</option>
                <option value="NORMAL_BOLD">Bold</option>
                <option value="NORMAL">Normal</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px', alignItems: 'center' }}>
              <label style={{ fontSize: '10px', color: '#e4e7eb', display: 'flex', alignItems: 'center', gap: '3px' }}>
                <span>టెక్స్ట్</span>
                <input
                  type="color"
                  value={quickFontColor}
                  onChange={(e) => setQuickFontColor(e.target.value)}
                  style={{ width: '18px', height: '18px', padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              </label>

              <label style={{ fontSize: '10px', color: '#e4e7eb', display: 'flex', alignItems: 'center', gap: '3px' }}>
                <span>హైలైట్</span>
                <input
                  type="color"
                  value={quickFontBgColor === 'transparent' ? '#fff59d' : quickFontBgColor}
                  onChange={(e) => setQuickFontBgColor(e.target.value)}
                  style={{ width: '18px', height: '18px', padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              </label>

              <label style={{ fontSize: '10px', color: '#e4e7eb', display: 'flex', alignItems: 'center', gap: '3px' }}>
                <span>బాక్స్BG</span>
                <input
                  type="color"
                  value={quickNewsBgColor === 'transparent' ? '#f1f8e9' : quickNewsBgColor}
                  onChange={(e) => setQuickNewsBgColor(e.target.value)}
                  style={{ width: '18px', height: '18px', padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              </label>
            </div>

            <div
              style={{
                background: quickNewsBgColor === 'transparent' ? '#ffffff' : quickNewsBgColor,
                color: quickFontColor,
                borderRadius: '4px',
                padding: '6px',
                border: '1px solid #90caf9',
                fontFamily: quickFontFamily
              }}
            >
              <div style={{ fontSize: '9px', color: '#475569', marginBottom: '2px' }}>
                డమ్మీ ప్రివ్యూ • <strong>{newsClassification.label}</strong> ({newsClassification.wordCount} పదాలు)
              </div>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 'bold',
                  background: quickFontBgColor === 'transparent' ? 'transparent' : quickFontBgColor,
                  textShadow: '1px 1px 2px rgba(0,0,0,0.32)',
                  padding: '1px 3px',
                  borderRadius: '2px'
                }}
              >
                 {quickHeadline.trim() || 'హెడ్‌లైన్ ప్రివ్యూ'}
              </div>
              {quickSubHeadline.trim() && (
                <div
                  style={{
                    fontSize: '10px',
                    whiteSpace: 'pre-line',
                    marginTop: '2px',
                    textShadow: '0 1px 1px rgba(0,0,0,0.28)'
                  }}
                >
                  {quickSubHeadline.trim()}
                </div>
              )}
              {showDateInPreview && (
                <div style={{ fontSize: '9px', color: '#334155', marginTop: '2px', fontWeight: 'bold' }}>
                  📅 {quickDateLine.trim() || new Date().toLocaleDateString('te-IN')}
                </div>
              )}
              {quickPhotos.length > 0 && (
                <div style={{ display: 'flex', gap: '3px', marginTop: '3px', flexWrap: 'wrap' }}>
                  {quickPhotos.map((p) => (
                    <img
                      key={p.id}
                      src={p.url}
                      alt="preview"
                      style={{
                        width: '28px',
                        height: '28px',
                        objectFit: 'cover',
                        borderRadius: quickPhotoShape === 'CIRCLE' ? '50%' : '2px'
                      }}
                    />
                  ))}
                </div>
              )}
              <div style={{ fontSize: '9px', marginTop: '3px', maxHeight: '28px', overflow: 'hidden' }}>
                {quickBodyText.trim() || 'వార్త పాఠం ఇక్కడ డమ్మీగా కనిపిస్తుంది...'}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' }}>
              {[
                {
                  key: 'AUTO',
                  label: `స్మార్ట్ (${
                    newsClassification.preferredGrid === 'DOUBLE_COL'
                      ? '2-Col'
                      : newsClassification.preferredGrid === 'L_SHAPE'
                        ? 'L-Shape'
                        : '1-Col'
                  })`
                },
                { key: 'DOUBLE_COL', label: 'డబుల్ కాలం' },
                { key: 'L_SHAPE', label: 'L-షేప్' },
                { key: 'L_SHAPE_OPP', label: 'L-ఆపోజిట్' }
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setQuickModel(m.key)}
                  style={{
                    padding: '4px',
                    borderRadius: '3px',
                    border: '1px solid #64b5f6',
                    background: quickModel === m.key ? '#1565c0' : '#323f4b',
                    color: '#fff',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={handleQuickNewsOk}
                style={{
                  flex: 2,
                  background: '#2e7d32',
                  color: '#fff',
                  border: '1px solid #a5d6a7',
                  borderRadius: '4px',
                  padding: '6px',
                  fontWeight: 'bold',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
              >
                ✓ OK (గ్రిడ్‌లో పెట్టు)
              </button>
              <button
                type="button"
                onClick={handleClearQuickComposer}
                style={{
                  flex: 1,
                  background: '#455a64',
                  color: '#fff',
                  border: '1px solid #90a4ae',
                  borderRadius: '4px',
                  padding: '6px',
                  fontWeight: 'bold',
                  fontSize: '10px',
                  cursor: 'pointer'
                }}
              >
                క్లియర్
              </button>
            </div>

            {quickStatusMsg && (
              <div style={{ fontSize: '10px', color: '#ffcc80' }}>{quickStatusMsg}</div>
            )}
          </>
        )}
      </div>
      
