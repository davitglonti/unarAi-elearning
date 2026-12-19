import React, { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FolderGit2,
  Loader2,
  Lock,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { notify } from '../components/common/dialogService';

function buildLinkedInCertUrl(cert) {
  if (!cert) return '#';
  const issued = cert.issuedAt ? new Date(cert.issuedAt) : new Date();
  const verifyUrl = `${window.location.origin}/tracks/${cert.trackSlug || ''}?verify=${encodeURIComponent(cert.certificateNumber || '')}`;
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `${cert.trackTitle} — Career Track`,
    organizationName: 'UnarAi',
    issueYear: String(issued.getFullYear()),
    issueMonth: String(issued.getMonth() + 1),
    certId: cert.certificateNumber || '',
    certUrl: verifyUrl,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

export default function TrackDetailPage({
  trackSlug,
  currentUser,
  openAuthModal,
  setActivePage,
  onSelectCourse,
  onPlayCourse,
}) {
  const [track, setTrack] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [submittingCapstone, setSubmittingCapstone] = useState(false);
  const [projectUrl, setProjectUrl] = useState('');
  const [projectNotes, setProjectNotes] = useState('');

  const loadTrack = useCallback(async () => {
    if (!trackSlug) return;
    setLoading(true);
    try {
      const data = await api.tracks.getBySlug(trackSlug);
      setTrack(data || null);
      if (data?.myCapstone) {
        setProjectUrl(data.myCapstone.projectUrl || '');
        setProjectNotes(data.myCapstone.notes || '');
      }
    } catch {
      setTrack(null);
    } finally {
      setLoading(false);
    }
  }, [trackSlug]);

  useEffect(() => {
    loadTrack();
  }, [loadTrack, currentUser?.id]);

  const handleStartTrack = async () => {
    if (!currentUser) {
      openAuthModal?.('login');
      return;
    }
    if (!track) return;
    setStarting(true);
    try {
      const updated = await api.tracks.start(track.id);
      setTrack(updated);
      notify(`ბილიკი „${track.title}“ დაიწყო!`, 'success');
    } catch (err) {
      notify(err.message || 'ბილიკის დაწყება ვერ მოხერხდა.', 'error');
    } finally {
      setStarting(false);
    }
  };

  const handleOpenStepCourse = (step) => {
    const courseObj = {
      id: step.courseId,
      courseId: step.courseId,
      slug: step.slug,
      title: step.title,
      thumbnailUrl: step.thumbnailUrl,
    };
    if (step.hasAccess && onPlayCourse) {
      onPlayCourse(courseObj);
      return;
    }
    if (onSelectCourse) {
      onSelectCourse(courseObj);
      return;
    }
    setActivePage('course-detail', courseObj);
  };

  const handleSubmitCapstone = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal?.('login');
      return;
    }
    if (!projectUrl.trim()) {
      notify('გთხოვთ მიუთითოთ პროექტის ბმული (GitHub, Figma ან Live Demo).', 'warning');
      return;
    }
    setSubmittingCapstone(true);
    try {
      await api.tracks.submitCapstone(track.id, {
        projectUrl: projectUrl.trim(),
        notes: projectNotes.trim() || null,
      });
      notify('საფინალო პროექტი წარმატებით ჩაბარდა შესამოწმებლად!', 'success');
      await loadTrack();
    } catch (err) {
      notify(err.message || 'პროექტის ჩაბარება ვერ მოხერხდა.', 'error');
    } finally {
      setSubmittingCapstone(false);
    }
  };

  const handleClaimCertificate = async () => {
    if (!currentUser) {
      openAuthModal?.('login');
      return;
    }
    setClaiming(true);
    try {
      await api.tracks.claimCertificate(track.id);
      notify('🎉 Track სერტიფიკატი წარმატებით გაიცა!', 'success');
      await loadTrack();
    } catch (err) {
      notify(err.message || 'სერტიფიკატის აღება ვერ მოხერხდა.', 'error');
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] pt-32 pb-20 flex flex-col items-center justify-center gap-3 text-xs font-bold text-[#464555]">
        <Loader2 className="w-6 h-6 animate-spin text-[#7C3AED]" />
        <span>ბილიკი იტვირთება...</span>
      </div>
    );
  }

  if (!track) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] pt-32 pb-20 px-4">
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-[#E2E8F0] p-10 text-center space-y-4">
          <h1 className="text-xl font-extrabold text-[#0B0719]">სასწავლო ბილიკი ვერ მოიძებნა</h1>
          <button
            type="button"
            onClick={() => setActivePage('tracks')}
            className="px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ყველა ბილიკი</span>
          </button>
        </div>
      </div>
    );
  }

  const nextStep = (track.steps || []).find((s) => !s.isCompleted);

  return (
    <div className="min-h-screen bg-[#FAFAFB] pt-28 pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Back */}
        <button
          type="button"
          onClick={() => setActivePage('tracks')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] hover:text-[#7C3AED] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ყველა სასწავლო ბილიკი</span>
        </button>

        {/* Hero Summary Card */}
        <section className="bg-white rounded-[28px] border border-[#E2E8F0] shadow-unar-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-xs font-bold">
                  {track.level}
                </span>
                {track.targetRole && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>{track.targetRole}</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B0719] tracking-tight">
                {track.title}
              </h1>
              {track.subtitle && (
                <p className="text-sm font-semibold text-[#6D28D9]">{track.subtitle}</p>
              )}
              {track.description && (
                <p className="text-sm text-[#464555] leading-relaxed whitespace-pre-line">
                  {track.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-[#464555]">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#7C3AED]" />
                  <span>{track.coursesCount} კურსი</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#7C3AED]" />
                  <span>~{track.estimatedHours} საათი</span>
                </span>
                {track.hasCapstone && (
                  <span className="inline-flex items-center gap-1.5">
                    <FolderGit2 className="w-4 h-4 text-[#7C3AED]" />
                    <span>საფინალო პრაქტიკული პროექტი</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#006C49]" />
                  <span>Track სერტიფიკატი</span>
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:w-64 shrink-0">
              {!track.isEnrolled ? (
                <button
                  type="button"
                  disabled={starting}
                  onClick={handleStartTrack}
                  className="w-full px-5 py-3 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-sm font-bold shadow-unar-float flex items-center justify-center gap-2 cursor-pointer"
                >
                  {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span>დაიწყე ბილიკი</span>
                </button>
              ) : nextStep ? (
                <button
                  type="button"
                  onClick={() => handleOpenStepCourse(nextStep)}
                  className="w-full px-5 py-3 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-bold shadow-unar-float flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>გააგრძელე ეტაპი {nextStep.stepOrder}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : track.canClaimCertificate && !track.hasCertificate ? (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={handleClaimCertificate}
                  className="w-full px-5 py-3 rounded-2xl bg-[#006C49] hover:bg-[#005236] disabled:opacity-60 text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  {claiming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                  <span>აიღე Track სერტიფიკატი</span>
                </button>
              ) : null}

              {/* Unified Progress Box */}
              <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#0B0719]">საერთო პროგრესი</span>
                  <span className="text-[#7C3AED]">{track.progressPercentage}%</span>
                </div>
                <div className="w-full h-2.5 bg-[#E4E4E9] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#7C3AED] rounded-full transition-all duration-500"
                    style={{ width: `${track.progressPercentage}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#464555]">
                  დასრულებულია {track.completedCoursesCount} / {track.coursesCount} კურსი
                  {track.hasCapstone ? ' + საფინალო პროექტი' : ''}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Roadmap Timeline */}
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-[#0B0719] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#7C3AED]" />
            <span>სასწავლო რუკა (Roadmap)</span>
          </h2>

          <div className="space-y-4">
            {(track.steps || []).map((step) => {
              const isDone = step.isCompleted;
              const isCurrent = step.status === 'Current';
              return (
                <div
                  key={step.courseId}
                  className={`bg-white rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                    isCurrent
                      ? 'border-[#7C3AED] shadow-md ring-1 ring-[#7C3AED]/15'
                      : isDone
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                        isDone
                          ? 'bg-[#006C49] text-white'
                          : isCurrent
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#F4F4F6] text-[#464555]'
                      }`}
                    >
                      {isDone ? <CheckCircle2 className="w-5 h-5" /> : step.stepOrder}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                          ეტაპი {step.stepOrder}
                        </span>
                        {!step.isRequired && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F4F4F6] text-[#464555] text-[10px] font-semibold">
                            დამატებითი
                          </span>
                        )}
                        {isDone && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            დასრულებულია
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-[#0B0719]">{step.title}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#464555]">
                        <span>{step.lessonsCount} გაკვეთილი</span>
                        {step.totalDurationMinutes > 0 && <span>• ~{Math.max(1, Math.round(step.totalDurationMinutes / 60))} სთ</span>}
                        {step.instructorName && <span>• {step.instructorName}</span>}
                      </div>
                      {step.progressPercentage > 0 && !isDone && (
                        <div className="pt-1 max-w-xs">
                          <div className="w-full h-1.5 bg-[#E4E4E9] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#7C3AED] rounded-full"
                              style={{ width: `${step.progressPercentage}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenStepCourse(step)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                      isDone
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                        : isCurrent
                        ? 'bg-[#7C3AED] text-white hover:bg-[#6D28D9]'
                        : 'bg-[#F4F4F6] text-[#0B0719] hover:bg-[#E4E4E9]'
                    }`}
                  >
                    <span>
                      {isDone
                        ? 'გამეორება'
                        : step.hasAccess
                        ? step.progressPercentage > 0
                          ? `გაგრძელება (${step.progressPercentage}%)`
                          : 'დაწყება'
                        : 'კურსის ნახვა'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {/* Final Capstone Project Step */}
            {track.hasCapstone && (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        track.myCapstone?.status === 'Approved'
                          ? 'bg-[#006C49] text-white'
                          : track.capstoneUnlocked
                          ? 'bg-[#7C3AED] text-white'
                          : 'bg-[#F4F4F6] text-[#777587]'
                      }`}
                    >
                      {track.capstoneUnlocked ? <FolderGit2 className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                        საფინალო პროექტი (Capstone)
                      </span>
                      <h3 className="text-base font-bold text-[#0B0719]">
                        {track.capstoneTitle || 'პრაქტიკული საფინალო პროექტი'}
                      </h3>
                      <p className="text-xs text-[#464555] leading-relaxed whitespace-pre-line">
                        {track.capstonePrompt}
                      </p>
                    </div>
                  </div>

                  {track.myCapstone?.status && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                        track.myCapstone.status === 'Approved'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : track.myCapstone.status === 'NeedsRevision'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-[#F4F4F6] text-[#6D28D9] border border-[#E2E8F0]'
                      }`}
                    >
                      {track.myCapstone.status === 'Approved'
                        ? `დადასტურებულია${track.myCapstone.score != null ? ` (${track.myCapstone.score}/100)` : ''}`
                        : track.myCapstone.status === 'NeedsRevision'
                        ? 'საჭიროებს დახვეწას'
                        : 'შემოწმების პროცესშია'}
                    </span>
                  )}
                </div>

                {track.myCapstone?.feedback && (
                  <div className="p-3.5 rounded-xl bg-[#F4F4F6] border border-[#E2E8F0] text-xs text-[#0B0719] leading-relaxed">
                    <span className="font-bold text-[#6D28D9]">შეფასება: </span>
                    {track.myCapstone.feedback}
                  </div>
                )}

                {!track.capstoneUnlocked ? (
                  <p className="text-xs font-semibold text-[#777587] bg-[#F4F4F6] p-3.5 rounded-xl border border-[#E2E8F0]">
                    🔒 საფინალო პროექტის ჩაბარება გაიხსნება ბილიკის ყველა სავალდებულო კურსის დასრულების შემდეგ.
                  </p>
                ) : track.myCapstone?.status !== 'Approved' ? (
                  <form onSubmit={handleSubmitCapstone} className="space-y-3 pt-2">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#0B0719]">
                        პროექტის ბმული (GitHub, Figma ან Live Demo) *
                      </label>
                      <input
                        type="url"
                        required
                        placeholder="https://github.com/username/project"
                        value={projectUrl}
                        onChange={(e) => setProjectUrl(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs text-[#0B0719]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#0B0719]">მოკლე აღწერა / კომენტარი</label>
                      <textarea
                        rows={2}
                        placeholder="რა ტექნოლოგიები გამოიყენეთ და რა ფუნქციონალი ააწყვეთ..."
                        value={projectNotes}
                        onChange={(e) => setProjectNotes(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs text-[#0B0719]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingCapstone}
                      className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      {submittingCapstone ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      <span>{track.myCapstone ? 'განახლებული პროექტის გაგზავნა' : 'პროექტის ჩაბარება'}</span>
                    </button>
                  </form>
                ) : null}
              </div>
            )}

            {/* Track Certificate Card */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    track.myCertificate ? 'bg-[#006C49] text-white' : 'bg-[#F4F4F6] text-[#777587]'
                  }`}
                >
                  <Award className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#006C49]">
                    Track აკრედიტაცია
                  </span>
                  <h3 className="text-base font-bold text-[#0B0719]">
                    {track.myCertificate
                      ? `Track სერტიფიკატი გაცემულია · ${track.myCertificate.certificateNumber}`
                      : 'ოფიციალური Track სერტიფიკატი'}
                  </h3>
                  <p className="text-xs text-[#464555]">
                    {track.myCertificate
                      ? 'შეგიძლიათ დაამატოთ პირდაპირ LinkedIn პროფილზე ან გააზიაროთ ვერიფიკაციის ნომერი.'
                      : 'გაიცემა ბილიკის ყველა სავალდებულო კურსის და საფინალო პროექტის დასრულებისთანავე.'}
                  </p>
                </div>
              </div>

              {track.myCertificate ? (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(track.myCertificate.certificateNumber);
                      notify('სერტიფიკატის ნომერი დაკოპირდა!', 'success');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>კოდის კოპირება</span>
                  </button>
                  <a
                    href={buildLinkedInCertUrl(track.myCertificate)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#0A66C2] hover:bg-[#004182] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <span>LinkedIn-ზე დამატება</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : track.canClaimCertificate ? (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={handleClaimCertificate}
                  className="px-5 py-2.5 rounded-xl bg-[#006C49] hover:bg-[#005236] text-white text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>სერტიფიკატის აღება</span>
                </button>
              ) : (
                <span className="px-3.5 py-2 rounded-xl bg-[#F4F4F6] text-[#777587] text-xs font-bold shrink-0">
                  🔒 ჯერ დაბლოკილია
                </span>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
