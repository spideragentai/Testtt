import type { KeyStorageMode } from '../types';

const KEY_STORAGE_ID = 'gemini_api_app_key_v1';
const STORAGE_MODE_ID = 'gemini_api_app_key_mode_v1';

/**
 * Masks an API key so only a short prefix and suffix are displayed in UI.
 */
export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 6)}••••••••${trimmed.slice(-4)}`;
}

export function getKeyStorageMode(): KeyStorageMode {
  try {
    const mode = localStorage.getItem(STORAGE_MODE_ID);
    return mode === 'session' ? 'session' : 'local';
  } catch {
    return 'session';
  }
}

export function loadSavedApiKey(): string | null {
  try {
    const sessionKey = sessionStorage.getItem(KEY_STORAGE_ID);
    if (sessionKey && sessionKey.trim()) return sessionKey.trim();
    const localKey = localStorage.getItem(KEY_STORAGE_ID);
    if (localKey && localKey.trim()) return localKey.trim();
    return null;
  } catch {
    return null;
  }
}

export function saveApiKey(apiKey: string, mode: KeyStorageMode): void {
  const trimmed = apiKey.trim();
  try {
    localStorage.setItem(STORAGE_MODE_ID, mode);
    // Always clear both slots before writing to prevent stale duplicates
    sessionStorage.removeItem(KEY_STORAGE_ID);
    localStorage.removeItem(KEY_STORAGE_ID);
    if (mode === 'local') {
      localStorage.setItem(KEY_STORAGE_ID, trimmed);
    } else {
      sessionStorage.setItem(KEY_STORAGE_ID, trimmed);
    }
  } catch {
    // Fallback to session if localStorage is blocked
    try {
      sessionStorage.setItem(KEY_STORAGE_ID, trimmed);
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function clearSavedApiKey(): void {
  try {
    sessionStorage.removeItem(KEY_STORAGE_ID);
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(KEY_STORAGE_ID);
  } catch {
    // Ignore
  }
}
