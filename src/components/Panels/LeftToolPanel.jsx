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
  
