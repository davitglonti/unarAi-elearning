import React, { lazy, Suspense } from 'react';
import {
  BookOpen,
  Bot,
  Download,
  FileText,
  HelpCircle,
  Loader2,
  Lock,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { LessonOverviewTab } from '../player/LessonOverviewTab';
import { LessonResourcesTab } from '../player/LessonResourcesTab';
import { LessonQaTab } from '../player/LessonQaTab';
import { LessonNotesTab } from '../player/LessonNotesTab';
import { ExamEnvironmentView } from '../player/ExamEnvironmentView';
import { formatSeconds } from '../../utils/formatters';
import { resolveVideoUrl } from './coursePlayerHelpers';

const LessonAiMentorTab = lazy(() =>
  import('../player/LessonAiMentorTab').then((m) => ({ default: m.LessonAiMentorTab || m.default }))
);

export function LessonWorkspaceTabs({
  isExamFocusActive,
  hasAiAccess,
  aiStatus,
  activeTab,
  setActiveTab,
  isCurrentLessonLocked,
  activeLesson,
  activeLessonLiveRating,
  activeCourse,
  courseContent,
  allLessons,
  currentUser,
  currentVideoTime,
  setActivePage,
  handleLessonSwitch,
  handleSeekToTime,
  // Quiz & Exam
  quizData,
  cooldownRemainingSeconds,
  formatCooldownTime,
  quizResult,
  isExamStarted,
  handleStartExam,
  examStrikes,
  examTimerSeconds,
  formatExamTime,
  isFullscreenExam,
  toggleFullscreenExam,
  proctorToast,
  triggerProctorToast,
  selectedAnswers,
  handleSelectOption,
  examTerminated,
  handleSubmitQuiz,
  isSubmittingQuiz,
  handleRetakeQuiz,
  examQuestionIdx,
  handleExamQuestionIdxChange,
  loadEarnedCertificate,
  setShowCompletionCelebration,
  // Q&A
  questionsList,
  newQuestionText,
  setNewQuestionText,
  includeTimestampInQuestion,
  setIncludeTimestampInQuestion,
  handleAddQuestion,
  handleEditQuestion,
  handleDeleteQuestion,
  // Notes
  notesList,
  newNoteText,
  setNewNoteText,
  handleAddNote,
  handleDeleteNote,
  isSavingNote,
  noteError,
  handleSaveSummaryToNotes,
}) {
  const quizBadge = (quizData?.questions?.length || activeLesson?.quiz?.questions?.length || (activeLesson?.hasQuiz ? 1 : 0)) || null;
  const resourcesBadge = activeLesson?.resources?.length > 0
    ? `${activeLesson.resources.length} ფაილი`
    : (activeLesson?.id === 'les-1' ? '2 ფაილი' : null);

  const tabs = hasAiAccess
    ? [
        { id: 'ai', label: 'სასწავლო სტუდია', icon: Bot, badge: null, isAiTab: true },
        { id: 'overview', label: 'მიმოხილვა', icon: BookOpen, badge: null },
        { id: 'quiz', label: 'გამოცდა / ქვიზი', icon: HelpCircle, badge: quizBadge },
        { id: 'resources', label: 'რესურსები', icon: Download, badge: resourcesBadge },
        { id: 'qa', label: 'კითხვა-პასუხი', icon: MessageSquare, badge: questionsList.length },
        { id: 'notes', label: 'ჩანაწერები', icon: FileText, badge: notesList.length },
      ]
    : [
        { id: 'overview', label: 'მიმოხილვა', icon: BookOpen, badge: null },
        { id: 'quiz', label: 'გამოცდა / ქვიზი', icon: HelpCircle, badge: quizBadge },
        { id: 'resources', label: 'რესურსები', icon: Download, badge: resourcesBadge },
        { id: 'qa', label: 'კითხვა-პასუხი', icon: MessageSquare, badge: questionsList.length },
        { id: 'notes', label: 'ჩანაწერები', icon: FileText, badge: notesList.length },
        { id: 'ai', label: 'სასწავლო სტუდია', icon: Bot, badge: null, isAiTab: true },
      ];

  return (
    <div className="rounded-2xl p-3 sm:p-6 bg-white border border-[#E2E8F0] shadow-unar-card transition-all duration-300 space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center border-b border-[#E2E8F0] gap-1.5 sm:gap-2 pb-3.5 text-[11px] sm:text-[13px] font-semibold">
        {isExamFocusActive ? (
          <div className="w-full flex items-center justify-between gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-[#7C3AED] text-white font-bold inline-flex items-center gap-2 shadow-sm">
              <HelpCircle className="w-4 h-4 text-white" />
              <span>გამოცდა / ქვიზი — მიმდინარე სესია</span>
            </span>
            <span className="text-[11px] text-[#464555] font-medium">
              სხვა ჩანართები დროებით დაბლოკილია
            </span>
          </div>
        ) : tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          if (tab.isAiTab) {
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`${hasAiAccess ? '' : 'xl:ml-auto '}px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#7C3AED] text-white font-bold border-[#6D28D9] shadow-unar-float'
                    : 'bg-[#F4F4F6] hover:bg-[#E0E7FF] text-[#7C3AED] border-[#C7C4D8]/60'
                }`}
              >
                {hasAiAccess ? (
                  <Sparkles className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[#7C3AED]'}`} />
                ) : (
                  <Lock className={`w-3.5 h-3.5 ${isActive ? 'text-amber-300' : 'text-[#7C3AED]'}`} />
                )}
                <span>{tab.label}</span>
                {!hasAiAccess && (
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-extrabold uppercase tracking-wider leading-none ${
                    isActive ? 'bg-white/20 text-white' : 'bg-[#7C3AED] text-white'
                  }`}>
                    PRO
                  </span>
                )}
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#7C3AED] text-white font-bold shadow-sm'
                  : 'text-[#464555] hover:text-[#0B0719] hover:bg-[#F4F4F6] border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#464555]'}`} />
              <span>{tab.label}</span>
              {tab.badge !== null && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-white/20 text-white font-bold' : 'bg-[#EEEEF2] text-[#6D28D9] font-semibold'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* If current lesson is locked */}
      {isCurrentLessonLocked ? (
        <div className="p-10 text-center bg-[#F4F4F6] rounded-2xl border border-[#E2E8F0] space-y-3 animate-in fade-in">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h4 className="font-bold text-base text-[#0B0719]">მასალები და ქვიზი დაბლოკილია</h4>
          <p className="text-xs text-[#464555] max-w-md mx-auto leading-relaxed">
            ამ ლექციის ქვიზზე, გადმოსაწერ რესურსებსა და მასალებზე წვდომა შეზღუდულია, სანამ წინა ლექციას არ გაივლით და არ მონიშნავთ დასრულებულად.
          </p>
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <LessonOverviewTab
              activeLesson={activeLesson}
              liveRating={activeLessonLiveRating}
              showAiPromo={!hasAiAccess && aiStatus?.isEnabled !== false && aiStatus?.requiresAiSubscription !== false}
              setActivePage={setActivePage}
            />
          )}

          {activeTab === 'quiz' && (
            <ExamEnvironmentView
              quizData={quizData}
              cooldownRemainingSeconds={cooldownRemainingSeconds}
              formatCooldownTime={formatCooldownTime}
              quizResult={quizResult}
              activeLesson={activeLesson}
              allLessons={allLessons}
              handleLessonSwitch={handleLessonSwitch}
              setActiveTab={setActiveTab}
              isExamStarted={isExamStarted}
              handleStartExam={handleStartExam}
              examStrikes={examStrikes}
              examTimerSeconds={examTimerSeconds}
              formatExamTime={formatExamTime}
              isFullscreenExam={isFullscreenExam}
              toggleFullscreenExam={toggleFullscreenExam}
              proctorToast={proctorToast}
              triggerProctorToast={triggerProctorToast}
              selectedAnswers={selectedAnswers}
              handleSelectOption={handleSelectOption}
              examTerminated={examTerminated}
              handleSubmitQuiz={handleSubmitQuiz}
              isSubmittingQuiz={isSubmittingQuiz}
              handleRetakeQuiz={handleRetakeQuiz}
              courseContent={courseContent}
              controlledQuestionIdx={examQuestionIdx}
              setControlledQuestionIdx={handleExamQuestionIdxChange}
              loadEarnedCertificate={loadEarnedCertificate}
              setShowCompletionCelebration={setShowCompletionCelebration}
            />
          )}

          {activeTab === 'resources' && (
            <LessonResourcesTab activeLesson={activeLesson} resolveVideoUrl={resolveVideoUrl} />
          )}

          {activeTab === 'qa' && (
            <LessonQaTab
              questionsList={questionsList}
              currentUser={currentUser}
              newQuestionText={newQuestionText}
              setNewQuestionText={setNewQuestionText}
              includeTimestampInQuestion={includeTimestampInQuestion}
              setIncludeTimestampInQuestion={setIncludeTimestampInQuestion}
              currentVideoTime={currentVideoTime}
              handleAddQuestion={handleAddQuestion}
              handleEditQuestion={handleEditQuestion}
              handleDeleteQuestion={handleDeleteQuestion}
              handleSeekToTime={handleSeekToTime}
              formatSeconds={formatSeconds}
            />
          )}

          {activeTab === 'notes' && (
            <LessonNotesTab
              notesList={notesList}
              newNoteText={newNoteText}
              setNewNoteText={setNewNoteText}
              currentVideoTime={currentVideoTime}
              handleAddNote={handleAddNote}
              handleDeleteNote={handleDeleteNote}
              isSavingNote={isSavingNote}
              noteError={noteError}
              handleSeekToTime={handleSeekToTime}
              formatSeconds={formatSeconds}
            />
          )}

          {activeTab === 'ai' && (
            <Suspense
              fallback={
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 flex items-center justify-center gap-2.5 text-xs font-bold text-[#464555]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9]" />
                  <span>AI სტუდია იტვირთება...</span>
                </div>
              }
            >
              <LessonAiMentorTab
                courseId={activeCourse?.courseId || activeCourse?.id}
                lessonId={activeLesson?.id}
                lessonTitle={activeLesson?.title}
                hasVideo={Boolean(activeLesson?.videoUrl)}
                isOpenAccess={Boolean(activeCourse?.isOpenAccess)}
                canRefreshMaterials={currentUser?.role === 'Admin' || currentUser?.role === 'Instructor'}
                currentVideoTime={currentVideoTime}
                handleSeekToTime={handleSeekToTime}
                formatSeconds={formatSeconds}
                setActivePage={setActivePage}
                onSaveSummaryToNotes={handleSaveSummaryToNotes}
              />
            </Suspense>
          )}
        </>
      )}
    </div>
  );
}
