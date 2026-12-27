import { request } from './httpClient';
import { withAchievementCheck } from '../../utils/achievementEvents';

export const enrollmentsApi = {
  async getMyCourses() {
    return request('/my-courses');
  },

  async enroll(courseId) {
    return withAchievementCheck(
      request(`/courses/${courseId}/enroll`, {
        method: 'POST',
      })
    );
  },
};

export const learningApi = {
  async getContent(courseId) {
    return request(`/courses/${courseId}/learn`);
  },

  async completeLesson(lessonId, lastWatchedPositionSeconds = 0, markAsComplete = true) {
    const req = request(`/lessons/${lessonId}/complete`, {
      method: 'POST',
      body: JSON.stringify({
        lastWatchedPositionSeconds,
        markAsComplete,
      }),
    });
    return markAsComplete ? withAchievementCheck(req) : req;
  },

  async recordWatchTime(courseId, lessonId, watchedSeconds, options = {}, currentPositionSeconds = null) {
    const payload = {
      courseId,
      lessonId,
      watchedSeconds,
    };
    if (typeof currentPositionSeconds === 'number' && Number.isFinite(currentPositionSeconds) && currentPositionSeconds >= 0) {
      payload.currentPositionSeconds = Math.floor(currentPositionSeconds);
    }
    const req = request('/learning/watch-time', {
      method: 'POST',
      body: JSON.stringify(payload),
      ...options,
    });
    return options?.keepalive ? req : withAchievementCheck(req);
  },

  async getStudentWatchStats() {
    return request('/learning/student-stats');
  },

  async getLessonNotes(lessonId) {
    return request(`/lessons/${lessonId}/notes`);
  },

  async addLessonNote(lessonId, videoTimestampSeconds, content) {
    return withAchievementCheck(
      request(`/lessons/${lessonId}/notes`, {
        method: 'POST',
        body: JSON.stringify({
          videoTimestampSeconds: Math.max(0, Math.floor(videoTimestampSeconds || 0)),
          content,
        }),
      })
    );
  },

  async deleteLessonNote(lessonId, noteId) {
    return request(`/lessons/${lessonId}/notes/${noteId}`, {
      method: 'DELETE',
    });
  },

  async getLessonQuestions(lessonId) {
    return request(`/lessons/${lessonId}/questions`);
  },

  async addLessonQuestion(lessonId, { videoTimestampSeconds = null, content }) {
    return request(`/lessons/${lessonId}/questions`, {
      method: 'POST',
      body: JSON.stringify({
        videoTimestampSeconds:
          videoTimestampSeconds !== null && videoTimestampSeconds !== undefined
            ? Math.max(0, Math.floor(videoTimestampSeconds))
            : null,
        content,
      }),
    });
  },

  async updateLessonQuestion(lessonId, questionId, content) {
    return request(`/lessons/${lessonId}/questions/${questionId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  },

  async deleteLessonQuestion(lessonId, questionId) {
    return request(`/lessons/${lessonId}/questions/${questionId}`, {
      method: 'DELETE',
    });
  },

  async getLessonRating(lessonId) {
    return request(`/lessons/${lessonId}/rating`);
  },

  async rateLesson(lessonId, { rating, comment } = {}) {
    return withAchievementCheck(
      request(`/lessons/${lessonId}/rating`, {
        method: 'PUT',
        body: JSON.stringify({
          rating,
          ...(comment !== undefined ? { comment } : {}),
        }),
      })
    );
  },

  async heartbeatPlaybackSession({ sessionId, mountId = null, courseId = null, lessonId = null, forceTakeover = false } = {}) {
    return request('/videos/playback-session/heartbeat', {
      method: 'POST',
      body: JSON.stringify({
        sessionId,
        mountId,
        courseId,
        lessonId,
        forceTakeover,
      }),
    });
  },

  async releasePlaybackSession({ sessionId, mountId = null } = {}, options = {}) {
    return request('/videos/playback-session/release', {
      method: 'POST',
      body: JSON.stringify({
        sessionId,
        mountId,
      }),
      ...options,
    });
  },

  async getPlaybackSyncState() {
    return request('/videos/playback-session/state');
  },

  async syncPlaybackState(payload) {
    return request('/videos/playback-session/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendRemotePlaybackCommand(payload) {
    return request('/videos/playback-session/command', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async requestPlaybackHandoff(payload) {
    return request('/videos/playback-session/handoff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendSnippetToPc(payload) {
    return request('/videos/playback-session/snippet', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getKnowledgeGalaxy() {
    return request('/learning/knowledge-galaxy');
  },

  async submitKnowledgeGalaxyRescue(payload) {
    return withAchievementCheck(
      request('/learning/knowledge-galaxy/rescue', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    );
  },

  async recordConfusionEvents(lessonId, events) {
    if (!lessonId || !Array.isArray(events) || events.length === 0) return null;
    return request(`/lessons/${lessonId}/confusion/events`, {
      method: 'POST',
      body: JSON.stringify({ events }),
    });
  },

  async getLessonConfusion(lessonId) {
    if (!lessonId) return null;
    return request(`/lessons/${lessonId}/confusion`);
  },

  async getCourseConfusion(courseId) {
    if (!courseId) return [];
    return request(`/courses/${courseId}/confusion`);
  },
};

export const quizzesApi = {
  async getByLesson(lessonId) {
    return request(`/quizzes/lesson/${lessonId}`);
  },

  async startSession(quizId, durationMinutes = null) {
    return request(`/quizzes/${quizId}/session/start`, {
      method: 'POST',
      body: JSON.stringify(durationMinutes ? { durationMinutes } : {}),
    });
  },

  async saveSessionProgress(quizId, { answers = {}, currentQuestionIndex = 0, strikeCount = 0 } = {}) {
    return request(`/quizzes/${quizId}/session/progress`, {
      method: 'PUT',
      body: JSON.stringify({
        answers,
        currentQuestionIndex,
        strikeCount,
      }),
    });
  },

  async submit(quizId, answers, { isTimedOut = false, strikeCount = 0 } = {}) {
    return withAchievementCheck(
      request(`/quizzes/${quizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers, isTimedOut, strikeCount }),
      })
    );
  },
};
