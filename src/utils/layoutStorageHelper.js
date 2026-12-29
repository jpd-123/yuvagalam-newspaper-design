import { SAVED_MASTERS_STORAGE_KEY } from './appLayoutHelpers';

export const AUTO_DRAFT_STORAGE_KEY = 'SATHVIKA_AUTO_DRAFT_V1';
export const STORAGE_KEY_MASTERS = SAVED_MASTERS_STORAGE_KEY || 'SATHVIKA_SAVED_MASTERS_V1';
export const STORAGE_KEY_ACTIVE_MASTER = 'SATHVIKA_ACTIVE_MASTER_ID_V1';

export function loadSavedMastersFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MASTERS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveSavedMastersToStorage(savedMasters) {
  try {
    localStorage.setItem(STORAGE_KEY_MASTERS, JSON.stringify(savedMasters));
  } catch {}
}

export function loadAutoDraftFromStorage() {
  try {
    const rawDraft = localStorage.getItem(AUTO_DRAFT_STORAGE_KEY);
    if (!rawDraft) return null;
    const parsed = JSON.parse(rawDraft);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAutoDraftToStorage(draftPayload) {
  try {
    localStorage.setItem(
      AUTO_DRAFT_STORAGE_KEY,
      JSON.stringify({
        ...draftPayload,
        savedAt: Date.now()
      })
    );
  } catch {}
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
  return {
    ...draft,
    savedMasters,
    activeMasterId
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
  saveAutoDraftToStorage({
    activeMode: state.activeMode,
    topTabMode: state.topTabMode,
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
