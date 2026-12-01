// Keeps the instructor logged in on this browser (all tabs, and across reloads)
// for a while after entering the admin password.

const KEY = 'tp-admin-session';
const LIFETIME_MS = 12 * 60 * 60 * 1000;

export const hasAdminSession = (): boolean => {
  try {
    const until = Number(localStorage.getItem(KEY));
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
};

export const startAdminSession = () => {
  try { localStorage.setItem(KEY, String(Date.now() + LIFETIME_MS)); } catch { /* storage blocked */ }
};

export const endAdminSession = () => {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
};
