import { useState, useEffect } from 'react';
import { api, resolveBackendUrl } from '../../services/api';
import { INITIAL_QA_QUESTIONS } from '../player/playerFallbackData';
import { isGuid, formatSeconds } from '../../utils/formatters';
import { mapQuestionDto, mapNoteDto } from './coursePlayerHelpers';

export function useLessonQaAndNotes({
  activeLesson,
  currentUser,
  currentVideoTime,
}) {
  // Q&A Discussion State
  const [questionsList, setQuestionsList] = useState(INITIAL_QA_QUESTIONS);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [includeTimestampInQuestion, setIncludeTimestampInQuestion] = useState(true);

  // Personal Notes State
  const [notesList, setNotesList] = useState([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteError, setNoteError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const lessonId = activeLesson?.id;
    if (!lessonId) {
      setQuestionsList([]);
      return;
    }

    if (!isGuid(lessonId)) {
      setQuestionsList(INITIAL_QA_QUESTIONS);
      return;
    }

    if (!currentUser && !api.auth.getCurrentUser()) {
      setQuestionsList([]);
      return;
    }

    api.learning
      .getLessonQuestions(lessonId)
      .then((data) => {
        if (!cancelled) {
          setQuestionsList(Array.isArray(data) ? data.map(mapQuestionDto) : []);
        }
      })
      .catch((err) => {
        console.warn('Failed to fetch lesson questions:', err?.message);
        if (!cancelled) setQuestionsList([]);
      });

    return () => {
      cancelled = true;
    };
  }, [activeLesson?.id, currentUser?.id]);

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;

    const lessonId = activeLesson?.id;
    if (isGuid(lessonId) && (currentUser || api.auth.getCurrentUser())) {
      try {
        const saved = await api.learning.addLessonQuestion(lessonId, {
          videoTimestampSeconds: includeTimestampInQuestion ? currentVideoTime : null,
          content: trimmed,
        });
        setQuestionsList((prev) => [mapQuestionDto(saved), ...prev]);
        setNewQuestionText('');
        return;
      } catch (err) {
        console.error('Failed to save question:', err);
        return;
      }
    }

    const mins = Math.floor(currentVideoTime / 60);
    const secs = currentVideoTime % 60;
    const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const newQ = {
      id: Date.now(),
      author: currentUser?.fullName || 'თქვენ',
      avatar: currentUser?.avatarUrl ? resolveBackendUrl(currentUser.avatarUrl) : '',
      isCurrentUser: true,
      timestamp: includeTimestampInQuestion ? timeFormatted : 'General',
      timeSeconds: currentVideoTime,
      question: trimmed,
      date: 'ახლახან',
      upvotes: 0,
      isUpvoted: false,
      replies: []
    };

    setQuestionsList([newQ, ...questionsList]);
    setNewQuestionText('');
  };

  const handleEditQuestion = async (questionId, updatedText) => {
    const trimmed = String(updatedText || '').trim();
    if (!trimmed) return;

    const lessonId = activeLesson?.id;
    if (isGuid(lessonId) && isGuid(questionId) && (currentUser || api.auth.getCurrentUser())) {
      try {
        const updated = await api.learning.updateLessonQuestion(lessonId, questionId, trimmed);
        setQuestionsList((prev) =>
          prev.map((q) => (q.id === questionId ? mapQuestionDto(updated) : q))
        );
        return;
      } catch (err) {
        console.error('Failed to update question:', err);
        return;
      }
    }

    setQuestionsList((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, question: trimmed, isEdited: true } : q))
    );
  };

  const handleDeleteQuestion = async (questionId) => {
    const lessonId = activeLesson?.id;
    if (isGuid(lessonId) && isGuid(questionId) && (currentUser || api.auth.getCurrentUser())) {
      try {
        await api.learning.deleteLessonQuestion(lessonId, questionId);
        setQuestionsList((prev) => prev.filter((q) => q.id !== questionId));
        return;
      } catch (err) {
        console.error('Failed to delete question:', err);
        return;
      }
    }

    setQuestionsList((prev) => prev.filter((q) => q.id !== questionId));
  };

  // Load persisted notes whenever the active lesson changes
  useEffect(() => {
    let cancelled = false;
    const lessonId = activeLesson?.id;
    setNoteError('');

    if (!lessonId) {
      setNotesList([]);
      return;
    }

    const loadNotes = async () => {
      if (isGuid(lessonId) && api.auth.getToken()) {
        try {
          const data = await api.learning.getLessonNotes(lessonId);
          if (!cancelled) {
            setNotesList(Array.isArray(data) ? data.map(mapNoteDto) : []);
          }
          return;
        } catch (err) {
          console.warn('Failed to fetch lesson notes from API:', err.message);
        }
      }

      try {
        const cached = localStorage.getItem(`unarai_lesson_notes_${lessonId}`);
        if (!cancelled) {
          setNotesList(cached ? JSON.parse(cached) : []);
        }
      } catch {
        if (!cancelled) setNotesList([]);
      }
    };

    loadNotes();
    return () => { cancelled = true; };
  }, [activeLesson?.id]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    const trimmed = newNoteText.trim();
    if (!trimmed || isSavingNote) return;

    const lessonId = activeLesson?.id;
    const secs = Math.max(0, Math.floor(currentVideoTime || 0));
    setNoteError('');
    setIsSavingNote(true);

    try {
      if (isGuid(lessonId) && api.auth.getToken()) {
        const saved = await api.learning.addLessonNote(lessonId, secs, trimmed);
        setNotesList(prev => [mapNoteDto(saved), ...prev]);
        setNewNoteText('');
      } else {
        const localNote = {
          id: Date.now(),
          timestamp: formatSeconds(secs),
          seconds: secs,
          text: trimmed,
        };
        setNotesList(prev => {
          const next = [localNote, ...prev];
          if (lessonId) {
            try { localStorage.setItem(`unarai_lesson_notes_${lessonId}`, JSON.stringify(next)); } catch {}
          }
          return next;
        });
        setNewNoteText('');
      }
    } catch (err) {
      setNoteError(err.message || 'ჩანაწერის შენახვა ვერ მოხერხდა.');
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    const lessonId = activeLesson?.id;
    setNoteError('');

    if (isGuid(lessonId) && isGuid(String(noteId)) && api.auth.getToken()) {
      try {
        await api.learning.deleteLessonNote(lessonId, noteId);
        setNotesList(prev => prev.filter(n => n.id !== noteId));
      } catch (err) {
        setNoteError(err.message || 'ჩანაწერის წაშლა ვერ მოხერხდა.');
      }
      return;
    }

    setNotesList(prev => {
      const next = prev.filter(n => n.id !== noteId);
      if (lessonId) {
        try { localStorage.setItem(`unarai_lesson_notes_${lessonId}`, JSON.stringify(next)); } catch {}
      }
      return next;
    });
  };

  const handleQuickBookmark = async (customText = '') => {
    const lessonId = activeLesson?.id;
    const secs = Math.max(0, Math.floor(currentVideoTime || 0));
    const tsLabel = formatSeconds(secs);
    const noteText = (customText || '').trim() || `📌 სწრაფი ჩანიშვნა (${tsLabel}-ზე)`;

    if (isGuid(lessonId) && api.auth.getToken()) {
      const saved = await api.learning.addLessonNote(lessonId, secs, noteText);
      setNotesList((prev) => [mapNoteDto(saved), ...prev]);
    } else {
      const localNote = {
        id: Date.now(),
        timestamp: tsLabel,
        seconds: secs,
        text: noteText,
      };
      setNotesList((prev) => {
        const next = [localNote, ...prev];
        if (lessonId) {
          try {
            localStorage.setItem(`unarai_lesson_notes_${lessonId}`, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }
    return true;
  };

  const handleSaveSummaryToNotes = async (summaryContent, targetSeconds = null) => {
    if (!activeLesson?.id) return false;
    const secs = Math.max(0, Math.floor(targetSeconds !== null ? targetSeconds : (currentVideoTime || 0)));
    try {
      if (isGuid(activeLesson.id) && api.auth.getToken()) {
        const saved = await api.learning.addLessonNote(activeLesson.id, secs, summaryContent);
        setNotesList(prev => [mapNoteDto(saved), ...prev]);
      } else {
        const localNote = {
          id: Date.now(),
          timestamp: formatSeconds(secs),
          seconds: secs,
          text: summaryContent,
        };
        setNotesList(prev => {
          const next = [localNote, ...prev];
          try { localStorage.setItem(`unarai_lesson_notes_${activeLesson.id}`, JSON.stringify(next)); } catch {}
          return next;
        });
      }
      return true;
    } catch {
      return false;
    }
  };

  return {
    questionsList,
    newQuestionText,
    setNewQuestionText,
    includeTimestampInQuestion,
    setIncludeTimestampInQuestion,
    handleAddQuestion,
    handleEditQuestion,
    handleDeleteQuestion,
    notesList,
    newNoteText,
    setNewNoteText,
    isSavingNote,
    noteError,
    handleAddNote,
    handleDeleteNote,
    handleQuickBookmark,
    handleSaveSummaryToNotes,
  };
}
