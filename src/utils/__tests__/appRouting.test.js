import { describe, it, expect, beforeEach } from 'vitest';
import {
  resolveInitialPageHint,
  slugify,
  getPathForPage,
  resolveAuthorizedRoute,
} from '../appRouting';

describe('appRouting', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('resolves public and feature routes accurately', () => {
    const cases = [
      ['/', 'home'],
      ['/courses', 'courses'],
      ['/courses/react-basics', 'course-detail'],
      ['/tracks', 'tracks'],
      ['/tracks/frontend-developer', 'track-detail'],
      ['/hire', 'hire'],
      ['/cv', 'cv'],
      ['/certificates/UNARAI-2026-001', 'certificate-detail'],
      ['/verify/certificate/UNARAI-2026-001', 'certificate-detail'],
      ['/admin/users', 'admin-dashboard'],
      ['/does-not-exist-xyz', 'not-found'],
    ];

    for (const [path, expected] of cases) {
      window.history.replaceState({}, '', path);
      expect(resolveInitialPageHint()).toBe(expected);
    }
  });

  it('slugifies Latin and Georgian titles and falls back to ID', () => {
    expect(slugify('React & TypeScript 101')).toBe('react-typescript-101');
    expect(slugify('ვებ დეველოპმენტი 2026')).toBe('ვებ-დეველოპმენტი-2026');
    expect(slugify('!!!', '12345678-aaaa-bbbb-cccc-1234567890ab')).toBe('12345678');
    expect(slugify('', '')).toBe('course');
  });

  it('builds canonical paths for pages', () => {
    expect(getPathForPage('tracks')).toBe('/tracks');
    expect(getPathForPage('track-detail', { slug: 'junior-frontend' })).toBe('/tracks/junior-frontend');
    expect(getPathForPage('course-detail', { title: 'UI UX Basics' })).toBe('/courses/ui-ux-basics');
    expect(getPathForPage('course-player', null, { slug: 'react-pro' })).toBe('/learn/react-pro');
    expect(getPathForPage('invite', null, null, null, 'tok 123')).toBe('/invite?token=tok%20123');
    expect(getPathForPage('certificate-detail', { certificateNumber: 'CERT-42' })).toBe('/certificates/CERT-42');
  });

  it('enforces authentication and role-based route guards', () => {
    // Unauthenticated user redirected to login
    const guestDash = resolveAuthorizedRoute('dashboard', null);
    expect(guestDash.allowed).toBe(false);
    expect(guestDash.page).toBe('login');

    const guestHire = resolveAuthorizedRoute('hire', null);
    expect(guestHire.allowed).toBe(false);
    expect(guestHire.page).toBe('login');

    // Student cannot enter instructor, admin, or company dashboards
    const student = { id: 'u1', role: 'Student', isOrgAdmin: false };
    expect(resolveAuthorizedRoute('dashboard', student).allowed).toBe(true);
    expect(resolveAuthorizedRoute('instructor-dashboard', student)).toMatchObject({
      allowed: false,
      page: 'dashboard',
    });
    expect(resolveAuthorizedRoute('admin-dashboard', student)).toMatchObject({
      allowed: false,
      page: 'dashboard',
    });
    expect(resolveAuthorizedRoute('company-dashboard', student)).toMatchObject({
      allowed: false,
      page: 'dashboard',
    });

    // Instructor can enter instructor-dashboard, but not admin-dashboard
    const instructor = { id: 'u2', role: 'Instructor', isOrgAdmin: false };
    expect(resolveAuthorizedRoute('instructor-dashboard', instructor).allowed).toBe(true);
    expect(resolveAuthorizedRoute('admin-dashboard', instructor)).toMatchObject({
      allowed: false,
      page: 'instructor-dashboard',
    });

    // Admin and OrgAdmin access
    const admin = { id: 'u3', role: 'Admin', isOrgAdmin: false };
    expect(resolveAuthorizedRoute('admin-dashboard', admin).allowed).toBe(true);
    expect(resolveAuthorizedRoute('instructor-dashboard', admin).allowed).toBe(true);

    const orgAdmin = { id: 'u4', role: 'Student', isOrgAdmin: true };
    expect(resolveAuthorizedRoute('company-dashboard', orgAdmin).allowed).toBe(true);
  });
});
