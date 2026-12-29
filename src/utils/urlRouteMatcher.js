import { findBlogPostBySlug } from '../data/blogPosts';

/**
 * Pure URL-to-route resolver for standard UnarAi web SPA routes.
 * Keeps App.jsx concise and allows unit testing all URL mappings.
 */
export function resolveStaticOrParamRoute(cleanPath) {
  if (
    cleanPath === '/instructor' ||
    cleanPath.startsWith('/instructor/studio') ||
    cleanPath.startsWith('/instructor/courses')
  ) {
    return { type: 'guarded', page: 'instructor-dashboard' };
  }
  if (cleanPath.startsWith('/instructor/')) {
    const rawInstructor = decodeURIComponent(cleanPath.replace('/instructor/', '').replace(/\/$/, ''));
    return { type: 'instructor-profile', rawInstructor };
  }
  if (cleanPath.startsWith('/instructor')) {
    return { type: 'guarded', page: 'instructor-dashboard' };
  }

  const guardedMap = {
    '/my-courses': 'dashboard',
    '/dashboard': 'dashboard',
    '/achievements': 'achievements',
    '/galaxy': 'knowledge-galaxy',
    '/knowledge-galaxy': 'knowledge-galaxy',
    '/offline-downloads': 'offline-downloads',
    '/settings': 'settings',
  };
  if (guardedMap[cleanPath]) {
    return { type: 'guarded', page: guardedMap[cleanPath] };
  }

  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return { type: 'guarded', page: 'admin-dashboard' };
  }
  if (cleanPath === '/hire' || cleanPath.startsWith('/hire/')) {
    return { type: 'guarded', page: 'hire' };
  }
  if (cleanPath === '/cv' || cleanPath.startsWith('/cv/')) {
    return { type: 'guarded', page: 'cv' };
  }

  const publicMap = {
    '/courses': 'courses',
    '/membership': 'membership',
    '/partners': 'partners',
    '/business': 'business',
    '/download': 'download',
    '/downloads': 'download',
    '/corporate-inquiry': 'corporate-inquiry',
    '/corporateinquiry': 'corporate-inquiry',
    '/enterprise': 'corporate-inquiry',
    '/blog': 'blog',
    '/checkout': 'checkout',
    '/faq': 'faq',
    '/refund-policy': 'refund-policy',
    '/privacy-policy': 'privacy-policy',
    '/delete-account': 'delete-account',
    '/terms': 'terms',
    '/tracks': 'tracks',
    '/': 'home',
    '': 'home',
  };
  if (Object.prototype.hasOwnProperty.call(publicMap, cleanPath)) {
    return { type: 'public', page: publicMap[cleanPath] };
  }

  if (cleanPath === '/unarhire' || cleanPath.startsWith('/unarhire/')) {
    return { type: 'public', page: 'unarhire-info' };
  }

  if (cleanPath.startsWith('/blog/')) {
    const rawSlug = decodeURIComponent(cleanPath.replace('/blog/', '').replace(/\/$/, ''));
    const staticMatch = findBlogPostBySlug(rawSlug);
    const post = staticMatch?.slug === rawSlug ? staticMatch : { slug: rawSlug };
    return { type: 'blog-detail', post };
  }

  if (cleanPath.startsWith('/tracks/')) {
    const parts = cleanPath.split('/').filter(Boolean);
    const slug = decodeURIComponent(parts[parts.length - 1] || '');
    return { type: 'track-detail', slug };
  }

  if (cleanPath.startsWith('/pass/')) {
    const parts = cleanPath.split('/').filter(Boolean);
    const slug = decodeURIComponent(parts[parts.length - 1] || '');
    return { type: 'pass-public', slug };
  }

  if (
    cleanPath.startsWith('/certificates/') ||
    cleanPath.startsWith('/verify/certificate/') ||
    cleanPath.startsWith('/certificate/')
  ) {
    const parts = cleanPath.split('/').filter(Boolean);
    const identifier = decodeURIComponent(parts[parts.length - 1] || '');
    return { type: 'certificate-detail', identifier };
  }

  return { type: 'public', page: 'not-found' };
}
