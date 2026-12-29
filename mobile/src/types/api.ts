export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
  headline?: string | null;
  bio?: string | null;
  education?: string | null;
  experience?: string | null;
  website?: string | null;
  isSubscribed: boolean;
  subscriptionPlan?: string | null;
  subscriptionExpiresAt?: string | null;
  hasAiSubscription: boolean;
  aiSubscriptionPlan?: string | null;
  aiSubscriptionExpiresAt?: string | null;
  referralCode?: string | null;
  createdAt: string;
  isOrgAdmin?: boolean;
  hasActiveOrganizationAccess?: boolean;
  activeOrganizationName?: string | null;
  weeklyGoalMinutes?: number;
  defaultPlaybackSpeed?: number;
  autoPlayNextLesson?: boolean;
  emailNotificationsEnabled?: boolean;
  weeklyGoalReminderEnabled?: boolean;
  courseUpdatesEnabled?: boolean;
  isTwoFactorEnabled?: boolean;
  twoFactorRecoveryCodesRemaining?: number;
  twoFactorEnabledAt?: string | null;
  newToken?: string | null;
}

export interface UpdateProfileRequest {
  fullName?: string;
  headline?: string;
  bio?: string;
  education?: string;
  experience?: string;
  website?: string;
  weeklyGoalMinutes?: number;
  defaultPlaybackSpeed?: number;
  autoPlayNextLesson?: boolean;
  emailNotificationsEnabled?: boolean;
  weeklyGoalReminderEnabled?: boolean;
  courseUpdatesEnabled?: boolean;
  currentPassword?: string;
  newPassword?: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  requiresEmailVerification?: boolean;
  requiresTwoFactor?: boolean;
  twoFactorToken?: string | null;
  requiresDeletionRestore?: boolean;
  restoreToken?: string | null;
  deletionScheduledFor?: string | null;
  message?: string | null;
}

export interface TwoFactorSetupResponse {
  secret: string;
  otpAuthUri: string;
}

export interface TwoFactorConfirmResponse {
  enabled: boolean;
  recoveryCodes: string[];
}

export interface MyCourse {
  courseId: string;
  slug?: string | null;
  title: string;
  thumbnailUrl?: string | null;
  instructorName: string;
  enrolledAt: string;
  completedLessonsCount: number;
  totalLessonsCount: number;
  progressPercentage: number;
  isCompleted: boolean;
  isProAccess: boolean;
}

export interface CourseItem {
  id: string;
  slug?: string | null;
  title: string;
  description: string;
  thumbnailUrl?: string | null;
  price: number;
  level: string;
  categoryName: string;
  categoryId: string;
  instructorName: string;
  instructorAvatar?: string | null;
  averageRating: number;
  reviewsCount: number;
  totalDurationMinutes: number;
  studentsCount: number;
  instructorId?: string;
  isPopular: boolean;
  isOpenAccess: boolean;
  hasAccess: boolean;
}

export interface CourseDetailSection {
  id: string;
  title: string;
  orderIndex?: number;
  lessons: {
    id: string;
    title: string;
    durationMinutes?: number;
    isFreePreview?: boolean;
    lessonType?: string;
  }[];
}

export interface CourseReview {
  id: string;
  userName?: string;
  studentName?: string;
  userAvatar?: string | null;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CourseDetail extends CourseItem {
  isEnrolled: boolean;
  sections: CourseDetailSection[];
  recentReviews?: CourseReview[];
}

export interface LessonResource {
  id: string;
  title: string;
  url: string;
  type?: string;
}

export interface LessonLearn {
  id: string;
  title: string;
  videoUrl?: string | null;
  durationMinutes: number;
  contentText?: string | null;
  isFreePreview: boolean;
  orderIndex: number;
  lessonType: 'Video' | 'Quiz' | 'Assignment' | string;
  hasQuiz: boolean;
  isQuizPassed?: boolean;
  isCompleted: boolean;
  lastWatchedPositionSeconds: number;
  watchedSeconds: number;
  requiredWatchSeconds: number;
  averageRating: number;
  ratingsCount: number;
  myRating?: number | null;
  myComment?: string | null;
  resources: LessonResource[];
}

export interface SectionLearn {
  id: string;
  title: string;
  orderIndex: number;
  lessons: LessonLearn[];
}

export interface CourseLearn {
  courseId: string;
  title: string;
  description: string;
  thumbnailUrl?: string | null;
  progressPercentage: number;
  isOpenAccess: boolean;
  sections: SectionLearn[];
}

export interface QuizOption {
  id: string;
  optionText: string;
}

export interface QuizQuestion {
  id: string;
  questionText: string;
  orderIndex: number;
  options: QuizOption[];
}

export interface QuizSessionDto {
  id: string;
  quizId: string;
  startedAt: string;
  expiresAt: string;
  remainingSeconds: number;
  strikeCount: number;
  currentQuestionIndex: number;
  status: string;
  isExpired: boolean;
  answers: Record<string, string>;
  questions?: QuizQuestion[];
}

export interface QuizDto {
  id: string;
  lessonId?: string | null;
  title: string;
  description: string;
  passingScorePercentage: number;
  questions: QuizQuestion[];
  activeSession?: QuizSessionDto | null;
  remainingCooldownSeconds?: number;
}

export interface QuizSubmitResult {
  totalQuestions: number;
  correctAnswersCount: number;
  scorePercentage: number;
  passed: boolean;
  lessonCompleted: boolean;
  feedbackMessage: string;
  attemptsCount?: number;
  isInCooldown?: boolean;
  remainingCooldownSeconds?: number;
  questionFeedbacks?: {
    questionId: string;
    selectedOptionId?: string | null;
    correctOptionId?: string | null;
    isCorrect: boolean;
    explanation?: string | null;
  }[];
}

export interface LessonNote {
  id: string;
  videoTimestampSeconds: number;
  content: string;
  createdAt: string;
}

export interface LessonQuestion {
  id: string;
  userName?: string;
  authorName?: string;
  videoTimestampSeconds?: number | null;
  content: string;
  createdAt: string;
  replies?: {
    id: string;
    userName?: string;
    authorName?: string;
    content: string;
    createdAt: string;
  }[];
}

export interface FlashcardItem {
  id?: string;
  courseId?: string;
  courseTitle?: string;
  lessonId?: string;
  lessonTitle?: string;
  front?: string;
  question?: string;
  back?: string;
  answer?: string;
  explanation?: string | null;
  topicTag?: string | null;
  repetitions?: number;
  intervalDays?: number;
  nextReviewAt?: string;
  lastQuality?: string | null;
}

export interface DailyFlashcardsResponse {
  hasAiAccess: boolean;
  isTeaserOnly: boolean;
  dueTodayCount: number;
  reviewedTodayCount: number;
  dailyGoalCount: number;
  totalCardsCount: number;
  streakDays: number;
  cards: FlashcardItem[];
}

export interface InstructorReviewItem {
  id: string;
  instructorId: string;
  studentId: string;
  studentName: string;
  studentAvatar?: string | null;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt?: string | null;
}

export interface InstructorPublicProfile {
  id: string;
  fullName: string;
  email?: string | null;
  role: string;
  avatarUrl?: string | null;
  headline?: string | null;
  bio?: string | null;
  education?: string | null;
  experience?: string | null;
  website?: string | null;
  createdAt: string;
  coursesCount: number;
  studentsCount: number;
  averageRating: number;
  reviewsCount: number;
  authoredCourses: CourseItem[];
  canReview?: boolean;
  hasCompletedCourse?: boolean;
  myReview?: InstructorReviewItem | null;
  reviews?: InstructorReviewItem[];
}

export interface BlogLikesSummary {
  counts: Record<string, number>;
  likedSlugs: string[];
}

export interface StudyExampleItem {
  title: string;
  kind?: string; // "code" | "case" | "template" | "comparison"
  summary?: string;
  codeSnippet?: string | null;
  codeLanguage?: string | null;
  badExample?: string | null;
  goodExample?: string | null;
  steps?: string[];
  answerOrResult?: string | null;
  explanation?: string | null;
}

export interface StudyPitfallItem {
  mistake: string;
  fix: string;
}

export interface StudyTermItem {
  term: string;
  explanation: string;
  searchHint?: string | null;
}

export interface LessonStudyMaterials {
  lessonId?: string;
  domainType?: string;
  title?: string;
  examples?: StudyExampleItem[];
  commonPitfalls?: StudyPitfallItem[];
  keyTerms?: StudyTermItem[];
  isCached?: boolean;
}

export interface LessonCheatSheet {
  lessonId?: string;
  title?: string;
  keyItems?: { label: string; description: string }[];
  quickRules?: string[];
  isCached?: boolean;
}

export interface VideoKeyTimestamp {
  timestamp: string;
  seconds: number;
  title: string;
  note?: string;
}

export interface LessonAiAnalysis {
  lessonId?: string;
  summary?: string;
  topicsAndKeyPoints?: string;
  practiceConcept?: string;
  keyTimestamps?: VideoKeyTimestamp[];
  cheatSheet?: LessonCheatSheet | null;
  studyMaterials?: LessonStudyMaterials | null;
}

export interface AchievementBadge {
  key: string;
  title: string;
  description?: string;
  category?: string;
  xp?: number;
  xpReward?: number;
  isEarned?: boolean;
  unlocked?: boolean;
  progressPercent?: number;
  currentValue?: number;
  targetValue?: number;
}

export interface AchievementLevel {
  levelNumber: number;
  title: string;
  subtitle?: string;
  isUnlocked: boolean;
  isCompleted: boolean;
  completedQuestsCount: number;
  totalQuestsCount: number;
  progressPercent: number;
  rewardTitle?: string;
  quests?: AchievementBadge[];
}

export interface DailyWatchStat {
  date?: string;
  dateKey?: string;
  dayLabel?: string;
  dayName?: string;
  watchedSeconds?: number;
  watchedMinutes?: number;
  isToday?: boolean;
}

export interface StudentWatchStats {
  totalWatchSeconds?: number;
  totalWatchedSeconds?: number;
  totalBackgroundAudioSeconds?: number;
  totalWatchHours?: number;
  weeklyGoalMinutes?: number;
  weeklyWatchSeconds?: number;
  weeklyProgressPercent?: number;
  weeklyBreakdown?: DailyWatchStat[];
  currentStreakDays?: number;
  longestStreakDays?: number;
  studiedToday?: boolean;
  totalXp?: number;
  levelNumber?: number;
  levelTitle?: string;
  currentLevelMinXp?: number;
  nextLevelXp?: number;
  levelProgressPercent?: number;
  levels?: AchievementLevel[];
  achievements?: AchievementBadge[];
}

export interface CertificateItem {
  id: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  instructorName: string;
  certificateNumber: string;
  verificationHash: string;
  issuedAt: string;
  pdfUrl?: string | null;
  verificationUrl: string;
  isPublic: boolean;
}

export interface CareerTrackStep {
  courseId: string;
  slug: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  instructorName: string;
  level: string;
  totalDurationMinutes: number;
  lessonsCount: number;
  completedLessonsCount: number;
  progressPercentage: number;
  stepOrder: number;
  isRequired: boolean;
  hasAccess: boolean;
  isCompleted: boolean;
  status: string;
}

export interface CareerTrackSummary {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  thumbnailUrl?: string | null;
  level: string;
  targetRole?: string | null;
  estimatedHours: number;
  coursesCount: number;
  enrolledCount: number;
  isEnrolled: boolean;
  completedCoursesCount: number;
  progressPercentage: number;
  hasCertificate: boolean;
  courseTitles?: string[];
}

export interface CareerTrackDetail extends CareerTrackSummary {
  steps: CareerTrackStep[];
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiChatResponse {
  reply?: string;
  answer?: string;
  message?: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  courseId?: string | null;
  targetPage?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  unreadCount: number;
  items: NotificationItem[];
}

export interface BlitzQuestionItem {
  id: string;
  category: string;
  difficulty: string;
  badge: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface BlitzQuestionsResponse {
  questions: BlitzQuestionItem[];
  totalInPool: number;
  remainingUnseen: number;
  poolReset: boolean;
}

export interface MatchPairItem {
  id: string;
  category: string;
  difficulty: string;
  badge: string;
  term: string;
  definition: string;
}

export interface MatchPairsResponse {
  pairs: MatchPairItem[];
  totalInPool: number;
  remainingUnseen: number;
  poolReset: boolean;
}

export interface OrderChallengeItem {
  id: string;
  category: string;
  difficulty: string;
  badge: string;
  title: string;
  steps: string[];
  explanation: string;
}

export interface OrderChallengesResponse {
  challenges: OrderChallengeItem[];
  totalInPool: number;
  remainingUnseen: number;
  poolReset: boolean;
}

export interface BestScoreEntry {
  score: number;
  bestStreak: number;
  playedAt: string;
  isMine: boolean;
  playerName?: string | null;
}

export interface GameSummaryResponse {
  gameType: 'blitz' | 'match' | 'order';
  dayKey: string;
  dailyLimit: number;
  isPro: boolean;
  attemptsUsedToday: number;
  attemptsRemainingToday: number | null;
  allTimeBest: BestScoreEntry | null;
  weeklyBest: BestScoreEntry | null;
  monthlyBest: BestScoreEntry | null;
  myAllTimeBest: number;
  myWeeklyBest: number;
  myMonthlyBest: number;
  isNewAllTimeBest?: boolean;
  isNewWeeklyBest?: boolean;
  isNewMonthlyBest?: boolean;
}

export interface StartGameAttemptResponse {
  attemptId: string;
  dayKey: string;
  dailyLimit: number;
  isPro: boolean;
  attemptsUsedToday: number;
  attemptsRemainingToday: number | null;
}

export interface SubmitGameScoreRequest {
  attemptId?: string | null;
  category?: string;
  score: number;
  bestStreak: number;
  correctCount: number;
  answeredCount: number;
  durationSeconds: number;
}

export interface PlaybackSyncState {
  isActive: boolean;
  sessionId?: string | null;
  deviceType?: 'web' | 'mobile' | string | null;
  deviceLabel?: string | null;
  courseId?: string | null;
  courseTitle?: string | null;
  lessonId?: string | null;
  lessonTitle?: string | null;
  positionSeconds: number;
  durationSeconds: number;
  isPlaying: boolean;
  updatedAtUtc?: string;
  playbackRate?: number;
  volume?: number;
  isMuted?: boolean;
  isFullscreen?: boolean;
}

export interface PlaybackRemoteCommand {
  command:
    | 'play'
    | 'pause'
    | 'toggle'
    | 'seek'
    | 'seekBy'
    | 'speed'
    | 'volume'
    | 'mute'
    | 'fullscreen'
    | 'prevLesson'
    | 'nextLesson';
  positionSeconds?: number;
  deltaSeconds?: number;
  value?: number;
  flag?: boolean;
  targetSessionId?: string | null;
  senderSessionId?: string | null;
  senderDeviceType?: 'web' | 'mobile';
}

export interface PlaybackSnippetPayload {
  text: string;
  title?: string | null;
  senderSessionId?: string | null;
  senderDeviceType?: 'mobile' | 'web';
  sentAtUtc?: string;
}

export interface PlaybackHandoffEvent {
  fromSessionId: string;
  targetSessionId: string;
  targetDeviceType: 'web' | 'mobile' | string;
  targetDeviceLabel?: string | null;
  courseId?: string | null;
  courseTitle?: string | null;
  lessonId?: string | null;
  lessonTitle?: string | null;
  positionSeconds: number;
  timestampUtc: string;
}

export interface GalaxyRescueQuestion {
  id: string;
  questionText: string;
  options: string[];
  correctIndex: number;
}

export interface GalaxyStar {
  sectionId: string;
  courseId: string;
  courseTitle: string;
  firstLessonId?: string | null;
  title: string;
  orderIndex: number;
  totalLessons: number;
  completedLessons: number;
  strengthPercent: number;
  status: 'unstarted' | 'solid' | 'fading' | 'dimmed';
  daysSinceReview?: number | null;
  rescueQuestions: GalaxyRescueQuestion[];
}

export interface GalaxyConstellation {
  courseId: string;
  title: string;
  slug?: string | null;
  completedStars: number;
  totalStars: number;
  averageStrengthPercent: number;
  stars: GalaxyStar[];
}

export interface KnowledgeGalaxyData {
  userDisplayName: string;
  userAvatarUrl?: string | null;
  levelNumber: number;
  totalXp: number;
  litStarsCount: number;
  solidStarsCount: number;
  fadingStarsCount: number;
  dimmedStarsCount: number;
  totalStarsCount: number;
  constellations: GalaxyConstellation[];
}

export interface GalaxyRescueResponse {
  rescued: boolean;
  newStrengthPercent: number;
  newStatus: string;
  xpAwarded: number;
  message: string;
}

export interface ConfusionEventItem {
  bucketStartSec: number;
  rewindCount: number;
  pauseCount: number;
  aiAskCount: number;
}

export interface ConfusionBucket {
  bucketStartSec: number;
  normalizedScore: number;
  rewindCount: number;
  pauseCount: number;
  aiAskCount: number;
  uniqueUsersCount: number;
}

export interface LessonConfusionHeatmap {
  lessonId: string;
  isReady: boolean;
  minimumUsersThreshold: number;
  maxUniqueUsers: number;
  buckets: ConfusionBucket[];
  topHotspots: ConfusionBucket[];
}

export type LeaderboardGameType = 'blitz' | 'match' | 'order' | 'bug-hunter' | 'daily';
export type LeaderboardPeriod = 'week' | 'month' | 'all';

export interface LeaderboardEntry {
  rank: number;
  playerName: string;
  initials: string;
  score: number;
  bestStreak: number;
  playedAt: string;
  isMine: boolean;
}

export interface GameLeaderboardResponse {
  gameType: LeaderboardGameType | string;
  period: LeaderboardPeriod | string;
  totalPlayers: number;
  entries: LeaderboardEntry[];
  myEntry: LeaderboardEntry | null;
  pointsToTop10: number | null;
}

export interface GameChampionEntry {
  gameType: LeaderboardGameType | string;
  playerName?: string | null;
  initials?: string | null;
  score: number;
  bestStreak: number;
  isMine: boolean;
}

export interface StudyPartyGuestQuota {
  usedThisMonth: number;
  limitPerMonth: number;
  remainingThisMonth: number;
  hasProAccess: boolean;
}

export interface StudyPartyMember {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  role: string;
  usedFreeGuestPass: boolean;
  joinedAt: string;
}

export interface StudyPartyMessage {
  id: string;
  userId?: string | null;
  senderName: string;
  messageType: 'chat' | 'ai' | 'system' | string;
  content: string;
  videoTimestampSeconds?: number | null;
  sentAtUtc: string;
}

export interface StudyPartyRoom {
  id: string;
  code: string;
  hostUserId: string;
  hostName: string;
  courseId: string;
  courseTitle: string;
  lessonId: string;
  lessonTitle: string;
  maxParticipants: number;
  isActive: boolean;
  expiresAt: string;
  lastPositionSeconds: number;
  lastIsPlaying: boolean;
  lastPlaybackRate: number;
  lastSyncAtUtc?: string | null;
  isCurrentUserHost: boolean;
  guestPassesUsedThisMonth: number;
  guestPassesLimitPerMonth: number;
  currentUserHasFullAccess: boolean;
  members: StudyPartyMember[];
  messages: StudyPartyMessage[];
}

export interface StudyPartySyncState {
  code: string;
  positionSeconds: number;
  isPlaying: boolean;
  playbackRate: number;
  actorUserId: string;
  actorName: string;
  eventType: 'play' | 'pause' | 'seek' | 'rate' | 'heartbeat' | string;
  serverTimestampUtc: string;
}

export interface StudyPartyReaction {
  code: string;
  userId: string;
  senderName: string;
  emoji: string;
  sentAtUtc: string;
}

export interface StudyPartyAiExchange {
  question: StudyPartyMessage;
  answer: StudyPartyMessage;
}

export interface UnarHireInterviewSummary {
  id: string;
  roleTitle?: string | null;
  courseTitle?: string | null;
  overallScore?: number | null;
  status?: string | null;
  createdAt?: string | null;
  shareSlug?: string | null;
}




