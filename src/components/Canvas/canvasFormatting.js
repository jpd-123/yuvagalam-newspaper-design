export const getBoldCssValues = (boldType) => {
  if (boldType === 'EXTRA_BOLD') {
    return {
      fontWeight: '900',
      webkitTextStroke: '0.6px currentColor',
      textShadow: '1px 1px 2px rgba(0, 0, 0, 0.38), 0 0 1px rgba(0, 0, 0, 0.28)'
    };
  }
  if (boldType === 'MEDIUM_BOLD') {
    return {
      fontWeight: '700',
      webkitTextStroke: '0.25px currentColor',
      textShadow: '0 1px 1.5px rgba(0, 0, 0, 0.32)'
    };
  }
  if (boldType === 'NORMAL_BOLD') {
    return {
      fontWeight: '700',
      webkitTextStroke: '0px',
      textShadow: 'none'
    };
  }
  return {
    fontWeight: '400',
    webkitTextStroke: '0px',
    textShadow: 'none'
  };
};

export const getSelectionRange = (savedRangeRef) => {
  const selection = typeof window !== 'undefined' ? window.getSelection() : null;
  if (selection && selection.rangeCount > 0 && !selection.getRangeAt(0).collapsed) {
    return selection.getRangeAt(0);
  }
  if (savedRangeRef?.current) {
    return savedRangeRef.current.cloneRange();
  }
  return null;
};

export const applyStyleToSelectedWords = (styleFn, savedRangeRef, lastStyledSpanRef) => {
  const targetRange = getSelectionRange(savedRangeRef);
  if (!targetRange || targetRange.collapsed) return false;

  const commonAncestor = targetRange.commonAncestorContainer;
  const existingSpan =
    commonAncestor?.nodeType === 1 && commonAncestor.tagName === 'SPAN'
      ? commonAncestor
      : commonAncestor?.parentElement?.closest('span[data-sathvika-run="true"]');

  if (existingSpan && existingSpan.innerText === targetRange.toString()) {
    styleFn(existingSpan);
    if (lastStyledSpanRef) lastStyledSpanRef.current = existingSpan;
    return true;
  }

  const span = document.createElement('span');
  span.setAttribute('data-sathvika-run', 'true');
  styleFn(span);

  try {
    targetRange.surroundContents(span);
  } catch {
    const fragment = targetRange.extractContents();
    span.appendChild(fragment);
    targetRange.insertNode(span);
  }

  if (lastStyledSpanRef) lastStyledSpanRef.current = span;
  return true;
};

export const applyExternalFormatAction = ({
  detail,
  targetId,
  editableRefs,
  savedRangeRef,
  lastStyledSpanRef,
  onUpdateElement,
  canvasElements = []
}) => {
  const { kind, value } = detail || {};
  if (!targetId) return;

  const targetNode = editableRefs?.current ? editableRefs.current[targetId] : null;

  if (kind === 'ALIGN') {
    if (onUpdateElement) {
      const alignMap = { justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right' };
      onUpdateElement(targetId, { textAlign: alignMap[value] || 'left' });
    }
    return;
  }

  if (kind === 'FONT_FAMILY') {
    if (targetNode) targetNode.style.fontFamily = value;
    applyStyleToSelectedWords(
      (span) => {
        span.style.fontFamily = value;
      },
      savedRangeRef,
      lastStyledSpanRef
    );
    if (onUpdateElement) onUpdateElement(targetId, { fontFamily: value });
    return;
  }

  if (kind === 'FONT_SIZE') {
    if (targetNode) targetNode.style.fontSize = `${value}pt`;
    applyStyleToSelectedWords(
      (span) => {
        span.style.fontSize = `${value}pt`;
      },
      savedRangeRef,
      lastStyledSpanRef
    );
    if (onUpdateElement) onUpdateElement(targetId, { fontSize: value, manualFontSize: true });
    return;
  }

  if (kind === 'COLOR') {
    const applied = applyStyleToSelectedWords(
      (span) => {
        span.style.color = value;
        if (span.style.textDecorationLine?.includes('underline')) {
          span.style.textDecorationColor = value;
        }
      },
      savedRangeRef,
      lastStyledSpanRef
    );
    if (!applied && onUpdateElement) onUpdateElement(targetId, { color: value });
  } else if (kind === 'BG_COLOR' || kind === 'HIGHLIGHT') {
    const applied = applyStyleToSelectedWords(
      (span) => {
        span.style.backgroundColor = value || 'transparent';
      },
      savedRangeRef,
      lastStyledSpanRef
    );
    if (!applied && onUpdateElement) {
      onUpdateElement(targetId, { highlightBgColor: value || 'transparent' });
    }
  } else if (kind === 'TEXT_SHADOW') {
    const shadowVal = value || 'none';
    if (targetNode) targetNode.style.textShadow = shadowVal;
    applyStyleToSelectedWords(
      (span) => {
        span.style.textShadow = shadowVal;
      },
      savedRangeRef,
      lastStyledSpanRef
    );
    if (onUpdateElement) {
      onUpdateElement(targetId, {
        textShadow: shadowVal,
        hasTextShadow: shadowVal !== 'none'
      });
    }
  } else if (kind === 'UNDERLINE') {
    const applied = applyStyleToSelectedWords(
      (span) => {
        span.style.textDecoration = 'underline';
        span.style.textDecorationColor = span.style.color || '#000000';
        span.style.textUnderlineOffset = '3px';
      },
      savedRangeRef,
      lastStyledSpanRef
    );
    if (!applied && onUpdateElement) {
      const currentEl = Array.isArray(canvasElements)
        ? canvasElements.find((item) => item.id === targetId)
        : null;
      onUpdateElement(targetId, { underline: !(currentEl && currentEl.underline) });
    }
  } else if (kind === 'BOLD') {
    const bCss = getBoldCssValues(value);
    const applied = applyStyleToSelectedWords(
      (span) => {
        span.style.fontWeight = bCss.fontWeight;
        span.style.webkitTextStroke = bCss.webkitTextStroke;
        span.style.textShadow = bCss.textShadow;
      },
      savedRangeRef,
      lastStyledSpanRef
    );
    if (!applied && onUpdateElement) {
      onUpdateElement(targetId, { boldStyle: value, fontWeight: bCss.fontWeight });
    }
  }
};
