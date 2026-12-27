import React, { useState, useRef, useEffect } from 'react';
import { isNewsGridType } from '../../utils/appLayoutHelpers';

export function LeftToolPanel({
  isMobileView = false,
  activeTool = 'POINTER',
  selectedShape = null,
  selectedElement = null,
  totalPages = 1,
  savedLayoutsCount = 0,
  onAddPage = () => {},
  onOpenSavedMasters = () => {},
  onOpenPdfModal = () => {},
  onSelectTool = () => {},
  onSelectShape = () => {},
  onClearSelection = () => {},
  onUpdateSelectedElement = () => {}
}) {
  const fileInputRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const isGridSelected = Boolean(selectedElement && isNewsGridType(selectedElement.type));
  const isPhotoSelected = Boolean(selectedElement && (selectedElement.type === 'PICTURE' || Boolean(selectedElement.photoUrl || selectedElement.imageUrl)));
  const [headline, setHeadline] = useState('');
  const [subHeadlines, setSubHeadlines] = useState('');
  const [dateLine, setDateLine] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [photoMoveArmed, setPhotoMoveArmed] = useState(false);
  const [photoMoveHint, setPhotoMoveHint] = useState('');

  useEffect(() => {
    if (!selectedElement) {
      setHeadline(''); setSubHeadlines(''); setDateLine(''); setBodyText(''); setPhotoMoveArmed(false);
      return;
    }
    setHeadline(selectedElement.headline || '');
    setSubHeadlines(selectedElement.subHeadlines || '');
    setDateLine(selectedElement.dateLine || '');
    setBodyText(selectedElement.text || '');
  }, [selectedElement?.id]);

  useEffect(() => () => { if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current); }, []);
  
  const emitGridContentPatch = (patch) => {
    if (!isGridSelected || !selectedElement) return;
    const nextHeadline = patch.headline !== undefined ? patch.headline : headline;
    const nextSub = patch.subHeadlines !== undefined ? patch.subHeadlines : subHeadlines;
    const nextDate = patch.dateLine !== undefined ? patch.dateLine : dateLine;
    const nextBody = patch.bodyText !== undefined ? patch.bodyText : bodyText;
    onUpdateSelectedElement({ headline: nextHeadline, subHeadlines: nextSub, dateLine: nextDate, text: nextBody, ...patch });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('SATHVIKA_QUICK_NEWS_PLACE', {
        detail: { targetGridId: selectedElement.id, headline: nextHeadline, subHeadlines: nextSub, dateLine: nextDate, bodyText: nextBody, gridType: patch.type || selectedElement.type }
      }));
    }
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target?.files && e.target.files[0];
    if (!file || !selectedElement) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const imageUrl = String(ev.target?.result || '');
      if (!imageUrl) return;
      if (isGridSelected) {
        onUpdateSelectedElement({ photoUrl: imageUrl, photoShape: selectedElement.photoShape || 'RECT', photoWidth: selectedElement.photoWidth || Math.min(180, (selectedElement.width || 240) - 24), photoHeight: selectedElement.photoHeight || 110, photoX: selectedElement.photoX ?? 12, photoY: selectedElement.photoY ?? 56 });
      } else {
        onUpdateSelectedElement({ imageUrl, photoUrl: imageUrl, objectFit: 'cover' });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };
  
