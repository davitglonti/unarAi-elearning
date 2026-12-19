import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  resolveBackendUrl,
  getCertificateDownloadUrl,
  getOrCreateDeviceId,
  request,
} from '../httpClient';

describe('httpClient', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('resolves relative and absolute backend URLs', () => {
    expect(resolveBackendUrl('')).toBe('');
    expect(resolveBackendUrl('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png');
    expect(resolveBackendUrl('uploads/a.png')).toBe('/uploads/a.png');
    expect(resolveBackendUrl('/uploads/a.png')).toBe('/uploads/a.png');
    expect(getCertificateDownloadUrl('CERT 01')).toBe('/api/certificates/CERT%2001/download');
  });

  it('persists a device ID in localStorage', () => {
    const first = getOrCreateDeviceId();
    const second = getOrCreateDeviceId();
    expect(first).toBeTruthy();
    expect(second).toBe(first);
  });

  it('injects Authorization and X-Device-Id headers and parses JSON response', async () => {
    localStorage.setItem('unarai_token', 'jwt-token-123');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true }),
    });

    const data = await request('/courses');
    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/courses',
      expect.objectContaining({
        credentials: 'include',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer jwt-token-123',
          'X-Device-Id': expect.any(String),
        }),
      })
    );
  });

  it('omits Content-Type header when sending FormData and handles 204 responses', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 204,
      text: async () => '',
    });

    const fd = new FormData();
    fd.append('file', new Blob(['hello']), 'cv.pdf');
    const res = await request('/hire/pass/cv', { method: 'POST', body: fd });
    expect(res).toBeNull();

    const passedHeaders = fetchMock.mock.calls[0][1].headers;
    expect(passedHeaders['Content-Type']).toBeUndefined();
  });

  it('clears session and dispatches unarai-auth-changed on 401 for protected endpoints', async () => {
    localStorage.setItem('unarai_token', 'expired-jwt');
    localStorage.setItem('unarai_user', JSON.stringify({ id: '1' }));
    const authChangedSpy = vi.fn();
    window.addEventListener('unarai-auth-changed', authChangedSpy);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Unauthorized' }),
    });

    await expect(request('/users/me')).rejects.toThrow('Unauthorized');
    expect(localStorage.getItem('unarai_token')).toBeNull();
    expect(localStorage.getItem('unarai_user')).toBeNull();
    expect(authChangedSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('unarai-auth-changed', authChangedSpy);
  });

  it('does NOT wipe session on 401 from /auth/login', async () => {
    localStorage.setItem('unarai_token', 'existing-jwt');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Invalid credentials' }),
    });

    await expect(request('/auth/login', { method: 'POST' })).rejects.toThrow('Invalid credentials');
    expect(localStorage.getItem('unarai_token')).toBe('existing-jwt');
  });
});
