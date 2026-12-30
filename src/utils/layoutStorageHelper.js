import { SAVED_MASTERS_STORAGE_KEY } from './appLayoutHelpers';

export const AUTO_DRAFT_STORAGE_KEY = 'SATHVIKA_AUTO_DRAFT_V1';
export const STORAGE_KEY_MASTERS = SAVED_MASTERS_STORAGE_KEY || 'SATHVIKA_SAVED_MASTERS_V1';
export const STORAGE_KEY_ACTIVE_MASTER = 'SATHVIKA_ACTIVE_MASTER_ID_V1';

function safeJsonParse(raw, fallback) {
  try {
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function loadSavedMastersFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MASTERS);
    const parsed = safeJsonParse(raw, []);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedMastersToStorage(savedMasters) {
  try {
    if (!Array.isArray(savedMasters)) return false;
    localStorage.setItem(STORAGE_KEY_MASTERS, JSON.stringify(savedMasters));
    return true;
  } catch {
    return false;
  }
}

export function loadAutoDraftFromStorage() {
  try {
    const rawDraft = localStorage.getItem(AUTO_DRAFT_STORAGE_KEY);
    const parsed = safeJsonParse(rawDraft, null);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAutoDraftToStorage(draftPayload) {
  const payloadWithTime = {
    ...draftPayload,
    savedAt: Date.now()
  };

  try {
    localStorage.setItem(AUTO_DRAFT_STORAGE_KEY, JSON.stringify(payloadWithTime));
    return true;
  } catch {
    // మొబైల్ స్టోరేజ్ నిండిపోతే పెద్ద base64 logo డేటా లేకుండా సేవ్ చేసే fallback
    try {
      const litePayload = {
        ...payloadWithTime,
        mainLogoUrl:
          typeof payloadWithTime.mainLogoUrl === 'string' &&
          payloadWithTime.mainLogoUrl.startsWith('data:')
            ? ''
            : payloadWithTime.mainLogoUrl
      };
      localStorage.setItem(AUTO_DRAFT_STORAGE_KEY, JSON.stringify(litePayload));
      return true;
    } catch {
      return false;
    }
  }
}

export function clearAutoDraftFromStorage() {
  try {
    localStorage.removeItem(AUTO_DRAFT_STORAGE_KEY);
  } catch {}
}

export function exportLayoutAsJsonFile({
  paperSize,
  pageCount,
  currentPage,
  bgColor,
  textColor,
  selectedFont,
  fontSize,
  pagesElements,
  savedMasters
}) {
  try {
    const payload = {
      app: 'SATHVIKA_PUBLISHER_OFFLINE',
      exportedAt: new Date().toISOString(),
      paperSize,
      pageCount: Number(pageCount) || 1,
      currentPage,
      bgColor,
      textColor,
      selectedFont,
      fontSize,
      pagesElements,
      savedMasters
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'satvika-layout-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { ok: true };
  } catch {
    return { ok: false, error: 'JSON ఎగుమతిలో సమస్య వచ్చింది.' };
  }
}

export function parseImportedLayoutJsonText(rawText) {
  try {
    const parsed = JSON.parse(String(rawText || '{}'));
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'సరైన JSON ఫైల్ కాదు.' };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: 'JSON ఫైల్ చదవడంలో లోపం జరిగింది.' };
  }
}

export function createNamedMasterRecord({
  name,
  savedMastersCount,
  paperSize,
  pageCount,
  bgColor,
  selectedFont,
  pagesElements
}) {
  const defaultName = 'మాస్టర్ లేఅవుట్ ' + (Number(savedMastersCount || 0) + 1);
  const finalName = (name || '').trim() || defaultName;
  return {
    id: 'master_' + Date.now(),
    name: finalName,
    savedAt: new Date().toLocaleString('te-IN'),
    paperSize,
    pageCount: Number(pageCount) || 1,
    bgColor,
    selectedFont,
    pagesElements
  };
}

export function loadInitialStudioState() {
  const savedMasters = loadSavedMastersFromStorage();
  const draft = loadAutoDraftFromStorage() || {};
  let activeMasterId = null;

  try {
    activeMasterId = localStorage.getItem(STORAGE_KEY_ACTIVE_MASTER) || null;
  } catch {}

  const matchedMaster = activeMasterId
    ? savedMasters.find((m) => m && m.id === activeMasterId) || null
    : null;

  const hasDraftPages =
    draft.pagesElements &&
    typeof draft.pagesElements === 'object' &&
    Object.keys(draft.pagesElements).length > 0;

  return {
    ...matchedMaster,
    ...draft,
    pagesElements: hasDraftPages ? draft.pagesElements : matchedMaster?.pagesElements,
    savedPagesMap: draft.savedPagesMap || matchedMaster?.savedPagesMap || {},
    savedMasters,
    activeMasterId: draft.activeMasterId || activeMasterId || matchedMaster?.id || null
  };
}

export function persistStudioState(state = {}) {
  if (Array.isArray(state.savedMasters)) {
    saveSavedMastersToStorage(state.savedMasters);
  }
  try {
    if (state.activeMasterId) {
      localStorage.setItem(STORAGE_KEY_ACTIVE_MASTER, String(state.activeMasterId));
    }
  } catch {}

  return saveAutoDraftToStorage({
    activeMode: state.activeMode,
    topTabMode: state.topTabMode,
    activeMasterId: state.activeMasterId,
    paperSize: state.paperSize,
    pageCount: state.pageCount,
    currentPage: state.currentPage,
    selectedFont: state.selectedFont,
    fontSize: state.fontSize,
    bgColor: state.bgColor,
    textColor: state.textColor,
    showMasterSetupPanel: state.showMasterSetupPanel,
    logoEnabled: state.logoEnabled,
    mainLogoUrl: state.mainLogoUrl,
    logoX: state.logoX,
    logoY: state.logoY,
    logoW: state.logoW,
    logoH: state.logoH,
    stripY: state.stripY,
    headerBarEnabled: state.headerBarEnabled,
    footerBarEnabled: state.footerBarEnabled,
    guideLineCount: state.guideLineCount,
    showGuideLines: state.showGuideLines,
    paperMeta: state.paperMeta,
    lockSettings: state.lockSettings,
    savedPagesMap: state.savedPagesMap,
    pagesElements: state.pagesElements
  });
}
