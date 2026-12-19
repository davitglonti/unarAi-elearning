import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../services/api';
import { CourseMetadataForm, CurriculumBuilder } from '../components/course-builder';
import UnarPortalShell from '../components/common/UnarPortalShell';
import {
  createInitialSections,
  validateDetailsStep,
  validateCurriculumStep,
  buildCoursePayload,
  calculateCourseStats
} from '../components/instructor/createCourse/courseBuilderUtils';
import { useCourseEditorLoader } from '../components/instructor/createCourse/useCourseEditorLoader';
import { useCurriculumSections } from '../components/instructor/createCourse/useCurriculumSections';
import { useQuizBuilder } from '../components/instructor/createCourse/useQuizBuilder';
import { useCourseMediaUploads } from '../components/instructor/createCourse/useCourseMediaUploads';
import {
  StudioActionHeader,
  CourseEditorBanners,
  CourseBuilderSummaryHeader,
  CourseBuilderToast
} from '../components/instructor/createCourse/CreateCourseChrome';

export default function CreateCoursePage({ currentUser, courseToEdit, setActivePage, setSelectedCourse, onLogout }) {
  const isEditing = Boolean(courseToEdit);
  const targetCourseId = courseToEdit?.id || courseToEdit?.courseId;

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [builderStep, setBuilderStep] = useState('details'); // 'details' | 'curriculum'
  const [curriculumSearch, setCurriculumSearch] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [validationFocusTarget, setValidationFocusTarget] = useState(null);

  const clearValidationError = (key) => {
    setValidationErrors((prev) => (prev[key] ? { ...prev, [key]: false } : prev));
  };

  // Course Essentials
  const [title, setTitle] = useState(courseToEdit?.title || '');
  const [description, setDescription] = useState(courseToEdit?.description || '');
  const [categoryId, setCategoryId] = useState(courseToEdit?.categoryId || '');
  const [level, setLevel] = useState(courseToEdit?.level || 'Beginner');
  const [price, setPrice] = useState(courseToEdit?.price ? String(courseToEdit.price).replace('$', '') : '99');
  const [thumbnailUrl, setThumbnailUrl] = useState(courseToEdit?.thumbnailUrl || '/assets/explore_row_1.png');
  const [isPublished, setIsPublished] = useState(courseToEdit?.isPublished ?? true);
  const [approvalStatus, setApprovalStatus] = useState(courseToEdit?.approvalStatus || 'Approved');
  const [rejectionReason, setRejectionReason] = useState(courseToEdit?.rejectionReason || null);
  const [isOpenAccess, setIsOpenAccess] = useState(courseToEdit?.isOpenAccess ?? false);

  // Curriculum Builder (Modules & Lectures)
  const [sections, setSections] = useState(createInitialSections);

  const { categories, loadingCourse } = useCourseEditorLoader({
    targetCourseId,
    isEditing,
    categoryId,
    setTitle,
    setDescription,
    setCategoryId,
    setLevel,
    setPrice,
    setThumbnailUrl,
    setIsPublished,
    setApprovalStatus,
    setRejectionReason,
    setIsOpenAccess,
    setSections,
    setErrorMessage
  });

  const {
    handleAddSection,
    handleRemoveSection,
    handleSectionTitleChange,
    handleMoveSection,
    handleMoveLesson,
    handleReorderSection,
    handleReorderLesson,
    handleAddLesson,
    handleDuplicateLesson,
    handleAddFinalExam,
    handleRemoveLesson,
    handleLessonChange,
    uploadingResourceKey,
    handleResourceUpload,
    handleRemoveResource
  } = useCurriculumSections({ sections, setSections, clearValidationError });

  const {
    expandedQuizKey,
    setExpandedQuizKey,
    handleToggleQuiz,
    handleAddQuizQuestion,
    handleRemoveQuizQuestion,
    handleQuizQuestionChange,
    handleAddQuizOption,
    handleRemoveQuizOption,
    handleQuizOptionChange,
    handleSetCorrectOption
  } = useQuizBuilder({ sections, setSections });

  const {
    uploadingArtwork,
    handleArtworkUpload,
    uploadingProgressMap,
    analyzingAiMap,
    uploadNotices,
    setUploadNotices,
    uploadingKey,
    uploadProgress,
    uploadNotice,
    setUploadNotice,
    handleVideoUpload,
    handleRetryAiAnalysis
  } = useCourseMediaUploads({
    sections,
    setSections,
    handleLessonChange,
    setThumbnailUrl,
    setSuccessMessage
  });

  // Submit Course to Backend (Create or Update)
  const handleSubmitCourse = async (publishImmediately) => {
    const detailsCheck = validateDetailsStep({
      title,
      description,
      categories,
      categoryId,
      level,
      price,
      thumbnailUrl
    });
    const curriculumCheck = validateCurriculumStep(sections, Boolean(publishImmediately));
    const mergedErrors = { ...detailsCheck.errors, ...curriculumCheck.errors };

    if (detailsCheck.firstMessage) {
      setValidationErrors(mergedErrors);
      setBuilderStep('details');
      setErrorMessage(detailsCheck.firstMessage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (curriculumCheck.firstMessage) {
      setValidationErrors(mergedErrors);
      setBuilderStep('curriculum');
      if (curriculumCheck.focusTarget) {
        setValidationFocusTarget(curriculumCheck.focusTarget);
      }
      setErrorMessage(curriculumCheck.firstMessage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setValidationErrors({});
    setSubmitting(true);
    setErrorMessage('');

    try {
      const payload = buildCoursePayload({
        title,
        description,
        price,
        level,
        categoryId,
        categories,
        thumbnailUrl,
        publishImmediately,
        isOpenAccess,
        sections
      });

      if (isEditing && targetCourseId) {
        // UPDATE EXISTING COURSE
        await api.instructor.updateFullCourse(targetCourseId, payload);
        if (currentUser?.role === 'Admin') {
          setSuccessMessage('🎉 კურსის პროგრამა და ლექციები წარმატებით განახლდა!');
        } else {
          setSuccessMessage('🎉 კურსის პროგრამა განახლდა და ხელახლა გაიგზავნა ადმინისტრატორის განხილვაზე!');
        }
      } else {
        // CREATE BRAND NEW COURSE
        await api.instructor.createFullCourse(payload);
        if (currentUser?.role === 'Admin') {
          setSuccessMessage('🎉 კურსი წარმატებით გამოქვეყნდა UnarAi LMS კატალოგში!');
        } else {
          setSuccessMessage('🎉 კურსი გაიგზავნა განხილვაზე! ადმინისტრატორი შეამოწმებს პროგრამას და დამტკიცების შემდეგ გამოაქვეყნებს.');
        }
      }

      // Redirect back to Instructor Studio after 1.5 seconds
      setTimeout(() => {
        setActivePage('instructor-dashboard');
      }, 1500);
    } catch (err) {
      console.error('Failed to save course:', err);
      setErrorMessage(err.message || 'კურსის შენახვა ვერ მოხერხდა. გთხოვთ შეამოწმოთ ველები.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const { totalLecturesCount, totalDurationMinutes } = calculateCourseStats(sections);

  return (
    <UnarPortalShell
      variant="instructor"
      activeNavId="builder"
      onSelectNav={(id) => {
        if (id !== 'builder') {
          try {
            sessionStorage.setItem('unarai_instructor_tab', id);
          } catch {}
          setActivePage('instructor-dashboard');
        }
      }}
      currentUser={currentUser}
      setActivePage={setActivePage}
      onLogout={onLogout}
      searchPlaceholder="ძებნა კურსის სილაბუსში..."
      searchValue={curriculumSearch}
      onSearchChange={(val) => {
        setCurriculumSearch(val);
        if (val.trim() && builderStep !== 'curriculum') {
          setBuilderStep('curriculum');
        }
      }}
    >
      <div className="max-w-[1400px] mx-auto space-y-6">
        <StudioActionHeader
          builderStep={builderStep}
          setBuilderStep={setBuilderStep}
          sectionsCount={sections.length}
          totalLecturesCount={totalLecturesCount}
          submitting={submitting}
          loadingCourse={loadingCourse}
          isEditing={isEditing}
          currentUserRole={currentUser?.role}
          onBack={() => setActivePage('instructor-dashboard')}
          onSubmitCourse={handleSubmitCourse}
        />

        <CourseEditorBanners
          loadingCourse={loadingCourse}
          isEditing={isEditing}
          approvalStatus={approvalStatus}
          rejectionReason={rejectionReason}
        />

        <CourseBuilderSummaryHeader
          isEditing={isEditing}
          title={title}
          sectionsCount={sections.length}
          totalLecturesCount={totalLecturesCount}
          totalDurationMinutes={totalDurationMinutes}
        />

        {/* Step Content: Step 1 (Details & Artwork) vs Step 2 (Curriculum & Videos) */}
        {builderStep === 'details' ? (
          <div className="space-y-5">
            <CourseMetadataForm
              title={title}
              setTitle={(val) => {
                clearValidationError('title');
                setTitle(val);
              }}
              description={description}
              setDescription={(val) => {
                clearValidationError('description');
                setDescription(val);
              }}
              categoryId={categoryId}
              setCategoryId={(val) => {
                clearValidationError('categoryId');
                setCategoryId(val);
              }}
              categories={categories}
              level={level}
              setLevel={(val) => {
                clearValidationError('level');
                setLevel(val);
              }}
              price={price}
              setPrice={(val) => {
                clearValidationError('price');
                setPrice(val);
              }}
              isOpenAccess={isOpenAccess}
              setIsOpenAccess={setIsOpenAccess}
              thumbnailUrl={thumbnailUrl}
              setThumbnailUrl={(val) => {
                clearValidationError('thumbnailUrl');
                setThumbnailUrl(val);
              }}
              uploadingArtwork={uploadingArtwork}
              handleArtworkUpload={(file) => {
                clearValidationError('thumbnailUrl');
                handleArtworkUpload(file);
              }}
              validationErrors={validationErrors}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const { errors, firstMessage } = validateDetailsStep({
                    title,
                    description,
                    categories,
                    categoryId,
                    level,
                    price,
                    thumbnailUrl
                  });
                  if (firstMessage) {
                    setValidationErrors((prev) => ({ ...prev, ...errors }));
                    setErrorMessage(firstMessage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    return;
                  }
                  setErrorMessage('');
                  setBuilderStep('curriculum');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold shadow-md flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>შემდეგი: სასწავლო გეგმა და ვიდეოები</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <CurriculumBuilder
            sections={sections}
            setSections={setSections}
            handleAddSection={handleAddSection}
            handleRemoveSection={handleRemoveSection}
            handleMoveSection={handleMoveSection}
            handleReorderSection={handleReorderSection}
            handleSectionTitleChange={handleSectionTitleChange}
            handleAddLesson={handleAddLesson}
            handleDuplicateLesson={handleDuplicateLesson}
            handleAddFinalExam={handleAddFinalExam}
            handleRemoveLesson={handleRemoveLesson}
            handleMoveLesson={handleMoveLesson}
            handleReorderLesson={handleReorderLesson}
            handleLessonChange={handleLessonChange}
            handleBackToDetails={() => {
              setBuilderStep('details');
              window.scrollTo({ top: 0, behavior: 'smooth' });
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
            handleSubmitCourse={handleSubmitCourse}
            submitting={submitting}
            loadingCourse={loadingCourse}
            isEditing={isEditing}
            currentUser={currentUser}
            searchQuery={curriculumSearch}
            validationErrors={validationErrors}
            validationFocusTarget={validationFocusTarget}
          />
        )}
      </div>

      <CourseBuilderToast
        errorMessage={errorMessage}
        successMessage={successMessage}
        onClose={() => {
          setErrorMessage('');
          setSuccessMessage('');
        }}
      />
    </UnarPortalShell>
  );
}
