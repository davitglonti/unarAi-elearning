import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Save,
  Sparkles,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  X,
  FileText,
  Layers
} from 'lucide-react';

export function StudioActionHeader({
  builderStep,
  setBuilderStep,
  sectionsCount,
  totalLecturesCount,
  submitting,
  loadingCourse,
  isEditing,
  currentUserRole,
  onBack,
  onSubmitCourse
}) {
  return (
    <div className="sticky top-16 z-20 -mx-4 sm:-mx-8 px-4 sm:px-8 py-3.5 bg-[#FAFAFB]/95 backdrop-blur-md border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-unar-gray hover:text-unar-navy transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>სტუდია</span>
        </button>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setBuilderStep('details')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              builderStep === 'details'
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'text-[#464555] hover:bg-[#F4F4F6]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>1. ძირითადი &amp; გარეკანი</span>
          </button>
          <button
            type="button"
            onClick={() => setBuilderStep('curriculum')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              builderStep === 'curriculum'
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'text-[#464555] hover:bg-[#F4F4F6]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              2. სასწავლო გეგმა ({sectionsCount} • {totalLecturesCount})
            </span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => onSubmitCourse(false)}
          disabled={submitting || loadingCourse}
          className="px-4 py-2 rounded-full font-bold text-xs bg-white border border-[#E2E8F0] text-unar-navy hover:bg-gray-100 transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>მონახაზად შენახვა</span>
        </button>

        <button
          type="button"
          onClick={() => onSubmitCourse(true)}
          disabled={submitting || loadingCourse}
          className="px-5 py-2 rounded-full font-bold text-xs bg-[#7C3AED] text-white hover:bg-[#6D28D9] transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {submitting
              ? 'ინახება...'
              : isEditing
                ? currentUserRole === 'Admin'
                  ? 'შენახვა და განახლება'
                  : 'განხილვაზე გაგზავნა'
                : currentUserRole === 'Admin'
                  ? 'გამოქვეყნება'
                  : 'განხილვაზე გაგზავნა'}
          </span>
        </button>
      </div>
    </div>
  );
}

export function CourseEditorBanners({ loadingCourse, isEditing, approvalStatus, rejectionReason }) {
  return (
    <>
      {loadingCourse && (
        <div className="p-6 bg-white rounded-2xl border border-[#E2E8F0] shadow-xs flex items-center justify-center gap-3 text-[#7C3AED] font-bold text-sm">
          <RefreshCw className="w-5 h-5 animate-spin" />
          <span>იტვირთება კურსის სრული პროგრამა და ვიდეო ლექციები...</span>
        </div>
      )}

      {isEditing && approvalStatus === 'Rejected' && rejectionReason && (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-3 shadow-xs">
          <div className="flex items-center gap-2.5 font-bold text-sm text-red-800">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span className="uppercase tracking-wider">
              ადმინისტრატორის კომენტარი — საჭიროა ცვლილებები
            </span>
          </div>
          <div className="bg-white p-4 rounded-xl border border-red-100 text-sm font-semibold text-red-900 leading-relaxed">
            "{rejectionReason}"
          </div>
          <p className="text-xs text-red-700 font-medium">
            გთხოვთ გაითვალისწინოთ შენიშვნა და შემდეგ დააჭირეთ ღილაკს{' '}
            <strong>„განხილვაზე გაგზავნა“</strong>.
          </p>
        </div>
      )}
    </>
  );
}

export function CourseBuilderSummaryHeader({
  isEditing,
  title,
  sectionsCount,
  totalLecturesCount,
  totalDurationMinutes
}) {
  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[11px] font-bold uppercase tracking-wider">
          <BookOpen className="w-3.5 h-3.5" />
          <span>{isEditing ? 'კურსის რედაქტორი' : 'კურსის კონსტრუქტორი'}</span>
        </div>
        <h1 className="font-poppins font-bold text-2xl sm:text-3xl text-unar-navy truncate">
          {isEditing ? title || 'კურსის რედაქტირება' : 'ახალი კურსის შექმნა'}
        </h1>
      </div>

      <div className="flex items-center gap-4 bg-[#F4F4F6] px-4 py-3 rounded-xl border border-[#E2E8F0] text-xs shrink-0">
        <div>
          <p className="text-unar-gray font-semibold">მოდული</p>
          <p className="font-black text-base text-unar-navy">{sectionsCount}</p>
        </div>
        <div className="h-7 w-px bg-gray-200" />
        <div>
          <p className="text-unar-gray font-semibold">ლექცია</p>
          <p className="font-black text-base text-[#7C3AED]">{totalLecturesCount}</p>
        </div>
        <div className="h-7 w-px bg-gray-200" />
        <div>
          <p className="text-unar-gray font-semibold">ხანგრძლივობა</p>
          <p className="font-black text-base text-[#006C49]">
            {Math.round((totalDurationMinutes / 60) * 10) / 10} სთ
          </p>
        </div>
      </div>
    </div>
  );
}

export function CourseBuilderToast({ errorMessage, successMessage, onClose }) {
  if (!errorMessage && !successMessage) return null;

  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] p-4 rounded-2xl border shadow-2xl flex items-start gap-3 text-xs sm:text-sm font-semibold bg-white animate-in fade-in slide-in-from-bottom-4 duration-200 ${
        errorMessage ? 'border-rose-200 text-rose-900' : 'border-emerald-200 text-emerald-900'
      }`}
    >
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
          errorMessage ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'
        }`}
      >
        {errorMessage ? <AlertCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
      </div>
      <span className="flex-1 leading-snug pt-0.5">{errorMessage || successMessage}</span>
      <button
        type="button"
        onClick={onClose}
        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
        aria-label="დახურვა"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
