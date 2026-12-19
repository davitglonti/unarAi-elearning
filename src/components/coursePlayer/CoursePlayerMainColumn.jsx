import React from 'react';
import CourseSearchBar from '../player/CourseSearchBar';
import PlayerExamHeroView from '../player/PlayerExamHeroView';
import { LessonLockBarrier } from './LessonLockBarrier';
import { LessonVideoStage } from './LessonVideoStage';
import { ModuleUnlockBanner } from './ModuleUnlockBanner';
import { LessonWorkspaceTabs } from './LessonWorkspaceTabs';

export function CoursePlayerMainColumn({
  isCurrentSectionLocked,
  isCurrentLessonLocked,
  isExamLesson,
  courseContent,
  activeCourse,
  activeSecIdx,
  prevSection,
  prevSectionExam,
  activeLesson,
  allLessons,
  completedLessonIds,
  handleLessonSwitch,
  moduleUnlockNotice,
  setModuleUnlockNotice,
  successNotice,
  activeTab,
  setActiveTab,
  quizEngine,
  qaAndNotes,
  hasAiAccess,
  aiStatus,
  lessonChapters,
  generatingChapters,
  handleGenerateChapters,
  currentUser,
  targetCourseId,
  seekRequest,
  videoSectionRef,
  setCurrentVideoTime,
  currentVideoTime,
  handleCompleteCurrentLesson,
  handleSeekToTime,
  activeLessonLiveRating,
  hasRatedActiveLesson,
  ratingSseStatus,
  justFinishedLesson,
  setJustFinishedLesson,
  loadEarnedCertificate,
  setShowCompletionCelebration,
  setActivePage,
  courseSearchQuery,
  setCourseSearchQuery,
  courseSearchResults,
  setCourseSearchResults,
  isSearchingCourse,
  setIsSearchingCourse,
  hasSearchedCourse,
  setHasSearchedCourse,
}) {
  return (
    <div className="lg:col-span-8 flex flex-col gap-6">
      {isCurrentSectionLocked ? (
        <LessonLockBarrier
          type="section"
          courseContent={courseContent}
          activeSecIdx={activeSecIdx}
          prevSection={prevSection}
          prevSectionExam={prevSectionExam}
          handleLessonSwitch={handleLessonSwitch}
        />
      ) : isCurrentLessonLocked ? (
        <LessonLockBarrier
          type="lesson"
          allLessons={allLessons}
          activeLesson={activeLesson}
          handleLessonSwitch={handleLessonSwitch}
        />
      ) : isExamLesson ? (
        <PlayerExamHeroView
          courseContent={courseContent}
          activeSecIdx={activeSecIdx}
          activeLesson={activeLesson}
          quizData={quizEngine.quizData}
          quizResult={quizEngine.quizResult}
          completedLessonIds={completedLessonIds}
          cooldownRemainingSeconds={quizEngine.cooldownRemainingSeconds}
          formatCooldownTime={quizEngine.formatCooldownTime}
          allLessons={allLessons}
          handleLessonSwitch={handleLessonSwitch}
          moduleUnlockNotice={moduleUnlockNotice}
          setModuleUnlockNotice={setModuleUnlockNotice}
          successNotice={successNotice}
          setActiveTab={setActiveTab}
          isExamStarted={quizEngine.isExamStarted}
          handleStartExam={quizEngine.handleStartExam}
          examStrikes={quizEngine.examStrikes}
          examTimerSeconds={quizEngine.examTimerSeconds}
          formatExamTime={quizEngine.formatExamTime}
          isFullscreenExam={quizEngine.isFullscreenExam}
          toggleFullscreenExam={quizEngine.toggleFullscreenExam}
          proctorToast={quizEngine.proctorToast}
          triggerProctorToast={quizEngine.triggerProctorToast}
          selectedAnswers={quizEngine.selectedAnswers}
          handleSelectOption={quizEngine.handleSelectOption}
          examTerminated={quizEngine.examTerminated}
          handleSubmitQuiz={quizEngine.handleSubmitQuiz}
          isSubmittingQuiz={quizEngine.isSubmittingQuiz}
          handleRetakeQuiz={quizEngine.handleRetakeQuiz}
          examQuestionIdx={quizEngine.examQuestionIdx}
          handleExamQuestionIdxChange={quizEngine.handleExamQuestionIdxChange}
          loadEarnedCertificate={loadEarnedCertificate}
          setShowCompletionCelebration={setShowCompletionCelebration}
          hasRatedActiveLesson={hasRatedActiveLesson}
          activeLessonLiveRating={activeLessonLiveRating}
          ratingSseStatus={ratingSseStatus}
        />
      ) : (
        /* Standard Video Lecture / Lab Environment */
        <>
          <LessonVideoStage
            isExamFocusActive={quizEngine.isExamFocusActive}
            examTimerSeconds={quizEngine.examTimerSeconds}
            formatExamTime={quizEngine.formatExamTime}
            examStrikes={quizEngine.examStrikes}
            videoSectionRef={videoSectionRef}
            activeLesson={activeLesson}
            courseContent={courseContent}
            currentUser={currentUser}
            courseId={courseContent?.id || targetCourseId}
            seekRequest={seekRequest}
            hasAiAccess={hasAiAccess}
            lessonChapters={lessonChapters}
            handleGenerateChapters={handleGenerateChapters}
            generatingChapters={generatingChapters}
            setActivePage={setActivePage}
            setCurrentVideoTime={setCurrentVideoTime}
            handleCompleteCurrentLesson={handleCompleteCurrentLesson}
            completedLessonIds={completedLessonIds}
            activeLessonLiveRating={activeLessonLiveRating}
            hasRatedActiveLesson={hasRatedActiveLesson}
            ratingSseStatus={ratingSseStatus}
            justFinishedLesson={justFinishedLesson}
            setJustFinishedLesson={setJustFinishedLesson}
            handleLessonSwitch={handleLessonSwitch}
            loadEarnedCertificate={loadEarnedCertificate}
            setShowCompletionCelebration={setShowCompletionCelebration}
          />

          {/* Course-wide Word & Moment Search Bar (Hidden during Exam Focus Mode) */}
          {!quizEngine.isExamFocusActive && (
            <CourseSearchBar
              courseContent={courseContent}
              activeCourse={activeCourse}
              activeLesson={activeLesson}
              allLessons={allLessons}
              courseSearchQuery={courseSearchQuery}
              setCourseSearchQuery={setCourseSearchQuery}
              courseSearchResults={courseSearchResults}
              setCourseSearchResults={setCourseSearchResults}
              isSearchingCourse={isSearchingCourse}
              setIsSearchingCourse={setIsSearchingCourse}
              hasSearchedCourse={hasSearchedCourse}
              setHasSearchedCourse={setHasSearchedCourse}
              handleLessonSwitch={handleLessonSwitch}
              handleSeekToTime={handleSeekToTime}
            />
          )}

          <ModuleUnlockBanner
            moduleUnlockNotice={moduleUnlockNotice}
            setModuleUnlockNotice={setModuleUnlockNotice}
            successNotice={successNotice}
            handleLessonSwitch={handleLessonSwitch}
          />

          <LessonWorkspaceTabs
            isExamFocusActive={quizEngine.isExamFocusActive}
            hasAiAccess={hasAiAccess}
            aiStatus={aiStatus}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            isCurrentLessonLocked={isCurrentLessonLocked}
            activeLesson={activeLesson}
            activeLessonLiveRating={activeLessonLiveRating}
            activeCourse={activeCourse}
            courseContent={courseContent}
            allLessons={allLessons}
            currentUser={currentUser}
            currentVideoTime={currentVideoTime}
            setActivePage={setActivePage}
            handleLessonSwitch={handleLessonSwitch}
            handleSeekToTime={handleSeekToTime}
            quizData={quizEngine.quizData}
            cooldownRemainingSeconds={quizEngine.cooldownRemainingSeconds}
            formatCooldownTime={quizEngine.formatCooldownTime}
            quizResult={quizEngine.quizResult}
            isExamStarted={quizEngine.isExamStarted}
            handleStartExam={quizEngine.handleStartExam}
            examStrikes={quizEngine.examStrikes}
            examTimerSeconds={quizEngine.examTimerSeconds}
            formatExamTime={quizEngine.formatExamTime}
            isFullscreenExam={quizEngine.isFullscreenExam}
            toggleFullscreenExam={quizEngine.toggleFullscreenExam}
            proctorToast={quizEngine.proctorToast}
            triggerProctorToast={quizEngine.triggerProctorToast}
            selectedAnswers={quizEngine.selectedAnswers}
            handleSelectOption={quizEngine.handleSelectOption}
            examTerminated={quizEngine.examTerminated}
            handleSubmitQuiz={quizEngine.handleSubmitQuiz}
            isSubmittingQuiz={quizEngine.isSubmittingQuiz}
            handleRetakeQuiz={quizEngine.handleRetakeQuiz}
            examQuestionIdx={quizEngine.examQuestionIdx}
            handleExamQuestionIdxChange={quizEngine.handleExamQuestionIdxChange}
            loadEarnedCertificate={loadEarnedCertificate}
            setShowCompletionCelebration={setShowCompletionCelebration}
            questionsList={qaAndNotes.questionsList}
            newQuestionText={qaAndNotes.newQuestionText}
            setNewQuestionText={qaAndNotes.setNewQuestionText}
            includeTimestampInQuestion={qaAndNotes.includeTimestampInQuestion}
            setIncludeTimestampInQuestion={qaAndNotes.setIncludeTimestampInQuestion}
            handleAddQuestion={qaAndNotes.handleAddQuestion}
            handleEditQuestion={qaAndNotes.handleEditQuestion}
            handleDeleteQuestion={qaAndNotes.handleDeleteQuestion}
            notesList={qaAndNotes.notesList}
            newNoteText={qaAndNotes.newNoteText}
            setNewNoteText={qaAndNotes.setNewNoteText}
            handleAddNote={qaAndNotes.handleAddNote}
            handleDeleteNote={qaAndNotes.handleDeleteNote}
            isSavingNote={qaAndNotes.isSavingNote}
            noteError={qaAndNotes.noteError}
            handleSaveSummaryToNotes={qaAndNotes.handleSaveSummaryToNotes}
          />
        </>
      )}
    </div>
  );
}
