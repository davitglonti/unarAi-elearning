import { request } from './httpClient';

export const studyPartyApi = {
  getQuota: () => request('/study-party/quota'),
  createRoom: (courseId, lessonId) =>
    request('/study-party/rooms', {
      method: 'POST',
      body: JSON.stringify({ courseId, lessonId }),
    }),
  joinOrGetRoom: (code) =>
    request(`/study-party/rooms/${encodeURIComponent(String(code || '').trim().toUpperCase())}`),
  getRoomPlayback: (code) =>
    request(`/study-party/rooms/${encodeURIComponent(String(code || '').trim().toUpperCase())}/playback`),
  syncPlayback: (code, payload) =>
    request(`/study-party/rooms/${encodeURIComponent(String(code || '').trim().toUpperCase())}/sync`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  sendChat: (code, content, videoTimestampSeconds = null) =>
    request(`/study-party/rooms/${encodeURIComponent(String(code || '').trim().toUpperCase())}/chat`, {
      method: 'POST',
      body: JSON.stringify({ content, videoTimestampSeconds }),
    }),
  askAi: (code, prompt, videoTimestampSeconds = null) =>
    request(`/study-party/rooms/${encodeURIComponent(String(code || '').trim().toUpperCase())}/ai`, {
      method: 'POST',
      body: JSON.stringify({ prompt, videoTimestampSeconds }),
    }),
  sendReaction: (code, emoji) =>
    request(`/study-party/rooms/${encodeURIComponent(String(code || '').trim().toUpperCase())}/reaction`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    }),
  closeRoom: (code) =>
    request(`/study-party/rooms/${encodeURIComponent(String(code || '').trim().toUpperCase())}/close`, {
      method: 'POST',
    }),
};
