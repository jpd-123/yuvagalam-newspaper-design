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

export function LeftToolPanel({
  isMobileView = false, activeTool = 'POINTER', selectedShape = null, selectedElement = null,
  activeField = 'H', onSelectField = () => {},
  totalPages = 1, savedLayoutsCount = 0, onAddPage = () => {}, onOpenSavedMasters = () => {},
  onOpenPdfModal = () => {}, onSelectTool = () => {}, onSelectShape = () => {},
  onClearSelection = () => {}, onUpdateSelectedElement = () => {}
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

  const emitGridContentPatch = (patch) => {
    if (!isGridSelected || !selectedElement) return;
    const nextPatch = buildGridContentPatch(selectedElement, patch, { headline, subHeadlines, dateLine, bodyText });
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
    const nextSub = baseLines.map((line) => `${bullet} ${line.replace(/^[•▸▪❖—★]\s*/, '').trim()}`).join('\n');
    setSubHeadlines(nextSub);
    emitGridContentPatch({ subHeadlines: nextSub });
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target?.files?.[0];
    if (!file || !selectedElement) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = String(ev.target?.result || '');
      if (!url) return;
      const basePatch = buildPhotoUploadPatch(selectedElement, url);
      const colW = Math.max(120, selectedElement.width || 220);
      const photoW = Math.min(colW - 8, basePatch.photoWidth || 160);
      const photoH = Math.max(76, Math.min(135, basePatch.photoHeight || 105));
      // నిలువు గీతల మధ్య మొదటి బాక్స్‌లో ఫోటో, కింద/పక్కన L-ఆపోజిట్ టెక్స్ట్ ఫ్లో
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
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateActivePhoto = (patch) => {
    if (!selectedElement || !activePhoto) return;
    const nextPhotos = photos.map((p) => (p.id === activePhoto.id ? { ...p, ...patch } : p));
    const cur = nextPhotos.find((p) => p.id === activePhoto.id) || activePhoto;
    onUpdateSelectedElement({
      photos: nextPhotos, activePhotoId: cur.id,
      photoUrl: cur.url, photoShape: cur.shape, photoWidth: cur.width, photoHeight: cur.height,
      photoX: cur.x, photoY: cur.y, textWrapTopOffset: (cur.height || 100) + 8
    });
  };
