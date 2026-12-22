import { API_BASE, API_ORIGIN, request } from './httpClient';

/**
 * Resolves the WebSocket URL for the UnarHire live voice relay endpoint.
 */
export function buildUnarHireWsUrl(interviewId, wsTicket) {
  const path = `/api/hire/ws/${encodeURIComponent(interviewId)}?ticket=${encodeURIComponent(wsTicket || '')}`;

  if (API_ORIGIN) {
    const parsed = new URL(API_ORIGIN);
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${parsed.host}${path}`;
  }

  if (typeof window !== 'undefined') {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${window.location.host}${path}`;
  }

  return path;
}

export const hireApi = {
  async getConfig() {
    return request('/hire/config');
  },

  async updateAdminConfig(dto) {
    return request('/hire/admin/config', {
      method: 'PUT',
      body: JSON.stringify(dto),
    });
  },

  async getHub() {
    return request('/hire/hub');
  },

  async startInterview(courseId, language = 'ka', options = {}) {
    return request('/hire/interviews/start', {
      method: 'POST',
      body: JSON.stringify({
        courseId,
        language,
        isPracticeMode: Boolean(options.isPracticeMode),
        interviewerStyle: options.interviewerStyle || 'mentor',
      }),
    });
  },

  async completeInterview(interviewId) {
    return request(`/hire/interviews/${encodeURIComponent(interviewId)}/complete`, {
      method: 'POST',
    });
  },

  async getInterviewDetail(interviewId) {
    return request(`/hire/interviews/${encodeURIComponent(interviewId)}`);
  },

  async getMyPass() {
    return request('/hire/pass/me');
  },

  async getMatchingVacancies() {
    return request('/hire/pass/matching-vacancies');
  },

  async updatePassOptIn(dto) {
    return request('/hire/pass/opt-in', {
      method: 'PUT',
      body: JSON.stringify(dto),
    });
  },

  async savePassCv(formData) {
    return request('/hire/pass/cv', {
      method: 'POST',
      body: formData,
    });
  },

  async getPublicPass(slug) {
    return request(`/hire/pass/${encodeURIComponent(slug)}`);
  },

  async getAdminCandidates({ courseId, minScore, level, onlyOptIn, search } = {}) {
    const params = new URLSearchParams();
    if (courseId) params.set('courseId', courseId);
    if (minScore) params.set('minScore', String(minScore));
    if (level) params.set('level', level);
    if (typeof onlyOptIn === 'boolean') params.set('onlyOptIn', String(onlyOptIn));
    if (search) params.set('search', search);
    const qs = params.toString();
    return request(`/hire/admin/candidates${qs ? `?${qs}` : ''}`);
  },

  async getAdminVacancies() {
    return request('/hire/admin/vacancies');
  },

  async createAdminVacancy(dto) {
    return request('/hire/admin/vacancies', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  async updateAdminVacancy(vacancyId, dto) {
    return request(`/hire/admin/vacancies/${encodeURIComponent(vacancyId)}`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    });
  },

  async deleteAdminVacancy(vacancyId) {
    return request(`/hire/admin/vacancies/${encodeURIComponent(vacancyId)}`, {
      method: 'DELETE',
    });
  },

  async getRankedCandidatesForVacancy(vacancyId, { onlyWithCv = false, onlyOptIn = false } = {}) {
    const params = new URLSearchParams();
    if (onlyWithCv) params.set('onlyWithCv', 'true');
    if (onlyOptIn) params.set('onlyOptIn', 'true');
    const qs = params.toString();
    return request(
      `/hire/admin/vacancies/${encodeURIComponent(vacancyId)}/ranked-candidates${qs ? `?${qs}` : ''}`,
    );
  },

  buildWsUrl: buildUnarHireWsUrl,
  apiBase: API_BASE,
};

export default hireApi;
