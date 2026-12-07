/**
 * Single source of truth for the light/dark preference.
 *
 * The user portal (SettingsContext) and the admin portal (ThemeContext) used to
 * keep separate state and separate localStorage keys, which made the two
 * portals disagree about the current theme. Both providers now read and write
 * through this tiny store, so toggling the theme in one portal immediately
 * updates the other and every page renders with the same finish.
 */

const STORAGE_KEY = 'cm_darkMode';
const LEGACY_ADMIN_KEY = 'campusMatrix_theme';
const listeners = new Set();

const safeGet = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSet = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Storage can be blocked in private mode — the in-memory state still works. */
  }
};

export const getStoredDarkMode = () => {
  const raw = safeGet(STORAGE_KEY);
  if (raw === 'true') return true;
  if (raw === 'false') return false;

  // Migrate the old admin-only key once so returning admins keep their choice.
  return safeGet(LEGACY_ADMIN_KEY) === 'dark';
};

export const setStoredDarkMode = (value) => {
  const next = Boolean(value);
  safeSet(STORAGE_KEY, JSON.stringify(next));
  // Keep the legacy key in sync for any older code paths.
  safeSet(LEGACY_ADMIN_KEY, next ? 'dark' : 'light');
  listeners.forEach((listener) => listener(next));
  return next;
};

export const subscribeTheme = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Keep multiple browser tabs in sync as well.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      const next = event.newValue === 'true';
      listeners.forEach((listener) => listener(next));
    }
  });
}
