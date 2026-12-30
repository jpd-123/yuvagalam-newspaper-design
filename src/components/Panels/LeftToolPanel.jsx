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
  
