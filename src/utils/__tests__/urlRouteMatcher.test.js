import { describe, it, expect } from 'vitest';
import { resolveStaticOrParamRoute } from '../urlRouteMatcher';

describe('resolveStaticOrParamRoute', () => {
  it('resolves guarded dashboard, galaxy, and admin routes', () => {
    expect(resolveStaticOrParamRoute('/dashboard')).toEqual({ type: 'guarded', page: 'dashboard' });
    expect(resolveStaticOrParamRoute('/my-courses')).toEqual({ type: 'guarded', page: 'dashboard' });
    expect(resolveStaticOrParamRoute('/galaxy')).toEqual({ type: 'guarded', page: 'knowledge-galaxy' });
    expect(resolveStaticOrParamRoute('/admin/users')).toEqual({ type: 'guarded', page: 'admin-dashboard' });
  });

  it('resolves public catalog and policy routes', () => {
    expect(resolveStaticOrParamRoute('/')).toEqual({ type: 'public', page: 'home' });
    expect(resolveStaticOrParamRoute('/courses')).toEqual({ type: 'public', page: 'courses' });
    expect(resolveStaticOrParamRoute('/privacy-policy')).toEqual({ type: 'public', page: 'privacy-policy' });
    expect(resolveStaticOrParamRoute('/delete-account')).toEqual({ type: 'public', page: 'delete-account' });
  });

  it('resolves parameterized track, pass, certificate, and instructor routes', () => {
    expect(resolveStaticOrParamRoute('/tracks/frontend-pro')).toEqual({
      type: 'track-detail',
      slug: 'frontend-pro',
    });
    expect(resolveStaticOrParamRoute('/pass/nino-beridze')).toEqual({
      type: 'pass-public',
      slug: 'nino-beridze',
    });
    expect(resolveStaticOrParamRoute('/verify/certificate/CERT-123')).toEqual({
      type: 'certificate-detail',
      identifier: 'CERT-123',
    });
    expect(resolveStaticOrParamRoute('/instructor/davit')).toEqual({
      type: 'instructor-profile',
      rawInstructor: 'davit',
    });
  });

  it('returns not-found for unknown paths', () => {
    expect(resolveStaticOrParamRoute('/some/unknown/page')).toEqual({
      type: 'public',
      page: 'not-found',
    });
  });
});
