import { request } from './httpClient';

export const tracksApi = {
  getAll: () => request('/tracks'),
  getMy: () => request('/tracks/my'),
  getBySlug: (slug) => request(`/tracks/${encodeURIComponent(slug)}`),
  start: (trackId) => request(`/tracks/${trackId}/start`, { method: 'POST' }),
  submitCapstone: (trackId, dto) =>
    request(`/tracks/${trackId}/capstone`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  claimCertificate: (trackId) =>
    request(`/tracks/${trackId}/claim-certificate`, { method: 'POST' }),
  verifyCertificate: (identifier) =>
    request(`/tracks/certificates/verify/${encodeURIComponent(identifier)}`),

  // Admin endpoints
  getAdminTracks: () => request('/tracks/admin'),
  createAdminTrack: (dto) =>
    request('/tracks/admin', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  updateAdminTrack: (trackId, dto) =>
    request(`/tracks/admin/${trackId}`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),
  deleteAdminTrack: (trackId) =>
    request(`/tracks/admin/${trackId}`, { method: 'DELETE' }),
  getAdminCapstones: () => request('/tracks/admin/capstones'),
  reviewCapstone: (submissionId, dto) =>
    request(`/tracks/admin/capstones/${submissionId}/review`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
};

export default tracksApi;
