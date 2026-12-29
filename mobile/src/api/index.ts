import {
  clearStoredSession,
  request,
  setStoredSession,
} from './httpClient';
import type {
  AiChatMessage,
  AiChatResponse,
  AuthResponse,
  BlitzQuestionsResponse,
  BlogLikesSummary,
  CareerTrackDetail,
  CareerTrackSummary,
  CertificateItem,
  ConfusionEventItem,
  CourseDetail,
  CourseItem,
  CourseLearn,
  CourseReview,
  DailyFlashcardsResponse,
  FlashcardItem,
  GameChampionEntry,
  GameLeaderboardResponse,
  GameSummaryResponse,
  GalaxyRescueResponse,
  InstructorPublicProfile,
  KnowledgeGalaxyData,
  LeaderboardGameType,
  LeaderboardPeriod,
  LessonAiAnalysis,
  LessonCheatSheet,
  LessonConfusionHeatmap,
  LessonNote,
  LessonQuestion,
  LessonStudyMaterials,
  MatchPairsResponse,
  MyCourse,
  NotificationListResponse,
  OrderChallengesResponse,
  PlaybackHandoffEvent,
  PlaybackRemoteCommand,
  PlaybackSnippetPayload,
  PlaybackSyncState,
  QuizDto,
  QuizSessionDto,
  QuizSubmitResult,
  StartGameAttemptResponse,
  StudentWatchStats,
  StudyPartyAiExchange,
  StudyPartyGuestQuota,
  StudyPartyMessage,
  StudyPartyRoom,
  StudyPartySyncState,
  SubmitGameScoreRequest,
  TwoFactorConfirmResponse,
  TwoFactorSetupResponse,
  UnarHireInterviewSummary,
  UpdateProfileRequest,
  UserProfile,
} from '../types/api';

export const authApi = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const result = await request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    });
    if (result.token && result.user) {
      await setStoredSession(result.token, JSON.stringify(result.user));
    }
    return result;
  },

  async register(fullName: string, email: string, password: string): Promise<AuthResponse> {
    const result = await request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role: 0,
      }),
    });
    if (result.token && result.user) {
      await setStoredSession(result.token, JSON.stringify(result.user));
    }
    return result;
  },

  async googleLogin(idToken: string): Promise<AuthResponse> {
    const result = await request<AuthResponse>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({
        idToken,
        role: 0, // Student
      }),
    });
    if (result.token && result.user) {
      await setStoredSession(result.token, JSON.stringify(result.user));
    }
    return result;
  },

  async verifyTwoFactorLogin(twoFactorToken: string, code: string): Promise<AuthResponse> {
    const result = await request<AuthResponse>('/auth/2fa/verify-login', {
      method: 'POST',
      body: JSON.stringify({
        twoFactorToken,
        code: code.trim(),
      }),
    });
    if (result.token && result.user) {
      await setStoredSession(result.token, JSON.stringify(result.user));
    }
    return result;
  },

  async restoreAccount(restoreToken: string): Promise<AuthResponse> {
    const result = await request<AuthResponse>('/auth/restore-account', {
      method: 'POST',
      body: JSON.stringify({ restoreToken }),
    });
    if (result.token && result.user) {
      await setStoredSession(result.token, JSON.stringify(result.user));
    }
    return result;
  },

  async setupTwoFactor(): Promise<TwoFactorSetupResponse> {
    return request<TwoFactorSetupResponse>('/auth/2fa/setup', { method: 'POST' });
  },

  async confirmTwoFactor(code: string): Promise<TwoFactorConfirmResponse> {
    return request<TwoFactorConfirmResponse>('/auth/2fa/confirm', {
      method: 'POST',
      body: JSON.stringify({ code: code.trim() }),
    });
  },

  async disableTwoFactor(code: string, password?: string): Promise<{ message?: string }> {
    return request<{ message?: string }>('/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({
        code: code.trim(),
        ...(password ? { password } : {}),
      }),
    });
  },

  async regenerateRecoveryCodes(code: string): Promise<{ recoveryCodes: string[] }> {
    return request<{ recoveryCodes: string[] }>('/auth/2fa/recovery-codes', {
      method: 'POST',
      body: JSON.stringify({ code: code.trim() }),
    });
  },

  async forgotPassword(email: string): Promise<{ message?: string }> {
    return request<{ message?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<{ message?: string }> {
    return request<{ message?: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: token.trim(), newPassword }),
    });
  },

  async getAuthConfig(): Promise<{
    googleClientId?: string;
    isGoogleAuthEnabled?: boolean;
  }> {
    return request('/auth/config');
  },

  async getMe(): Promise<UserProfile> {
    return request<UserProfile>('/users/profile');
  },

  async logout(): Promise<void> {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    } finally {
      await clearStoredSession();
    }
  },
};

export interface CourseFilterQuery {
  search?: string;
  category?: string;
  level?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  minRating?: number;
  duration?: string;
  popularOnly?: boolean;
  sortBy?: string;
  page?: number;
  pageSize?: number;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug?: string;
  coursesCount?: number | null;
}

export const coursesApi = {
  async getAll(params: CourseFilterQuery = {}): Promise<CourseItem[]> {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.category && params.category !== 'All') query.append('category', params.category);
    if (params.level) query.append('level', params.level);
    if (params.minPrice !== null && params.minPrice !== undefined && !Number.isNaN(params.minPrice)) {
      query.append('minPrice', String(params.minPrice));
    }
    if (params.maxPrice !== null && params.maxPrice !== undefined && !Number.isNaN(params.maxPrice)) {
      query.append('maxPrice', String(params.maxPrice));
    }
    if (params.minRating && params.minRating > 0) {
      query.append('minRating', String(params.minRating));
    }
    if (params.duration) query.append('duration', params.duration);
    if (params.popularOnly) query.append('popularOnly', 'true');
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.page) query.append('page', String(params.page));
    if (params.pageSize) query.append('pageSize', String(params.pageSize));
    const qs = query.toString();
    const res = await request<CourseItem[] | { items?: CourseItem[] }>(`/courses${qs ? `?${qs}` : ''}`);
    return Array.isArray(res) ? res : res?.items || [];
  },

  async getCategories(): Promise<CategoryItem[]> {
    const res = await request<CategoryItem[]>('/categories');
    return Array.isArray(res) ? res : [];
  },

  async getById(id: string): Promise<CourseDetail> {
    return request<CourseDetail>(`/courses/${encodeURIComponent(id)}`);
  },

  async getReviews(courseId: string): Promise<CourseReview[]> {
    const res = await request<CourseReview[] | { items?: CourseReview[] }>(
      `/courses/${encodeURIComponent(courseId)}/reviews`
    );
    return Array.isArray(res) ? res : res?.items || [];
  },

  async addReview(
    courseId: string,
    rating: number,
    comment: string
  ): Promise<CourseReview> {
    return request<CourseReview>(`/courses/${encodeURIComponent(courseId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment: comment.trim() }),
    });
  },
};

export const enrollmentsApi = {
  async getMyCourses(): Promise<MyCourse[]> {
    const res = await request<MyCourse[]>('/my-courses');
    return Array.isArray(res) ? res : [];
  },

  async enroll(courseId: string): Promise<unknown> {
    return request(`/courses/${encodeURIComponent(courseId)}/enroll`, {
      method: 'POST',
    });
  },
};

export const learningApi = {
  async getContent(courseId: string): Promise<CourseLearn> {
    return request<CourseLearn>(`/courses/${encodeURIComponent(courseId)}/learn`);
  },

  async completeLesson(
    lessonId: string,
    lastWatchedPositionSeconds = 0,
    markAsComplete = true
  ): Promise<unknown> {
    return request(`/lessons/${encodeURIComponent(lessonId)}/complete`, {
      method: 'POST',
      body: JSON.stringify({
        lastWatchedPositionSeconds: Math.max(0, Math.floor(lastWatchedPositionSeconds)),
        markAsComplete,
      }),
    });
  },

  async recordWatchTime(
    courseId: string,
    lessonId: string,
    watchedSeconds: number,
    currentPositionSeconds?: number,
    isBackgroundAudio = false
  ): Promise<unknown> {
    const payload: Record<string, unknown> = {
      courseId,
      lessonId,
      watchedSeconds: Math.max(1, Math.floor(watchedSeconds)),
      isBackgroundAudio,
    };
    if (typeof currentPositionSeconds === 'number' && Number.isFinite(currentPositionSeconds)) {
      payload.currentPositionSeconds = Math.max(0, Math.floor(currentPositionSeconds));
    }
    return request('/learning/watch-time', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getStudentWatchStats(): Promise<StudentWatchStats> {
    return request<StudentWatchStats>('/learning/student-stats');
  },

  async heartbeatPlaybackSession(payload: {
    sessionId: string;
    mountId?: string | null;
    courseId?: string | null;
    lessonId?: string | null;
    forceTakeover?: boolean;
  }): Promise<{ allowed: boolean; code?: string; message?: string }> {
    return request('/videos/playback-session/heartbeat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async releasePlaybackSession(payload: {
    sessionId: string;
    mountId?: string | null;
  }): Promise<void> {
    await request('/videos/playback-session/release', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getPlaybackSyncState(): Promise<PlaybackSyncState> {
    return request<PlaybackSyncState>('/videos/playback-session/state');
  },

  async syncPlaybackState(payload: {
    sessionId: string;
    deviceType: 'web' | 'mobile';
    deviceLabel?: string | null;
    courseId?: string | null;
    courseTitle?: string | null;
    lessonId?: string | null;
    lessonTitle?: string | null;
    positionSeconds: number;
    durationSeconds: number;
    isPlaying: boolean;
  }): Promise<PlaybackSyncState> {
    return request<PlaybackSyncState>('/videos/playback-session/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendRemotePlaybackCommand(command: PlaybackRemoteCommand): Promise<void> {
    await request('/videos/playback-session/command', {
      method: 'POST',
      body: JSON.stringify(command),
    });
  },

  async requestPlaybackHandoff(payload: {
    targetSessionId: string;
    targetDeviceType: 'web' | 'mobile';
    targetDeviceLabel?: string | null;
    courseId?: string | null;
    lessonId?: string | null;
    positionSeconds?: number;
  }): Promise<PlaybackHandoffEvent> {
    return request<PlaybackHandoffEvent>('/videos/playback-session/handoff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendSnippetToPc(payload: PlaybackSnippetPayload): Promise<void> {
    await request('/videos/playback-session/snippet', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getKnowledgeGalaxy(): Promise<KnowledgeGalaxyData> {
    return request<KnowledgeGalaxyData>('/learning/knowledge-galaxy');
  },

  async submitKnowledgeGalaxyRescue(payload: {
    courseId: string;
    sectionId: string;
    correctCount: number;
    totalCount: number;
  }): Promise<GalaxyRescueResponse> {
    return request<GalaxyRescueResponse>('/learning/knowledge-galaxy/rescue', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async recordConfusionEvents(lessonId: string, events: ConfusionEventItem[]): Promise<void> {
    if (!lessonId || events.length === 0) return;
    await request(`/lessons/${encodeURIComponent(lessonId)}/confusion/events`, {
      method: 'POST',
      body: JSON.stringify({ events }),
    });
  },

  async getLessonConfusion(lessonId: string): Promise<LessonConfusionHeatmap | null> {
    if (!lessonId) return null;
    try {
      return await request<LessonConfusionHeatmap>(
        `/lessons/${encodeURIComponent(lessonId)}/confusion`
      );
    } catch {
      return null;
    }
  },

  async getLessonNotes(lessonId: string): Promise<LessonNote[]> {
    const res = await request<LessonNote[]>(`/lessons/${encodeURIComponent(lessonId)}/notes`);
    return Array.isArray(res) ? res : [];
  },

  async addLessonNote(
    lessonId: string,
    videoTimestampSeconds: number,
    content: string
  ): Promise<LessonNote> {
    return request<LessonNote>(`/lessons/${encodeURIComponent(lessonId)}/notes`, {
      method: 'POST',
      body: JSON.stringify({
        videoTimestampSeconds: Math.max(0, Math.floor(videoTimestampSeconds || 0)),
        content,
      }),
    });
  },

  async deleteLessonNote(lessonId: string, noteId: string): Promise<void> {
    await request(
      `/lessons/${encodeURIComponent(lessonId)}/notes/${encodeURIComponent(noteId)}`,
      { method: 'DELETE' }
    );
  },

  async getLessonQuestions(lessonId: string): Promise<LessonQuestion[]> {
    const res = await request<LessonQuestion[]>(
      `/lessons/${encodeURIComponent(lessonId)}/questions`
    );
    return Array.isArray(res) ? res : [];
  },

  async addLessonQuestion(
    lessonId: string,
    content: string,
    videoTimestampSeconds: number | null = null
  ): Promise<LessonQuestion> {
    return request<LessonQuestion>(`/lessons/${encodeURIComponent(lessonId)}/questions`, {
      method: 'POST',
      body: JSON.stringify({
        content,
        videoTimestampSeconds:
          videoTimestampSeconds !== null ? Math.max(0, Math.floor(videoTimestampSeconds)) : null,
      }),
    });
  },

  async rateLesson(lessonId: string, rating: number, comment?: string): Promise<unknown> {
    return request(`/lessons/${encodeURIComponent(lessonId)}/rating`, {
      method: 'PUT',
      body: JSON.stringify({
        rating,
        ...(comment !== undefined ? { comment } : {}),
      }),
    });
  },
};

export const quizzesApi = {
  async getByLesson(lessonId: string): Promise<QuizDto | null> {
    try {
      return await request<QuizDto>(`/quizzes/lesson/${encodeURIComponent(lessonId)}`);
    } catch {
      return null;
    }
  },

  async startSession(quizId: string): Promise<QuizSessionDto> {
    return request<QuizSessionDto>(`/quizzes/${encodeURIComponent(quizId)}/session/start`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async saveSessionProgress(
    quizId: string,
    payload: {
      answers: Record<string, string>;
      currentQuestionIndex: number;
      strikeCount: number;
    }
  ): Promise<QuizSessionDto> {
    return request<QuizSessionDto>(`/quizzes/${encodeURIComponent(quizId)}/session/progress`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async submit(
    quizId: string,
    answers: Record<string, string>,
    options?: { isTimedOut?: boolean; strikeCount?: number }
  ): Promise<QuizSubmitResult> {
    return request<QuizSubmitResult>(`/quizzes/${encodeURIComponent(quizId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({
        answers,
        isTimedOut: Boolean(options?.isTimedOut),
        strikeCount: options?.strikeCount ?? 0,
      }),
    });
  },
};

export const aiApi = {
  async chat(
    courseId: string | null,
    lessonId: string | null,
    message: string,
    history: AiChatMessage[] = []
  ): Promise<AiChatResponse> {
    return request<AiChatResponse>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        courseId,
        lessonId,
        message,
        history: history.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          text: m.content,
        })),
      }),
    });
  },

  async getLessonAnalysis(lessonId: string): Promise<LessonAiAnalysis> {
    return request<LessonAiAnalysis>(
      `/ai/lessons/${encodeURIComponent(lessonId)}/analysis`
    );
  },

  async getLessonStudyMaterials(lessonId: string): Promise<LessonStudyMaterials> {
    return request<LessonStudyMaterials>(
      `/ai/lessons/${encodeURIComponent(lessonId)}/study-materials`
    );
  },

  async getLessonCheatSheet(lessonId: string): Promise<LessonCheatSheet> {
    return request<LessonCheatSheet>(
      `/ai/lessons/${encodeURIComponent(lessonId)}/cheat-sheet`
    );
  },

  async getLessonFlashcards(lessonId: string): Promise<FlashcardItem[]> {
    const res = await request<FlashcardItem[] | { flashcards?: FlashcardItem[] }>(
      `/ai/lessons/${encodeURIComponent(lessonId)}/flashcards`
    );
    return Array.isArray(res) ? res : res?.flashcards || [];
  },

  async generateLessonFlashcards(lessonId: string): Promise<FlashcardItem[]> {
    const res = await request<FlashcardItem[] | { flashcards?: FlashcardItem[] }>(
      `/ai/lessons/${encodeURIComponent(lessonId)}/flashcards/generate`,
      { method: 'POST' }
    );
    return Array.isArray(res) ? res : res?.flashcards || [];
  },

  async getDueFlashcards(limit = 10): Promise<DailyFlashcardsResponse> {
    return request<DailyFlashcardsResponse>(
      `/ai/flashcards/due?limit=${encodeURIComponent(limit)}`
    );
  },

  async reviewFlashcard(
    flashcardId: string,
    quality: 'again' | 'hard' | 'easy'
  ): Promise<unknown> {
    return request(`/ai/flashcards/${encodeURIComponent(flashcardId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ quality }),
    });
  },

  async generateTimestampNote(
    lessonId: string,
    seconds: number
  ): Promise<{ note?: string; content?: string; explanation?: string; reply?: string }> {
    return request(`/ai/lessons/${encodeURIComponent(lessonId)}/timestamp-note`, {
      method: 'POST',
      body: JSON.stringify({ seconds: Math.max(0, Math.floor(seconds || 0)) }),
    });
  },
};

export const certificatesApi = {
  async getMyCertificates(): Promise<CertificateItem[]> {
    const res = await request<CertificateItem[]>('/certificates/my');
    return Array.isArray(res) ? res : [];
  },

  async claim(courseId: string): Promise<CertificateItem> {
    return request<CertificateItem>(
      `/certificates/courses/${encodeURIComponent(courseId)}/claim`,
      { method: 'POST' }
    );
  },
};

export const tracksApi = {
  async getAll(): Promise<CareerTrackSummary[]> {
    const res = await request<CareerTrackSummary[]>('/tracks');
    return Array.isArray(res) ? res : [];
  },

  async getBySlug(slug: string): Promise<CareerTrackDetail> {
    return request<CareerTrackDetail>(`/tracks/${encodeURIComponent(slug)}`);
  },

  async start(trackId: string): Promise<unknown> {
    return request(`/tracks/${encodeURIComponent(trackId)}/start`, { method: 'POST' });
  },
};

export const usersApi = {
  async getProfile(): Promise<UserProfile> {
    return request<UserProfile>('/users/profile');
  },

  async getInstructorPublicProfile(idOrName: string): Promise<InstructorPublicProfile> {
    return request<InstructorPublicProfile>(
      `/users/instructors/${encodeURIComponent(idOrName)}`
    );
  },

  async addInstructorReview(
    idOrName: string,
    rating: number,
    comment: string
  ): Promise<import('../types/api').InstructorReviewItem> {
    return request<import('../types/api').InstructorReviewItem>(
      `/users/instructors/${encodeURIComponent(idOrName)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify({ rating, comment: comment.trim() }),
      }
    );
  },

  async updateProfile(payload: UpdateProfileRequest): Promise<UserProfile> {
    const data = await request<UserProfile>('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.id) {
      const { newToken, ...cleanProfile } = data;
      const existingToken = newToken || (await import('./httpClient').then((m) => m.getStoredToken()));
      if (existingToken) {
        await setStoredSession(existingToken, JSON.stringify(cleanProfile));
      }
    }
    return data;
  },

  async uploadAvatar(uri: string, fileName = 'avatar.jpg', mimeType = 'image/jpeg'): Promise<UserProfile> {
    const formData = new FormData();
    formData.append('file', {
      uri,
      name: fileName,
      type: mimeType,
    } as unknown as Blob);

    const data = await request<UserProfile>('/users/avatar', {
      method: 'POST',
      body: formData,
    });
    if (data?.id) {
      const existingToken = await import('./httpClient').then((m) => m.getStoredToken());
      if (existingToken) {
        await setStoredSession(existingToken, JSON.stringify(data));
      }
    }
    return data;
  },

  async deleteAccount(payload: {
    confirmEmail: string;
    currentPassword?: string;
    reason?: string;
  }): Promise<{ success?: boolean; message?: string }> {
    const res = await request<{ success?: boolean; message?: string }>('/users/account', {
      method: 'DELETE',
      body: JSON.stringify({
        confirmEmail: payload.confirmEmail.trim(),
        ...(payload.currentPassword ? { currentPassword: payload.currentPassword } : {}),
        ...(payload.reason ? { reason: payload.reason.trim() } : {}),
      }),
    });
    await clearStoredSession();
    return res;
  },

  async getDevices(): Promise<{
    maxDevices: number;
    activeCount: number;
    devices: {
      id: string;
      deviceId?: string;
      deviceName?: string;
      browser?: string;
      osName?: string;
      deviceType?: string;
      lastIpAddress?: string;
      firstSeenAt?: string;
      lastActiveAt?: string;
      isCurrentDevice?: boolean;
      isRevoked?: boolean;
    }[];
  }> {
    const res = await request<{
      maxDevices?: number;
      activeCount?: number;
      devices?: {
        id: string;
        deviceId?: string;
        deviceName?: string;
        browser?: string;
        osName?: string;
        deviceType?: string;
        lastIpAddress?: string;
        firstSeenAt?: string;
        lastActiveAt?: string;
        isCurrentDevice?: boolean;
        isRevoked?: boolean;
      }[];
    }>('/users/devices');

    if (Array.isArray(res)) {
      return { maxDevices: 4, activeCount: res.length, devices: res };
    }
    const list = Array.isArray(res?.devices) ? res.devices : [];
    const active = list.filter((d) => !d.isRevoked);
    return {
      maxDevices: typeof res?.maxDevices === 'number' ? res.maxDevices : 4,
      activeCount: typeof res?.activeCount === 'number' ? res.activeCount : active.length,
      devices: active,
    };
  },

  async revokeDevice(deviceRecordId: string): Promise<{
    maxDevices: number;
    activeCount: number;
    devices: {
      id: string;
      deviceId?: string;
      deviceName?: string;
      browser?: string;
      osName?: string;
      deviceType?: string;
      lastIpAddress?: string;
      firstSeenAt?: string;
      lastActiveAt?: string;
      isCurrentDevice?: boolean;
      isRevoked?: boolean;
    }[];
  }> {
    const res = await request<{
      maxDevices?: number;
      activeCount?: number;
      devices?: {
        id: string;
        deviceId?: string;
        deviceName?: string;
        browser?: string;
        osName?: string;
        deviceType?: string;
        lastIpAddress?: string;
        firstSeenAt?: string;
        lastActiveAt?: string;
        isCurrentDevice?: boolean;
        isRevoked?: boolean;
      }[];
    }>(`/users/devices/${encodeURIComponent(deviceRecordId)}`, {
      method: 'DELETE',
    });
    const list = Array.isArray(res?.devices) ? res.devices : [];
    const active = list.filter((d) => !d.isRevoked);
    return {
      maxDevices: typeof res?.maxDevices === 'number' ? res.maxDevices : 4,
      activeCount: typeof res?.activeCount === 'number' ? res.activeCount : active.length,
      devices: active,
    };
  },

  async logoutAllDevices(): Promise<{ success?: boolean; message?: string; newToken?: string }> {
    const res = await request<{ success?: boolean; message?: string; newToken?: string }>(
      '/users/logout-all',
      { method: 'POST' }
    );
    if (res?.newToken) {
      const existingUser = await import('./httpClient').then((m) => m.getStoredUserJson());
      await setStoredSession(res.newToken, existingUser || '{}');
    }
    return res;
  },
};

export const notificationsApi = {
  async list(limit = 30): Promise<NotificationListResponse> {
    const res = await request<NotificationListResponse>(
      `/notifications?limit=${encodeURIComponent(limit)}`
    );
    return {
      unreadCount: res?.unreadCount ?? 0,
      items: Array.isArray(res?.items) ? res.items : [],
    };
  },

  async getUnreadCount(): Promise<number> {
    const res = await request<{ unreadCount?: number; count?: number } | number>(
      '/notifications/unread-count'
    );
    if (typeof res === 'number') return res;
    return res?.unreadCount ?? res?.count ?? 0;
  },

  async markAsRead(id: string): Promise<void> {
    await request(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  },

  async markAllAsRead(): Promise<void> {
    await request('/notifications/read-all', { method: 'POST' });
  },

  async clearAll(): Promise<void> {
    await request('/notifications/clear-all', { method: 'DELETE' });
  },

  async registerPushToken(token: string): Promise<void> {
    await request('/notifications/push-token', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  async unregisterPushToken(): Promise<void> {
    await request('/notifications/push-token', { method: 'DELETE' });
  },
};

export interface SignedVideoPlayback {
  videoId: string;
  embedUrl: string;
  hlsUrl: string;
  directPlayUrl: string;
  expiresAt: number;
  token: string;
  ttlSeconds: number;
}

export const videosApi = {
  async getSignedPlayback(
    videoGuidOrLessonId: string,
    courseId?: string
  ): Promise<SignedVideoPlayback> {
    const qs = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
    return request<SignedVideoPlayback>(
      `/videos/${encodeURIComponent(videoGuidOrLessonId)}/signed-playback${qs}`
    );
  },
};

export const blogApi = {
  async getLikesSummary(): Promise<BlogLikesSummary> {
    try {
      const res = await request<BlogLikesSummary>('/blog/likes');
      return {
        counts: res?.counts || {},
        likedSlugs: Array.isArray(res?.likedSlugs) ? res.likedSlugs : [],
      };
    } catch {
      return { counts: {}, likedSlugs: [] };
    }
  },

  async toggleLike(slug: string): Promise<{ likesCount: number; liked: boolean }> {
    return request<{ likesCount: number; liked: boolean }>(
      `/blog/${encodeURIComponent(slug)}/like`,
      { method: 'POST' }
    );
  },
};

export const gamesApi = {
  async getBlitzQuestions(params: {
    count?: number;
    category?: string;
    difficulty?: string;
    excludeIds?: string[];
  } = {}): Promise<BlitzQuestionsResponse> {
    const query = new URLSearchParams();
    if (params.count) query.set('count', String(params.count));
    if (params.category) query.set('category', params.category);
    if (params.difficulty) query.set('difficulty', params.difficulty);
    if (params.excludeIds && params.excludeIds.length > 0) {
      query.set('excludeIds', params.excludeIds.slice(-120).join(','));
    }
    const qs = query.toString();
    return request<BlitzQuestionsResponse>(`/games/blitz/questions${qs ? `?${qs}` : ''}`);
  },

  async getMatchPairs(params: {
    count?: number;
    category?: string;
    difficulty?: string;
    excludeIds?: string[];
  } = {}): Promise<MatchPairsResponse> {
    const query = new URLSearchParams();
    if (params.count) query.set('count', String(params.count));
    if (params.category) query.set('category', params.category);
    if (params.difficulty) query.set('difficulty', params.difficulty);
    if (params.excludeIds && params.excludeIds.length > 0) {
      query.set('excludeIds', params.excludeIds.slice(-120).join(','));
    }
    const qs = query.toString();
    return request<MatchPairsResponse>(`/games/match/pairs${qs ? `?${qs}` : ''}`);
  },

  async getOrderChallenges(params: {
    count?: number;
    category?: string;
    difficulty?: string;
    excludeIds?: string[];
  } = {}): Promise<OrderChallengesResponse> {
    const query = new URLSearchParams();
    if (params.count) query.set('count', String(params.count));
    if (params.category) query.set('category', params.category);
    if (params.difficulty) query.set('difficulty', params.difficulty);
    if (params.excludeIds && params.excludeIds.length > 0) {
      query.set('excludeIds', params.excludeIds.slice(-120).join(','));
    }
    const qs = query.toString();
    return request<OrderChallengesResponse>(`/games/order/challenges${qs ? `?${qs}` : ''}`);
  },

  async getSummary(gameType: 'blitz' | 'match' | 'order'): Promise<GameSummaryResponse> {
    return request<GameSummaryResponse>(`/games/${gameType}/summary`);
  },

  async getLeaderboard(
    gameType: LeaderboardGameType,
    period: LeaderboardPeriod = 'week',
    limit = 10
  ): Promise<GameLeaderboardResponse> {
    return request<GameLeaderboardResponse>(
      `/games/${encodeURIComponent(gameType)}/leaderboard?period=${encodeURIComponent(period)}&limit=${limit}`
    );
  },

  async getChampions(period: LeaderboardPeriod = 'week'): Promise<GameChampionEntry[]> {
    const res = await request<GameChampionEntry[]>(
      `/games/champions?period=${encodeURIComponent(period)}`
    );
    return Array.isArray(res) ? res : [];
  },

  async startAttempt(gameType: 'blitz' | 'match' | 'order'): Promise<StartGameAttemptResponse> {
    return request<StartGameAttemptResponse>(`/games/${gameType}/attempts/start`, {
      method: 'POST',
    });
  },

  async submitScore(
    gameType: 'blitz' | 'match' | 'order',
    payload: SubmitGameScoreRequest
  ): Promise<GameSummaryResponse> {
    return request<GameSummaryResponse>(`/games/${gameType}/scores`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const studyPartyApi = {
  async getQuota(): Promise<StudyPartyGuestQuota> {
    return request<StudyPartyGuestQuota>('/study-party/quota');
  },

  async createRoom(courseId: string, lessonId: string): Promise<StudyPartyRoom> {
    return request<StudyPartyRoom>('/study-party/rooms', {
      method: 'POST',
      body: JSON.stringify({ courseId, lessonId }),
    });
  },

  async joinOrGetRoom(code: string): Promise<StudyPartyRoom> {
    const clean = encodeURIComponent(String(code || '').trim().toUpperCase());
    return request<StudyPartyRoom>(`/study-party/rooms/${clean}`);
  },

  async getRoomPlayback(code: string): Promise<SignedVideoPlayback> {
    const clean = encodeURIComponent(String(code || '').trim().toUpperCase());
    return request<SignedVideoPlayback>(`/study-party/rooms/${clean}/playback`);
  },

  async syncPlayback(
    code: string,
    payload: {
      positionSeconds: number;
      isPlaying: boolean;
      playbackRate?: number;
      eventType?: string;
    }
  ): Promise<StudyPartySyncState> {
    const clean = encodeURIComponent(String(code || '').trim().toUpperCase());
    return request<StudyPartySyncState>(`/study-party/rooms/${clean}/sync`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendChat(
    code: string,
    content: string,
    videoTimestampSeconds: number | null = null
  ): Promise<StudyPartyMessage> {
    const clean = encodeURIComponent(String(code || '').trim().toUpperCase());
    return request<StudyPartyMessage>(`/study-party/rooms/${clean}/chat`, {
      method: 'POST',
      body: JSON.stringify({ content, videoTimestampSeconds }),
    });
  },

  async askAi(
    code: string,
    prompt: string,
    videoTimestampSeconds: number | null = null
  ): Promise<StudyPartyAiExchange> {
    const clean = encodeURIComponent(String(code || '').trim().toUpperCase());
    return request<StudyPartyAiExchange>(`/study-party/rooms/${clean}/ai`, {
      method: 'POST',
      body: JSON.stringify({ prompt, videoTimestampSeconds }),
    });
  },

  async sendReaction(code: string, emoji: string): Promise<void> {
    const clean = encodeURIComponent(String(code || '').trim().toUpperCase());
    await request<void>(`/study-party/rooms/${clean}/reaction`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  },

  async closeRoom(code: string): Promise<void> {
    const clean = encodeURIComponent(String(code || '').trim().toUpperCase());
    await request<void>(`/study-party/rooms/${clean}/close`, {
      method: 'POST',
    });
  },
};

export const unarHireApi = {
  async getMyInterviews(): Promise<UnarHireInterviewSummary[]> {
    const res = await request<UnarHireInterviewSummary[]>('/unarhire/interviews/my');
    return Array.isArray(res) ? res : [];
  },
};

export const api = {
  auth: authApi,
  users: usersApi,
  notifications: notificationsApi,
  courses: coursesApi,
  enrollments: enrollmentsApi,
  learning: learningApi,
  videos: videosApi,
  quizzes: quizzesApi,
  ai: aiApi,
  certificates: certificatesApi,
  tracks: tracksApi,
  blog: blogApi,
  games: gamesApi,
  studyParty: studyPartyApi,
  unarHire: unarHireApi,
};
