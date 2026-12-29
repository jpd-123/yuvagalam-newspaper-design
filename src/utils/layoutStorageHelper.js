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
