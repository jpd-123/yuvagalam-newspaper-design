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
