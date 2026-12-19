import { resolveAuthorizedMediaUrl } from '../../services/api';
import { formatSeconds } from '../../utils/formatters';

export const getExamSessionStorageKey = (userStorageKey, lessonId) =>
  `unarai_exam_session_${userStorageKey}_${lessonId || 'default'}`;

export const getLastLessonStorageKey = (userStorageKey, cId) =>
  `unarai_last_lesson_${userStorageKey}_${cId || 'default'}`;

export const readLocalExamSession = (userStorageKey, lessonId) => {
  try {
    const raw = localStorage.getItem(getExamSessionStorageKey(userStorageKey, lessonId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const writeLocalExamSession = (userStorageKey, lessonId, payload) => {
  if (!lessonId) return;
  try {
    localStorage.setItem(getExamSessionStorageKey(userStorageKey, lessonId), JSON.stringify(payload));
  } catch {}
};

export const clearLocalExamSession = (userStorageKey, lessonId) => {
  if (!lessonId) return;
  try {
    localStorage.removeItem(getExamSessionStorageKey(userStorageKey, lessonId));
  } catch {}
};

// Helper to ensure local uploaded videos resolve cleanly across environments with JWT token if protected
export const resolveVideoUrl = (url) => {
  if (!url) return '';
  return resolveAuthorizedMediaUrl(url);
};

export const shuffleArray = (arr) => {
  if (!arr || !Array.isArray(arr)) return [];
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export const randomizeQuizOptions = (quiz) => {
  if (!quiz || !quiz.questions) return quiz;
  return {
    ...quiz,
    questions: quiz.questions.map(q => ({
      ...q,
      options: shuffleArray(q.options || [])
    }))
  };
};

export const isPureQuizLesson = (lesson) => Boolean(
  lesson && (
    lesson.lessonType === 'Quiz' ||
    !lesson.videoUrl ||
    lesson.title?.toLowerCase().includes('exam') ||
    lesson.title?.toLowerCase().includes('quiz') ||
    lesson.title?.toLowerCase().includes('გამოცდა')
  )
);

export const isExamLessonCheck = (lesson) => Boolean(
  lesson?.lessonType === 'Quiz' ||
  (!lesson?.videoUrl && (lesson?.hasQuiz || lesson?.quiz)) ||
  lesson?.title?.toLowerCase().includes('exam') ||
  lesson?.title?.toLowerCase().includes('quiz') ||
  lesson?.title?.toLowerCase().includes('გამოცდა')
);

export const isSectionExamLesson = (lesson) => Boolean(
  lesson.lessonType === 'Quiz' ||
  lesson.hasQuiz ||
  lesson.title?.toLowerCase().includes('exam') ||
  lesson.title?.toLowerCase().includes('quiz') ||
  lesson.title?.toLowerCase().includes('გამოცდა')
);

export const evaluateQuizLocally = (quizData, answersToSubmit) => {
  const questions = quizData.questions || [];
  let correct = 0;
  const feedbacks = questions.map(q => {
    const selected = answersToSubmit[q.id];
    const isRight = selected != null && q.correctOptionId != null && selected === q.correctOptionId;
    if (isRight) correct++;
    return {
      questionId: q.id,
      selectedOptionId: selected,
      correctOptionId: q.correctOptionId,
      isCorrect: isRight,
      explanation: q.explanation || 'Verified architectural best practice.'
    };
  });

  const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
  const passed = pct >= (quizData.passingScorePercentage || 70);

  return {
    totalQuestions: questions.length,
    correctAnswersCount: correct,
    scorePercentage: pct,
    passed,
    feedbackMessage: passed
      ? `🎉 გილოცავთ! თქვენ წარმატებით ჩააბარეთ გამოცდა ${pct}%-ით!`
      : `თქვენი შედეგია ${pct}%. გამსვლელი ქულაა ${quizData.passingScorePercentage || 70}%. გაიმეორეთ მასალა და სცადეთ ხელახლა!`,
    questionFeedbacks: feedbacks
  };
};

export const mapQuestionDto = (q) => {
  const secs = q.videoTimestampSeconds;
  const hasTs = secs !== null && secs !== undefined && Number.isFinite(Number(secs));
  const createdAt = q.createdAt ? new Date(q.createdAt) : null;
  const dateLabel = createdAt && !Number.isNaN(createdAt.getTime())
    ? createdAt.toLocaleDateString('ka-GE', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'ახლახან';

  return {
    id: q.id,
    author: q.authorName || 'მომხმარებელი',
    avatar: q.authorAvatarUrl || '',
    isCurrentUser: Boolean(q.isMine),
    isPro: Boolean(q.authorIsPro || q.authorIsB2B),
    isB2B: Boolean(q.authorIsB2B),
    timestamp: hasTs ? formatSeconds(Math.max(0, Math.floor(Number(secs)))) : 'General',
    timeSeconds: hasTs ? Math.max(0, Math.floor(Number(secs))) : 0,
    question: q.content || '',
    isEdited: Boolean(q.isEdited),
    date: dateLabel,
    replies: Array.isArray(q.replies)
      ? q.replies.map((r) => ({
          id: r.id,
          author: r.authorName || 'ინსტრუქტორი',
          avatar: r.authorAvatarUrl || '',
          isPro: Boolean(r.authorIsPro || r.authorIsB2B),
          text: r.content || '',
        }))
      : [],
  };
};

export const mapNoteDto = (n) => {
  const secs = Math.max(0, Math.floor(n.videoTimestampSeconds ?? n.seconds ?? 0));
  return {
    id: n.id,
    timestamp: formatSeconds(secs),
    seconds: secs,
    text: n.content ?? n.text ?? '',
  };
};
