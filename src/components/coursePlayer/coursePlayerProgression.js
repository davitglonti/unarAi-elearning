export function resolveCoursePermissions({ resolvedUser, courseContent, activeCourse }) {
  const userEmail = (resolvedUser?.email || '').toLowerCase().trim();
  const authorEmail = (courseContent?.instructorEmail || activeCourse?.instructorEmail || '').toLowerCase().trim();
  const currentUserId = (resolvedUser?.id || '').toString().toLowerCase().trim();
  const authorId = (courseContent?.instructorId || activeCourse?.instructorId || '').toString().toLowerCase().trim();
  const userFullName = (resolvedUser?.fullName || '').toLowerCase().trim();
  const authorName = (courseContent?.instructorName || activeCourse?.instructorName || '').toLowerCase().trim();

  const isCourseAuthor = Boolean(
    resolvedUser && (
      (authorId && currentUserId && authorId === currentUserId) ||
      (authorEmail && userEmail && authorEmail === userEmail) ||
      (!authorId && !authorEmail && authorName && userFullName && authorName === userFullName)
    )
  );

  const isAdmin = resolvedUser?.role === 'Admin';
  const isAuthorOrAdmin = isCourseAuthor || isAdmin;

  const isOpenAccessCourse = Boolean(
    courseContent?.isOpenAccess ??
    activeCourse?.isOpenAccess ??
    false
  );

  return {
    userEmail,
    authorEmail,
    currentUserId,
    authorId,
    userFullName,
    authorName,
    isCourseAuthor,
    isAdmin,
    isAuthorOrAdmin,
    isOpenAccessCourse,
  };
}

// Check if an entire module/section is unlocked for the student
export function isSectionUnlockedCheck({
  sectionIndex,
  isAuthorOrAdmin,
  isOpenAccessCourse,
  courseContent,
  completedLessonIds,
  passedQuizIds,
}) {
  if (isAuthorOrAdmin || isOpenAccessCourse) return true;
  if (sectionIndex <= 0) return true;

  const sections = courseContent?.sections || [];
  for (let i = 0; i < sectionIndex; i++) {
    const prevSec = sections[i];
    if (!prevSec || !prevSec.lessons || prevSec.lessons.length === 0) continue;

    const allPrevLessonsCompleted = prevSec.lessons.every(l => completedLessonIds.has(l.id));
    if (!allPrevLessonsCompleted) return false;

    const quizLessons = prevSec.lessons.filter(l => l.lessonType === 'Quiz' || l.hasQuiz || l.quiz);
    for (const ql of quizLessons) {
      if (!completedLessonIds.has(ql.id) && !passedQuizIds.has(ql.id)) {
        return false;
      }
    }
  }
  return true;
}

// Check if a specific lesson is unlocked for the current student
export function isLessonUnlockedCheck({
  lessonId,
  isAuthorOrAdmin,
  isOpenAccessCourse,
  courseContent,
  allLessons,
  completedLessonIds,
  passedQuizIds,
}) {
  if (isAuthorOrAdmin || isOpenAccessCourse) return true;
  const sections = courseContent?.sections || [];
  const secIdx = sections.findIndex(s => s.lessons?.some(l => l.id === lessonId));

  if (
    secIdx > 0 &&
    !isSectionUnlockedCheck({
      sectionIndex: secIdx,
      isAuthorOrAdmin,
      isOpenAccessCourse,
      courseContent,
      completedLessonIds,
      passedQuizIds,
    })
  ) {
    return false;
  }

  const idx = allLessons.findIndex(l => l.id === lessonId);
  if (idx <= 0) return true;
  const previousLesson = allLessons[idx - 1];
  return completedLessonIds.has(previousLesson?.id);
}
