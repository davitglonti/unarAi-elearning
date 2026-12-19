import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { isGuid } from '../../utils/formatters';

export function useLessonChapters({
  activeLesson,
  hasAiAccess,
  setActiveTab,
  setCurrentVideoTime,
}) {
  const [lessonChapters, setLessonChapters] = useState([]);
  const [generatingChapters, setGeneratingChapters] = useState(false);

  useEffect(() => {
    const lessonId = activeLesson?.id;
    setCurrentVideoTime(Number(activeLesson?.lastWatchedPositionSeconds || 0));
    if (!lessonId || !activeLesson?.videoUrl || !isGuid(lessonId) || !api.auth.getToken()) {
      setLessonChapters([]);
      return;
    }
    let mounted = true;
    api.ai
      .getLessonAnalysis(lessonId)
      .then((res) => {
        if (mounted) {
          setLessonChapters(Array.isArray(res?.keyTimestamps) ? res.keyTimestamps : []);
        }
      })
      .catch(() => {
        if (mounted) setLessonChapters([]);
      });
    const handleAnalysisUpdated = (ev) => {
      if (ev?.detail?.lessonId === lessonId && Array.isArray(ev?.detail?.analysis?.keyTimestamps)) {
        setLessonChapters(ev.detail.analysis.keyTimestamps);
      }
    };
    window.addEventListener('unar-lesson-analysis-updated', handleAnalysisUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('unar-lesson-analysis-updated', handleAnalysisUpdated);
    };
  }, [activeLesson?.id, activeLesson?.videoUrl]);

  const handleGenerateChapters = async () => {
    const lessonId = activeLesson?.id;
    if (!lessonId || !isGuid(lessonId) || generatingChapters) return;
    if (!hasAiAccess) {
      setActiveTab('ai');
      return;
    }
    setGeneratingChapters(true);
    try {
      const res = await api.ai.analyzeLessonVideo(lessonId);
      setLessonChapters(Array.isArray(res?.keyTimestamps) ? res.keyTimestamps : []);
    } catch {
      setActiveTab('ai');
    } finally {
      setGeneratingChapters(false);
    }
  };

  return {
    lessonChapters,
    generatingChapters,
    handleGenerateChapters,
  };
}
