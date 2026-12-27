export const NEWS_MODEL_OPTIONS = [
  ['RECTANGLE', 'చతురస్రం వార్త'],
  ['L_SHAPE', 'L-షేప్ వార్త'],
  ['L_SHAPE_OPP', 'L-షేప్ ఆపోజిట్ వార్త'],
  ['SINGLE_COL', 'సింగిల్ కాలమ్'],
  ['DOUBLE_COL', 'డబుల్ కాలమ్'],
  ['DIVIDER', 'విభజన గీత']
];

export const DEFAULT_BODY_PT = 9;

export function fitSingleLineFontPx(text = '', boxWidth = 220, maxPx = 18, minPx = 8.5) {
  const clean = String(text || '').trim();
  if (!clean) return maxPx;
  const approxCharW = 0.58;
  const needed = Math.floor((Math.max(60, boxWidth - 8)) / (clean.length * approxCharW));
  return Math.max(minPx, Math.min(maxPx, needed));
}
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
  
