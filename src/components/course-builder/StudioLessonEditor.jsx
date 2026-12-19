import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Eye,
  HelpCircle,
  Trash2,
  Video,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { LessonMediaUploader } from './LessonMediaUploader';
import { QuizBuilderModal } from './QuizBuilderModal';

export function StudioLessonEditor({
  sIdx,
  lIdx,
  section,
  lesson,
  sections,
  setSections,
  handleLessonChange,
  handleDuplicateLesson,
  handleRemoveLesson,
  onBackToListMobile,
  onNavigatePrev,
  onNavigateNext,
  hasPrev,
  hasNext,
  // Media uploader props
  uploadingKey,
  uploadProgress,
  uploadNotice,
  setUploadNotice,
  uploadingProgressMap,
  analyzingAiMap,
  uploadNotices,
  setUploadNotices,
  handleVideoUpload,
  handleRetryAiAnalysis,
  uploadingResourceKey,
  handleResourceUpload,
  handleRemoveResource,
  // Quiz builder props
  expandedQuizKey,
  setExpandedQuizKey,
  handleToggleQuiz,
  handleAddQuizQuestion,
  handleRemoveQuizQuestion,
  handleQuizQuestionChange,
  handleAddQuizOption,
  handleRemoveQuizOption,
  handleQuizOptionChange,
  handleSetCorrectOption,
  validationErrors = {},
}) {
  const isQuizOnly = lesson?.lessonType === 'Quiz';
  const [editorTab, setEditorTab] = useState(isQuizOnly ? 'quiz' : 'media');
  const [dragOverVideo, setDragOverVideo] = useState(false);

  const lessonKey = `${sIdx}-${lIdx}`;

  useEffect(() => {
    setEditorTab(isQuizOnly ? 'quiz' : 'media');
  }, [lessonKey, isQuizOnly]);

  if (!lesson || !section) {
    return (
      <div className="bg-[#FAFAFB] rounded-2xl border border-dashed border-[#E2E8F0] p-12 text-center space-y-2">
        <p className="font-bold text-sm text-[#0B0719]">აირჩიეთ ლექცია მარცხენა სიიდან</p>
        <p className="text-xs text-[#464555]">
          ან დაამატეთ ახალი ლექცია / ჩააგდეთ ვიდეო ფაილები პირდაპირ მოდულში.
        </p>
      </div>
    );
  }

  const hasVideo = Boolean(lesson.videoUrl && lesson.videoUrl.trim());
  const isUploading =
    (uploadingProgressMap && uploadingProgressMap[lessonKey] !== undefined) ||
    uploadingKey === lessonKey;
  const quizCount = lesson.quiz?.questions?.length || 0;
  const resourcesCount = lesson.resources?.length || 0;

  const handleFileDropOnEditor = (e) => {
    e.preventDefault();
    setDragOverVideo(false);
    if (isQuizOnly) return;
    const file = Array.from(e.dataTransfer?.files || []).find((f) =>
      f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v)$/i.test(f.name)
    );
    if (file && handleVideoUpload) {
      setEditorTab('media');
      handleVideoUpload(sIdx, lIdx, file, lesson.title || '');
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (!isQuizOnly && e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setDragOverVideo(true);
        }
      }}
      onDragLeave={() => setDragOverVideo(false)}
      onDrop={handleFileDropOnEditor}
      className={`bg-white rounded-2xl border transition-all flex flex-col ${
        dragOverVideo
          ? 'border-[#7C3AED] ring-4 ring-violet-100'
          : 'border-[#E2E8F0] shadow-xs'
      }`}
    >
      {/* Top Bar */}
      <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#FAFAFB] rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToListMobile}
            className="lg:hidden px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-bold text-[#0B0719] inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>სტრუქტურა</span>
          </button>

          <span className="px-2.5 py-1 rounded-lg bg-[#7C3AED] text-white text-[11px] font-black shrink-0">
            {sIdx + 1}.{lIdx + 1}
          </span>
          <span className="text-xs font-bold text-[#464555] truncate">
            {section.title || `მოდული ${sIdx + 1}`}
          </span>

          {isUploading ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-[#6D28D9] text-[10px] font-bold">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>იტვირთება...</span>
            </span>
          ) : !isQuizOnly && hasVideo ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#006C49] text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3" />
              <span>მზადაა</span>
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isQuizOnly && (
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] cursor-pointer text-[11px] text-[#0B0719] font-bold select-none hover:border-[#7C3AED]/50">
              <input
                type="checkbox"
                checked={Boolean(lesson.isFreePreview)}
                onChange={(e) => handleLessonChange(sIdx, lIdx, 'isFreePreview', e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#7C3AED]"
              />
              <Eye className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span className="hidden sm:inline">უფასო ნახვა</span>
            </label>
          )}

          {handleDuplicateLesson && (
            <button
              type="button"
              onClick={() => handleDuplicateLesson(sIdx, lIdx)}
              className="p-2 rounded-xl bg-white border border-[#E2E8F0] text-[#464555] hover:text-[#6D28D9] hover:border-[#7C3AED]/40 transition-colors cursor-pointer"
              title="ლექციის დუბლირება"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => handleRemoveLesson(sIdx, lIdx)}
            className="p-2 rounded-xl bg-white border border-[#E2E8F0] text-gray-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
            title="ლექციის წაშლა"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Editor Body */}
      <div className="p-5 sm:p-6 space-y-5 flex-1">
        {/* Clean Notion-style Title & Short Summary */}
        <div className="space-y-3">
          {Boolean(analyzingAiMap?.[lessonKey]) && (
            <div className="px-4 py-2.5 rounded-xl bg-violet-50 border border-violet-200 text-[#6D28D9] text-xs font-bold flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>AI აანალიზებს ვიდეოს — ავტომატურად შეივსება სათაური, აღწერა და ტესტის კითხვების ბანკი...</span>
            </div>
          )}
          <div>
            <label className="block text-[11px] font-bold text-[#464555] mb-1">
              {isQuizOnly ? 'ფინალური გამოცდის სათაური *' : 'ლექციის სათაური *'}
            </label>
            <input
              type="text"
              value={lesson.title || ''}
              onChange={(e) => handleLessonChange(sIdx, lIdx, 'title', e.target.value)}
              placeholder={isQuizOnly ? 'მაგ: მოდული 1 — შემაჯამებელი გამოცდა' : 'მაგ: React კომპონენტები და Props'}
              required
              className={`w-full px-4 py-3 rounded-xl border text-sm sm:text-base font-bold text-[#0B0719] outline-none transition-all ${
                validationErrors[`lesson-${sIdx}-${lIdx}-title`]
                  ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200'
                  : 'border-[#E2E8F0] bg-white focus:border-[#7C3AED] focus:ring-2 focus:ring-violet-100'
              }`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#464555] mb-1">
              {isQuizOnly ? 'გამოცდის ინსტრუქცია სტუდენტისთვის *' : 'მოკლე აღწერა (რას ისწავლის სტუდენტი) *'}
            </label>
            <input
              type="text"
              value={lesson.contentText || ''}
              onChange={(e) => handleLessonChange(sIdx, lIdx, 'contentText', e.target.value)}
              placeholder={
                isQuizOnly
                  ? 'მაგ: უპასუხეთ ყველა კითხვას მოდულის წარმატებით დასასრულებლად.'
                  : 'მაგ: ამ ლექციაში ვსწავლობთ კომპონენტების აგებას და მონაცემების გადაცემას.'
              }
              required
              className={`w-full px-4 py-2.5 rounded-xl border text-xs sm:text-sm text-[#0B0719] outline-none transition-all ${
                validationErrors[`lesson-${sIdx}-${lIdx}-content`]
                  ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200'
                  : 'border-[#E2E8F0] bg-[#FAFAFB] focus:bg-white focus:border-[#7C3AED]'
              }`}
            />
          </div>
        </div>

        {/* Clean 2-Tab Switcher inside the Focused Editor */}
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
          {!isQuizOnly && (
            <button
              type="button"
              onClick={() => setEditorTab('media')}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                editorTab === 'media'
                  ? 'bg-[#0B0719] text-white shadow-xs'
                  : 'bg-[#F4F4F6] text-[#464555] hover:bg-[#E4E4E9]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>ვიდეო & მასალები</span>
              {resourcesCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
                  +{resourcesCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditorTab('quiz');
              if (setExpandedQuizKey) setExpandedQuizKey(lessonKey);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              editorTab === 'quiz'
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'bg-[#F4F4F6] text-[#464555] hover:bg-[#E4E4E9]'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{isQuizOnly ? 'გამოცდის კითხვები' : 'ტესტი / ქვიზი'}</span>
            {quizCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  editorTab === 'quiz' ? 'bg-white/25 text-white' : 'bg-violet-100 text-[#6D28D9]'
                }`}
              >
                {quizCount}
              </span>
            )}
          </button>

          {isQuizOnly && (
            <button
              type="button"
              onClick={() => setEditorTab('media')}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                editorTab === 'media'
                  ? 'bg-[#0B0719] text-white shadow-xs'
                  : 'bg-[#F4F4F6] text-[#464555] hover:bg-[#E4E4E9]'
              }`}
            >
              <span>დამატებითი ფაილები ({resourcesCount})</span>
            </button>
          )}
        </div>

        {/* Active Tab Content */}
        {editorTab === 'media' ? (
          <LessonMediaUploader
            sIdx={sIdx}
            lIdx={lIdx}
            lesson={lesson}
            handleLessonChange={handleLessonChange}
            uploadingKey={uploadingKey}
            uploadProgress={uploadProgress}
            uploadNotice={uploadNotice}
            setUploadNotice={setUploadNotice}
            uploadingProgressMap={uploadingProgressMap}
            analyzingAiMap={analyzingAiMap}
            uploadNotices={uploadNotices}
            setUploadNotices={setUploadNotices}
            handleVideoUpload={handleVideoUpload}
            handleRetryAiAnalysis={handleRetryAiAnalysis}
            uploadingResourceKey={uploadingResourceKey}
            handleResourceUpload={handleResourceUpload}
            handleRemoveResource={handleRemoveResource}
            videoHasError={Boolean(validationErrors[`lesson-${sIdx}-${lIdx}-video`])}
          />
        ) : (
          <QuizBuilderModal
            sIdx={sIdx}
            lIdx={lIdx}
            lesson={lesson}
            sections={sections}
            setSections={setSections}
            expandedQuizKey={expandedQuizKey || lessonKey}
            setExpandedQuizKey={setExpandedQuizKey}
            handleToggleQuiz={handleToggleQuiz}
            handleAddQuizQuestion={handleAddQuizQuestion}
            handleRemoveQuizQuestion={handleRemoveQuizQuestion}
            handleQuizQuestionChange={handleQuizQuestionChange}
            handleAddQuizOption={handleAddQuizOption}
            handleRemoveQuizOption={handleRemoveQuizOption}
            handleQuizOptionChange={handleQuizOptionChange}
            handleSetCorrectOption={handleSetCorrectOption}
            isAiAnalyzing={Boolean(analyzingAiMap?.[lessonKey])}
          />
        )}
      </div>

      {/* Prev / Next Lesson Quick Stepper */}
      <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#FAFAFB] rounded-b-2xl flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={!hasPrev}
          onClick={onNavigatePrev}
          className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0B0719] hover:border-[#7C3AED]/50 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>წინა ლექცია</span>
        </button>

        <button
          type="button"
          disabled={!hasNext}
          onClick={onNavigateNext}
          className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0B0719] hover:border-[#7C3AED]/50 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>შემდეგი ლექცია</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
export default StudioLessonEditor;
