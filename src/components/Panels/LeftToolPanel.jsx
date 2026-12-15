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
