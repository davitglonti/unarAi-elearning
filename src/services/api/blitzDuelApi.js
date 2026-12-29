import { request } from './httpClient';

export const blitzDuelApi = {
  create: (durationMinutes = 3, category = null) =>
    request('/games/duel', {
      method: 'POST',
      body: JSON.stringify({ durationMinutes, category }),
    }),
  get: (code) =>
    request(`/games/duel/${encodeURIComponent(String(code || '').trim().toUpperCase())}`),
  join: (code) =>
    request(`/games/duel/${encodeURIComponent(String(code || '').trim().toUpperCase())}/join`, {
      method: 'POST',
    }),
  answer: (code, questionId, selectedIndex) =>
    request(`/games/duel/${encodeURIComponent(String(code || '').trim().toUpperCase())}/answer`, {
      method: 'POST',
      body: JSON.stringify({ questionId, selectedIndex }),
    }),
};
