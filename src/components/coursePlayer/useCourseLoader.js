import { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api';
import {
  getLastLessonStorageKey,
  readLocalExamSession,
  isPureQuizLesson,
} from './coursePlayerHelpers';

export function useCourseLoader({
  activeCourse,
  targetCourseId,
  userStorageKey,
  defaultCourse,
  fallbackQuiz,
  courseContent,
  activeLesson,
  activeTab,
  isExamStartedRef,
  setCourseContent,
  setActiveLesson,
  setActiveTab,
  setSeekRequest,
  setCompletedLessonIds,
  setPassedQuizIds,
  setQuizData,
  setLoading,
  loadQuizForLesson,
}) {
  const [hasAiAccess, setHasAiAccess] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const hasAppliedDefaultAiTabRef = useRef(false);

  // Load Course Content and Curriculum
  useEffect(() => {
    async function fetchCourseDetails() {
      setLoading(true);
      const targetId = activeCourse?.courseId || activeCourse?.id;
      if (targetId) {
        try {
          let data = null;
          try {
            data = await api.learning.getContent(targetId);
          } catch (e) {
            console.warn('api.learning.getContent failed, attempting api.courses.getById:', e.message);
            data = await api.courses.getById(targetId);
          }

          if (data && data.sections && data.sections.length > 0) {
            setCourseContent(data);
            const initialCompleted = new Set();
            const initialPassedQuizzes = new Set();
            data.sections.forEach(sec => {
              sec.lessons?.forEach(les => {
                if (les.isCompleted) initialCompleted.add(les.id);
                if (les.isQuizPassed || (les.isCompleted && (les.hasQuiz || les.lessonType === 'Quiz'))) {
                  initialPassedQuizzes.add(les.id);
                }
              });
            });
            setCompletedLessonIds(initialCompleted);
            if (typeof setPassedQuizIds === 'function') {
              setPassedQuizIds(initialPassedQuizzes);
            }

            const allLessonsList = data.sections.flatMap(s => s.lessons);
            let targetLesson = null;
            let savedTab = null;
            if (activeCourse?.targetLessonId) {
              targetLesson = allLessonsList.find(l => l.id === activeCourse.targetLessonId);
            }
            if (!targetLesson) {
              try {
                const rawLast = localStorage.getItem(getLastLessonStorageKey(userStorageKey, targetId));
                if (rawLast) {
                  const parsed = JSON.parse(rawLast);
                  if (parsed?.lessonId) {
                    const matched = allLessonsList.find(l => l.id === parsed.lessonId);
                    if (matched) {
                      targetLesson = matched;
                      savedTab = parsed.activeTab || null;
                    }
                  }
                }
              } catch {}
            }
            if (!targetLesson) {
              const firstIncomplete = allLessonsList.find(l => !l.isCompleted);
              targetLesson = firstIncomplete || allLessonsList[0];
            }

            if (targetLesson) {
              const requestedSeconds = Number(activeCourse?.targetSeconds || 0);
              if (requestedSeconds > 0 && activeCourse?.targetLessonId === targetLesson.id) {
                targetLesson = { ...targetLesson, lastWatchedPositionSeconds: requestedSeconds };
                setSeekRequest({ seconds: requestedSeconds, nonce: Date.now() });
              }
              setActiveLesson(targetLesson);
              const localBackup = readLocalExamSession(userStorageKey, targetLesson.id);
              const hasActiveBackup = Boolean(localBackup && localBackup.expiresAtMs && localBackup.expiresAtMs > Date.now());
              if (hasActiveBackup || savedTab === 'quiz' || isPureQuizLesson(targetLesson)) {
                setActiveTab('quiz');
              } else if (savedTab) {
                setActiveTab(savedTab);
              }
              loadQuizForLesson(targetLesson.id, targetLesson);
            }
            setLoading(false);
            return;
          }
        } catch (err) {
          console.warn('Using local fallback curriculum:', err.message);
        }
      }

      // Fallback
      setCourseContent(defaultCourse);
      const setIds = new Set(['les-1']);
      setCompletedLessonIds(setIds);
      const defaultActive = defaultCourse.sections[0].lessons[0];
      setActiveLesson(defaultActive);
      setQuizData(fallbackQuiz);
      setLoading(false);
    }

    fetchCourseDetails();
  }, [activeCourse]);

  // Check AI Mentor access and make AI Mentor the primary/default tab when available
  useEffect(() => {
    let cancelled = false;
    api.ai.getStatus()
      .then((res) => {
        if (cancelled) return;
        setAiStatus(res || null);
        const allowed = Boolean(res?.hasAccess);
        setHasAiAccess(allowed);
        if (allowed && !hasAppliedDefaultAiTabRef.current) {
          hasAppliedDefaultAiTabRef.current = true;
          if (!isPureQuizLesson(activeLesson) && !isExamStartedRef.current) {
            setActiveTab(prev => (prev === 'quiz' ? prev : 'ai'));
          }
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [activeLesson?.id]);

  // Persist current lesson & active tab across page reload
  useEffect(() => {
    const cId = courseContent?.id || targetCourseId;
    if (!cId || !activeLesson?.id) return;
    try {
      localStorage.setItem(getLastLessonStorageKey(userStorageKey, cId), JSON.stringify({
        lessonId: activeLesson.id,
        activeTab,
      }));
    } catch {}
  }, [courseContent?.id, targetCourseId, activeLesson?.id, activeTab]);

  return {
    hasAiAccess,
    aiStatus,
  };
}
