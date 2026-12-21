import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  HelpCircle,
  Save,
  Sparkles,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Video,
  UploadCloud,
  Loader2,
  CheckCircle2,
  Eye,
  Bot,
  PenLine,
  FolderOpen,
} from 'lucide-react';
import { StudioLessonEditor } from './StudioLessonEditor';
import { MediaLibraryModal } from './MediaLibraryModal';

export function CurriculumBuilder({
  sections,
  setSections,
  handleAddSection,
  handleRemoveSection,
  handleMoveSection,
  handleReorderSection,
  handleSectionTitleChange,
  handleAddLesson,
  handleDuplicateLesson,
  handleAddFinalExam,
  handleRemoveLesson,
  handleMoveLesson,
  handleReorderLesson,
  handleLessonChange,
  handleBackToDetails,
  // LessonMediaUploader props
  uploadingKey,
  uploadProgress,
  uploadNotice,
  setUploadNotice,
  uploadingProgressMap,
  analyzingAiMap = {},
  uploadNotices,
  setUploadNotices,
  handleVideoUpload,
  handleRetryAiAnalysis,
  handleAttachMediaAsset,
  autoAiQuizEnabled = true,
  setAutoAiQuizEnabled,
  uploadingResourceKey,
  handleResourceUpload,
  handleRemoveResource,
  // QuizBuilderModal props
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
  // Submit actions
  handleSubmitCourse,
  submitting,
  loadingCourse,
  isEditing,
  currentUser,
  searchQuery = '',
  validationErrors = {},
  validationFocusTarget = null,
}) {
  const [selected, setSelected] = useState({ sIdx: 0, lIdx: 0 });
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'editor'
  const [collapsedSections, setCollapsedSections] = useState({});
  const [quickTitles, setQuickTitles] = useState({});
  const [dragState, setDragState] = useState(null); // { type: 'section'|'lesson', sIdx, lIdx? }
  const [dragOverModuleIdx, setDragOverModuleIdx] = useState(null);
  const [mediaLibraryOpen, setMediaLibraryOpen] = useState(false);

  // Keep selected coordinates valid if sections/lessons are deleted
  const safeSIdx = Math.max(0, Math.min(selected.sIdx, Math.max(0, sections.length - 1)));
  const activeSection = sections[safeSIdx] || sections[0];
  const safeLIdx = Math.max(
    0,
    Math.min(selected.lIdx, Math.max(0, (activeSection?.lessons?.length || 1) - 1))
  );
  const activeLesson = activeSection?.lessons?.[safeLIdx] || null;

  useEffect(() => {
    if (!validationFocusTarget) return;
    const { sIdx, lIdx } = validationFocusTarget;
    if (sIdx !== undefined) {
      setCollapsedSections((prev) => ({ ...prev, [sIdx]: false }));
      setSelected({ sIdx, lIdx: lIdx ?? 0 });
      setMobileView('editor');
    }
  }, [validationFocusTarget]);

  const flatLessons = useMemo(() => {
    const list = [];
    sections.forEach((sec, sIdx) => {
      (sec.lessons || []).forEach((_, lIdx) => {
        list.push({ sIdx, lIdx });
      });
    });
    return list;
  }, [sections]);

  const currentFlatIndex = flatLessons.findIndex(
    (item) => item.sIdx === safeSIdx && item.lIdx === safeLIdx
  );

  const selectLesson = (sIdx, lIdx) => {
    setSelected({ sIdx, lIdx });
    setMobileView('editor');
  };

  const handleQuickAddLesson = (sIdx) => {
    const raw = (quickTitles[sIdx] || '').trim();
    const nextIdx = sections[sIdx]?.lessons?.length || 0;
    handleAddLesson(sIdx, raw);
    setQuickTitles((prev) => ({ ...prev, [sIdx]: '' }));
    setCollapsedSections((prev) => ({ ...prev, [sIdx]: false }));
    selectLesson(sIdx, nextIdx);
  };

  const handleBulkVideoFiles = (sIdx, fileList) => {
    const videoFiles = Array.from(fileList || []).filter(
      (f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v)$/i.test(f.name)
    );
    if (videoFiles.length === 0) return;

    // Sort naturally by filename (01_, 02_, ...)
    videoFiles.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

    const currentLessons = sections[sIdx]?.lessons || [];
    const canReuseFirstEmpty =
      currentLessons.length === 1 &&
      !currentLessons[0].title?.trim() &&
      !currentLessons[0].videoUrl?.trim() &&
      currentLessons[0].lessonType !== 'Quiz';

    const startIdx = canReuseFirstEmpty ? 0 : currentLessons.length;
    const uploadQueue = videoFiles.map((file, offset) => ({
      lIdx: startIdx + offset,
      file,
      title: '',
    }));

    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== sIdx) return sec;
        const base = canReuseFirstEmpty ? [] : [...(sec.lessons || [])];
        videoFiles.forEach((_, offset) => {
          const isFirstCourseLesson = sIdx === 0 && base.length === 0;
          base.push({
            id: `les-${Date.now()}-${offset}-${Math.random().toString(36).slice(2, 5)}`,
            title: '',
            videoUrl: '',
            durationMinutes: 0,
            contentText: '',
            isFreePreview: isFirstCourseLesson,
            lessonType: 'Video',
            orderIndex: base.length + 1,
            resources: [],
            quiz: null,
          });
        });
        return { ...sec, lessons: base };
      })
    );

    setCollapsedSections((prev) => ({ ...prev, [sIdx]: false }));
    selectLesson(sIdx, startIdx);

    // Kick off concurrent uploads on next tick after state commit
    setTimeout(() => {
      uploadQueue.forEach(({ lIdx, file, title }) => {
        handleVideoUpload?.(sIdx, lIdx, file, title);
      });
    }, 30);
  };

  const onDropOnLesson = (targetSIdx, targetLIdx) => {
    if (!dragState) return;
    if (dragState.type === 'lesson') {
      if (handleReorderLesson) {
        handleReorderLesson(dragState.sIdx, dragState.lIdx, targetSIdx, targetLIdx);
      } else if (dragState.sIdx === targetSIdx && handleMoveLesson) {
        handleMoveLesson(targetSIdx, dragState.lIdx, targetLIdx - dragState.lIdx);
      }
      setSelected({ sIdx: targetSIdx, lIdx: targetLIdx });
    }
    setDragState(null);
  };

  const onDropOnSection = (targetSIdx) => {
    if (!dragState) return;
    if (dragState.type === 'section') {
      if (handleReorderSection) {
        handleReorderSection(dragState.sIdx, targetSIdx);
      } else if (handleMoveSection) {
        handleMoveSection(dragState.sIdx, targetSIdx - dragState.sIdx);
      }
      setSelected({ sIdx: targetSIdx, lIdx: 0 });
    } else if (dragState.type === 'lesson' && dragState.sIdx !== targetSIdx) {
      const targetLen = sections[targetSIdx]?.lessons?.length || 0;
      handleReorderLesson?.(dragState.sIdx, dragState.lIdx, targetSIdx, targetLen);
      setSelected({ sIdx: targetSIdx, lIdx: targetLen });
    }
    setDragState(null);
  };

  const query = (searchQuery || '').trim().toLowerCase();

  return (
    <div className="space-y-5">
      {/* Studio Top Header */}
      <div className="bg-white px-5 py-4 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-poppins font-bold text-lg text-[#0B0719] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#7C3AED]" />
            <span>სასწავლო გეგმის სტუდია</span>
          </h3>
          <p className="text-xs text-[#464555] mt-0.5">
            აირჩიეთ ლექცია მარცხნივ დაარედაქტირეთ მარჯვნივ — ან ჩააგდეთ ვიდეო ფაილები პირდაპირ მოდულში.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* AI Quiz vs Manual Quiz Mode Toggle (saves AI tokens when instructor writes quizzes manually) */}
          {setAutoAiQuizEnabled && (
            <div
              className="inline-flex items-center p-1 rounded-full bg-[#F4F4F6] border border-[#E2E8F0]"
              title="თუ ხელით შეყვანას აირჩევთ, AI ქვიზების გენერაციაზე ტოკენები აღარ დაიხარჯება"
            >
              <button
                type="button"
                onClick={() => setAutoAiQuizEnabled(true)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                  autoAiQuizEnabled
                    ? 'bg-[#7C3AED] text-white shadow-xs'
                    : 'text-[#464555] hover:text-[#0B0719]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>AI ქვიზები</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoAiQuizEnabled(false)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                  !autoAiQuizEnabled
                    ? 'bg-[#0B0719] text-white shadow-xs'
                    : 'text-[#464555] hover:text-[#0B0719]'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>ჩემით შევიყვან</span>
              </button>
            </div>
          )}

          {handleAttachMediaAsset && (
            <button
              type="button"
              onClick={() => setMediaLibraryOpen(true)}
              className="px-3.5 py-2 rounded-full bg-white hover:bg-[#F4F4F6] text-[#0B0719] border border-[#E2E8F0] font-bold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              title="უკვე ატვირთული ვიდეოს მიბმა 0 ტოკენით"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span>ჩემი ვიდეოები</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const nextSecIdx = sections.length;
              handleAddSection();
              selectLesson(nextSecIdx, 0);
            }}
            className="px-4 py-2 rounded-full bg-violet-50 hover:bg-violet-100 text-[#6D28D9] border border-violet-200 font-bold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>ახალი მოდული</span>
          </button>
        </div>
      </div>

      {/* 2-Column Master-Detail Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL (35% -> 5 cols): Compact Course Outline with Drag & Drop + Quick Add + Bulk Drop */}
        <div
          className={`lg:col-span-5 space-y-3.5 ${
            mobileView === 'editor' ? 'hidden lg:block' : 'block'
          }`}
        >
          {sections.map((section, sIdx) => {
            const isCollapsed = Boolean(collapsedSections[sIdx]) && !query;
            const secMinutes = (section.lessons || []).reduce(
              (sum, l) => sum + (parseInt(l.durationMinutes, 10) || 0),
              0
            );
            const matchingLessons = (section.lessons || []).filter(
              (l) =>
                !query ||
                (l.title || '').toLowerCase().includes(query) ||
                (section.title || '').toLowerCase().includes(query)
            );
            if (query && matchingLessons.length === 0) return null;

            return (
              <div
                key={section.id || sIdx}
                draggable
                onDragStart={(e) => {
                  if (e.target.closest('[data-lesson-row="true"]')) return;
                  setDragState({ type: 'section', sIdx });
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer?.types?.includes('Files')) {
                    setDragOverModuleIdx(sIdx);
                  }
                }}
                onDragLeave={() => setDragOverModuleIdx((prev) => (prev === sIdx ? null : prev))}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverModuleIdx(null);
                  if (e.dataTransfer?.files?.length > 0) {
                    handleBulkVideoFiles(sIdx, e.dataTransfer.files);
                    return;
                  }
                  onDropOnSection(sIdx);
                }}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  dragOverModuleIdx === sIdx
                    ? 'border-[#7C3AED] bg-violet-50/60 ring-2 ring-violet-200'
                    : 'border-[#E2E8F0] bg-[#FAFAFB]'
                }`}
              >
                {/* Module Header */}
                <div className="px-3.5 py-3 bg-white border-b border-[#E2E8F0] flex items-center gap-2">
                  <GripVertical
                    className="w-4 h-4 text-gray-300 hover:text-[#6D28D9] cursor-grab shrink-0"
                    title="მოდულის გადაადგილება"
                  />
                  <span className="w-6 h-6 rounded-md bg-[#7C3AED] text-white font-black text-[11px] flex items-center justify-center shrink-0">
                    {sIdx + 1}
                  </span>
                  <input
                    type="text"
                    value={section.title || ''}
                    onChange={(e) => handleSectionTitleChange(sIdx, e.target.value)}
                    placeholder={`მოდული ${sIdx + 1}-ის სათაური *`}
                    required
                    className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs font-bold text-[#0B0719] outline-none ${
                      validationErrors[`section-${sIdx}-title`]
                        ? 'border-rose-400 bg-rose-50/40'
                        : 'border-transparent hover:border-[#E2E8F0] focus:border-[#7C3AED] focus:bg-white bg-transparent'
                    }`}
                  />
                  <span className="text-[10px] font-bold text-[#777587] shrink-0 hidden sm:inline">
                    {secMinutes > 0 ? `${secMinutes} წთ` : `${section.lessons?.length || 0} ლექც.`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSections((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))
                    }
                    className="p-1 text-[#464555] hover:text-[#0B0719] cursor-pointer"
                    title={isCollapsed ? 'გაშლა' : 'ჩაკეცვა'}
                  >
                    {isCollapsed ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(sIdx)}
                    className="p-1 text-gray-400 hover:text-rose-600 cursor-pointer"
                    title="მოდულის წაშლა"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Lessons Compact List */}
                {!isCollapsed && (
                  <div className="p-2.5 space-y-1.5">
                    {(section.lessons || []).map((lesson, lIdx) => {
                      if (
                        query &&
                        !(lesson.title || '').toLowerCase().includes(query) &&
                        !(section.title || '').toLowerCase().includes(query)
                      ) {
                        return null;
                      }

                      const lessonKey = `${sIdx}-${lIdx}`;
                      const isSelected = safeSIdx === sIdx && safeLIdx === lIdx;
                      const isQuizOnly = lesson.lessonType === 'Quiz';
                      const hasVideo = Boolean(lesson.videoUrl && lesson.videoUrl.trim());
                      const isUploading =
                        (uploadingProgressMap && uploadingProgressMap[lessonKey] !== undefined) ||
                        uploadingKey === lessonKey;
                      const isAiAnalyzing = Boolean(analyzingAiMap?.[lessonKey]);
                      const hasErr =
                        validationErrors[`lesson-${sIdx}-${lIdx}-title`] ||
                        validationErrors[`lesson-${sIdx}-${lIdx}-content`] ||
                        validationErrors[`lesson-${sIdx}-${lIdx}-video`];

                      return (
                        <div
                          key={lesson.id || lIdx}
                          data-lesson-row="true"
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDragState({ type: 'lesson', sIdx, lIdx });
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (e.dataTransfer?.files?.length > 0) {
                              handleBulkVideoFiles(sIdx, e.dataTransfer.files);
                              return;
                            }
                            onDropOnLesson(sIdx, lIdx);
                          }}
                          onClick={() => selectLesson(sIdx, lIdx)}
                          className={`px-3 py-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#7C3AED] text-white border-[#7C3AED] shadow-sm'
                              : hasErr
                                ? 'bg-rose-50/70 border-rose-300 text-[#0B0719]'
                                : 'bg-white border-[#E2E8F0] text-[#0B0719] hover:border-[#7C3AED]/50'
                          }`}
                        >
                          <GripVertical
                            className={`w-3.5 h-3.5 shrink-0 cursor-grab ${
                              isSelected ? 'text-white/70' : 'text-gray-300'
                            }`}
                          />
                          <span
                            className={`text-[10px] font-black px-1.5 py-0.5 rounded shrink-0 ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-[#F4F4F6] text-[#6D28D9]'
                            }`}
                          >
                            {sIdx + 1}.{lIdx + 1}
                          </span>
                          {isQuizOnly ? (
                            <HelpCircle
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSelected ? 'text-white' : 'text-purple-600'
                              }`}
                            />
                          ) : (
                            <Video
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSelected
                                  ? 'text-white'
                                  : hasVideo
                                    ? 'text-[#006C49]'
                                    : 'text-amber-500'
                              }`}
                            />
                          )}

                          <span
                            className={`flex-1 min-w-0 text-xs font-bold truncate ${
                              isSelected
                                ? 'text-white'
                                : lesson.title
                                  ? 'text-[#0B0719]'
                                  : 'text-[#777587] font-medium'
                            }`}
                          >
                            {lesson.title || (isQuizOnly ? 'უსათაურო გამოცდა' : 'უსათაურო ლექცია')}
                          </span>

                          {/* Clean 1-Indicator Status */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {lesson.isFreePreview && !isQuizOnly && (
                              <Eye
                                className={`w-3 h-3 ${isSelected ? 'text-white/80' : 'text-[#7C3AED]'}`}
                                title="უფასო ნახვა"
                              />
                            )}
                            {isUploading || isAiAnalyzing ? (
                              <Loader2
                                className={`w-3.5 h-3.5 animate-spin ${
                                  isSelected ? 'text-white' : 'text-[#7C3AED]'
                                }`}
                                title={isUploading ? 'იტვირთება...' : 'AI ამუშავებს...'}
                              />
                            ) : isQuizOnly ? (
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isSelected ? 'bg-white' : 'bg-purple-500'
                                }`}
                                title="ტესტი / გამოცდა"
                              />
                            ) : hasVideo ? (
                              <CheckCircle2
                                className={`w-3.5 h-3.5 ${
                                  isSelected ? 'text-emerald-200' : 'text-[#006C49]'
                                }`}
                                title="ვიდეო ატვირთულია"
                              />
                            ) : (
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isSelected ? 'bg-amber-300' : 'bg-amber-400'
                                }`}
                                title="ვიდეო ასატვირთია"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Quick Add Input (Enter to create & open!) + Bulk Video Upload + Exam */}
                    <div className="pt-2 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={quickTitles[sIdx] || ''}
                          onChange={(e) =>
                            setQuickTitles((prev) => ({ ...prev, [sIdx]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickAddLesson(sIdx);
                            }
                          }}
                          placeholder="+ ახალი ლექციის სახელი (Enter)..."
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#7C3AED] outline-none text-xs text-[#0B0719]"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickAddLesson(sIdx)}
                          className="px-3 py-2 rounded-xl bg-[#0B0719] hover:bg-[#7C3AED] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                          title="ლექციის დამატება"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="flex-1 py-1.5 px-2.5 rounded-xl border border-dashed border-violet-300 hover:border-[#7C3AED] bg-white hover:bg-violet-50/50 text-[#6D28D9] text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>ვიდეოების ჩაყრა</span>
                          <input
                            type="file"
                            accept="video/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              handleBulkVideoFiles(sIdx, e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = sections[sIdx]?.lessons?.length || 0;
                            handleAddFinalExam(sIdx);
                            setCollapsedSections((prev) => ({ ...prev, [sIdx]: false }));
                            selectLesson(sIdx, nextIdx);
                            if (setExpandedQuizKey) setExpandedQuizKey(`${sIdx}-${nextIdx}`);
                          }}
                          className="py-1.5 px-3 rounded-xl border border-dashed border-purple-300 hover:border-purple-500 bg-purple-50/40 hover:bg-purple-100/50 text-purple-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>+ გამოცდა</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* RIGHT PANEL (65% -> 7 cols): Focused Single-Lesson Studio Editor */}
        <div
          className={`lg:col-span-7 lg:sticky lg:top-24 ${
            mobileView === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          <StudioLessonEditor
            sIdx={safeSIdx}
            lIdx={safeLIdx}
            section={activeSection}
            lesson={activeLesson}
            sections={sections}
            setSections={setSections}
            handleLessonChange={handleLessonChange}
            handleDuplicateLesson={(s, l) => {
              handleDuplicateLesson?.(s, l);
              selectLesson(s, l + 1);
            }}
            handleRemoveLesson={(s, l) => {
              handleRemoveLesson(s, l);
              setSelected({ sIdx: s, lIdx: Math.max(0, l - 1) });
            }}
            onBackToListMobile={() => setMobileView('list')}
            hasPrev={currentFlatIndex > 0}
            hasNext={currentFlatIndex >= 0 && currentFlatIndex < flatLessons.length - 1}
            onNavigatePrev={() => {
              if (currentFlatIndex > 0) {
                const prev = flatLessons[currentFlatIndex - 1];
                selectLesson(prev.sIdx, prev.lIdx);
              }
            }}
            onNavigateNext={() => {
              if (currentFlatIndex >= 0 && currentFlatIndex < flatLessons.length - 1) {
                const next = flatLessons[currentFlatIndex + 1];
                selectLesson(next.sIdx, next.lIdx);
              }
            }}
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
            expandedQuizKey={expandedQuizKey}
            setExpandedQuizKey={setExpandedQuizKey}
            handleToggleQuiz={handleToggleQuiz}
            handleAddQuizQuestion={handleAddQuizQuestion}
            handleRemoveQuizQuestion={handleRemoveQuizQuestion}
            handleQuizQuestionChange={handleQuizQuestionChange}
            handleAddQuizOption={handleAddQuizOption}
            handleRemoveQuizOption={handleRemoveQuizOption}
            handleQuizOptionChange={handleQuizOptionChange}
            handleSetCorrectOption={handleSetCorrectOption}
            validationErrors={validationErrors}
          />
        </div>
      </div>

      {/* Bottom Sticky Action Footer */}
      <div className="bg-white p-4 sm:px-6 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          {handleBackToDetails && (
            <button
              type="button"
              onClick={handleBackToDetails}
              className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0B0719] font-bold text-xs transition-colors cursor-pointer"
            >
              ← ძირითადი მონაცემები
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => handleSubmitCourse(false)}
            disabled={submitting || loadingCourse}
            className="px-5 py-2.5 rounded-full font-bold text-xs bg-gray-100 text-unar-navy hover:bg-gray-200 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>მონახაზად შენახვა</span>
          </button>

          <button
            type="button"
            onClick={() => handleSubmitCourse(true)}
            disabled={submitting || loadingCourse}
            className="px-6 py-2.5 rounded-full font-bold text-xs bg-[#7C3AED] text-white hover:bg-[#6D28D9] transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {submitting
                ? 'ინახება...'
                : isEditing
                  ? currentUser?.role === 'Admin'
                    ? 'შენახვა და განახლება'
                    : 'შენახვა და განხილვაზე გაგზავნა'
                  : currentUser?.role === 'Admin'
                    ? 'შენახვა და გამოქვეყნება'
                    : 'განხილვაზე გაგზავნა'}
            </span>
          </button>
        </div>
      </div>
      <MediaLibraryModal
        isOpen={mediaLibraryOpen}
        onClose={() => setMediaLibraryOpen(false)}
        onSelectAsset={(asset) => {
          handleAttachMediaAsset?.(safeSIdx, safeLIdx, asset);
        }}
      />
    </div>
  );
}
export default CurriculumBuilder;
