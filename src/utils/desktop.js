/**
 * Desktop runtime detection & routing helpers for UnarAi Windows Desktop (Electron).
 * Safe no-op in regular web browsers (always returns false).
 */

export function isDesktopApp() {
  return typeof window !== 'undefined' && Boolean(window.unaraiDesktop?.isDesktop);
}

export function getDesktopBridge() {
  if (!isDesktopApp()) return null;
  return window.unaraiDesktop;
}

/**
 * Marketing / public-web-only pages that do not belong in the focused Desktop App.
 * When accessed in Desktop mode, users are redirected to their workspace or login.
 */
export const DESKTOP_WEB_ONLY_PAGES = new Set([
  'home',
  'blog',
  'blog-detail',
  'partners',
  'business',
  'corporate-inquiry',
  'faq',
  'unarhire-info',
  'refund-policy',
  'privacy-policy',
  'terms',
]);

/**
 * Returns the ideal landing page in Desktop App Mode based on authentication & role.
 */
export function getDesktopDefaultPage(user) {
  if (!user) return 'login';
  if (user.role === 'Admin') return 'admin-dashboard';
  if (user.role === 'Instructor') return 'instructor-dashboard';
  return 'dashboard';
}

export function openDesktopExternal(url) {
  const bridge = getDesktopBridge();
  if (bridge?.openExternal) {
    return bridge.openExternal(url);
  }
  window.open(url, '_blank', 'noopener,noreferrer');
  return Promise.resolve();
}
