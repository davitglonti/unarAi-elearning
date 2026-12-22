import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Loader2,
  Check,
  Upload,
  Download,
} from 'lucide-react';
import UnarFox from '../components/UnarFox';
import UnarHireCallModal from '../components/hire/UnarHireCallModal';
import SettingsCareerCvTab from '../components/settings/SettingsCareerCvTab';
import { hireApi } from '../services/api/hireApi';
import { resolveBackendUrl } from '../services/api';
import { useSettings } from '../context/SettingsContext';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';

function ScoreBar({ label, score, accentClass }) {
  const safe = Math.max(0, Math.min(100, Number(score || 0)));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-slate-600">{label}</span>
        <span className="text-slate-900 font-bold">{safe}/100</span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${accentClass}`}
          style={{ width: `${safe}%` }}
        />
      </div>
    </div>
  );
}

export default function UnarHirePage({
  currentUser,
  setActivePage,
  onSelectCourseToPlay,
}) {
  const { settings } = useSettings();
  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';
  const canUseUnarHire = isAdmin || Boolean(settings?.unarHirePublicEnabled);
  const [hub, setHub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedInterviewId, setSelectedInterviewId] = useState(null);
  const [callCourse, setCallCourse] = useState(null);
  const [headlineInput, setHeadlineInput] = useState('');
  const [optIn, setOptIn] = useState(false);
  const [savingOptIn, setSavingOptIn] = useState(false);
  const [cvFile, setCvFile] = useState(null);
  const [cvNotes, setCvNotes] = useState('');
  const [cvSkillsInput, setCvSkillsInput] = useState('');
  const [savingCv, setSavingCv] = useState(false);
  const [cvSavedOk, setCvSavedOk] = useState(false);
  const { copy: copyToClipboard, copied: copiedSlug } = useCopyToClipboard(2000);
  const [cvNotice, setCvNotice] = useState(null);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    if (!cvNotice) return undefined;
    const t = setTimeout(() => setCvNotice(null), 4000);
    return () => clearTimeout(t);
  }, [cvNotice]);

  const loadHub = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await hireApi.getHub();
      setHub(data);
      setHeadlineInput(data?.passProfile?.headline || '');
      setOptIn(Boolean(data?.passProfile?.isDiscoverableByEmployers));
      setCvNotes(data?.passProfile?.customCvNotes || '');
      setCvSkillsInput(Array.isArray(data?.passProfile?.skills) ? data.passProfile.skills.join(', ') : '');
      if (data?.interviews?.length > 0) {
        setSelectedInterviewId((prev) => prev || data.interviews[0].id);
      }
    } catch (err) {
      setError(err?.message || 'UnarHire მონაცემების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const activeInterview =
    hub?.interviews?.find((i) => i.id === selectedInterviewId) ||
    hub?.interviews?.find((i) => i.status === 'Completed') ||
    hub?.interviews?.[0] ||
    null;

  const handleInterviewCompleted = async (detail) => {
    setCallCourse(null);
    await loadHub();
    if (detail?.id) {
      setSelectedInterviewId(detail.id);
    }
  };

  const handleSavePassSettings = async (nextDiscoverable) => {
    setSavingOptIn(true);
    try {
      const updated = await hireApi.updatePassOptIn({
        isDiscoverableByEmployers: nextDiscoverable,
        headline: headlineInput,
      });
      setOptIn(Boolean(updated.isDiscoverableByEmployers));
      setHub((prev) => (prev ? { ...prev, passProfile: updated } : prev));
    } catch (err) {
      setError(err?.message || 'პარამეტრების შენახვა ვერ მოხერხდა.');
    } finally {
      setSavingOptIn(false);
    }
  };

  const handleSaveCv = async (e) => {
    e.preventDefault();
    setSavingCv(true);
    setCvSavedOk(false);
    setError('');
    try {
      const formData = new FormData();
      if (cvFile) formData.append('file', cvFile);
      formData.append('customCvNotes', cvNotes || '');
      formData.append('headline', headlineInput || '');
      formData.append('skillsCsv', cvSkillsInput || '');
      const updated = await hireApi.savePassCv(formData);
      setHub((prev) => (prev ? { ...prev, passProfile: updated } : prev));
      setCvFile(null);
      setCvSavedOk(true);
      setTimeout(() => setCvSavedOk(false), 3000);
    } catch (err) {
      setError(err?.message || 'CV-ის შენახვა ვერ მოხერხდა.');
    } finally {
      setSavingCv(false);
    }
  };

  const handleCopyPassLink = async () => {
    const slug = hub?.passProfile?.publicSlug;
    if (!slug) return;
    await copyToClipboard(`${window.location.origin}/pass/${slug}`, 'pass-link');
  };

  const handleOpenWeakLesson = (courseId, lessonId) => {
    const targetCourse = hub?.eligibleCourses?.find((c) => c.courseId === courseId);
    if (!onSelectCourseToPlay) return;
    onSelectCourseToPlay({
      id: courseId,
      slug: targetCourse?.slug,
      title: targetCourse?.title || activeInterview?.courseTitle,
      targetLessonId: lessonId || undefined,
    });
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 flex flex-col items-center justify-center text-center">
        <Loader2 className="w-8 h-8 text-violet-600 animate-spin mb-3" />
        <p className="text-sm text-slate-500">UnarHire კარიერული სტუდია იტვირთება...</p>
      </div>
    );
  }

  const eligibleCourses = hub?.eligibleCourses || [];
  const pass = hub?.passProfile;

  return (
    <div className="min-h-screen bg-[#F8F7FC] pb-20">
      {/* Top Hero Banner */}
      <section className="bg-gradient-to-br from-[#0B0719] via-[#170F34] to-[#23144D] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/30 text-violet-200 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  UnarHire · AI ტექნიკური ინტერვიუ
                </span>
                {isAdmin && !settings?.unarHirePublicEnabled && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-bold">
                    ადმინის სატესტო რეჟიმი
                  </span>
                )}
                {hub?.config?.isFreeTrial ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-bold">
                    საცდელი რეჟიმი · უფასო
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-bold">
                    UnarHire Pass · {hub?.config?.priceGel} ₾
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                დაამტკიცე ცოდნა ცოცხალ AI გასაუბრებაზე და გახდი UnarPass კანდიდატი
              </h1>
              <p className="text-sm sm:text-base text-white/75 leading-relaxed">
                გაიარე 5–8 წუთიანი რეალური ხმოვანი ტექ-ინტერვიუ ქართულად ან ინგლისურად, მიიღე
                ობიექტური Readiness Scorecard, AI CV და სურვილის შემთხვევაში გააზიარე პროფილი
                დამსაქმებლებთან.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3">
                  <div className="font-bold text-violet-200 mb-0.5">1. ცოცხალი ვოის-ზარი</div>
                  <div className="text-white/65">AI ავტომატურად აფასებს შენს დონეს საუბრისას</div>
                </div>
                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3">
                  <div className="font-bold text-violet-200 mb-0.5">2. ობიექტური ქულა</div>
                  <div className="text-white/65">ზუსტი რჩევები და კონკრეტული გაკვეთილების ბმულები</div>
                </div>
                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3">
                  <div className="font-bold text-violet-200 mb-0.5">3. Opt-in UnarPass</div>
                  <div className="text-white/65">დამსაქმებლები გხედავენ მხოლოდ შენი თანხმობით</div>
                </div>
              </div>
            </div>

            <div className="hidden md:flex shrink-0 items-center justify-center">
              <UnarFox variant="mentor" size={165} />
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 space-y-8">
        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Section 1: Eligible Courses (Admin live test mode vs Coming Soon card) */}
        {canUseUnarHire ? (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                შენი კურსები UnarHire-ისთვის
              </h2>
              <p className="text-xs text-slate-500">
                ინტერვიუ იხსნება კურსის 100%-ით დასრულების ან სერტიფიკატის მიღების შემდეგ (თითო
                კურსზე {hub?.config?.attemptsPerCourse ?? 2} მცდელობა)
              </p>
            </div>
          </div>

          {eligibleCourses.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200/80 p-8 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left shadow-sm">
              <UnarFox variant="empty" size={130} />
              <div className="space-y-3">
                <h3 className="text-lg font-bold text-slate-900">
                  ჯერ არ გაქვს დასრულებული კურსი UnarHire ინტერვიუსთვის
                </h3>
                <p className="text-sm text-slate-600 max-w-lg">
                  დაასრულე შენი ნებისმიერი კურსი 100%-ით (ან მოიპოვე სერტიფიკატი), და UnarHire
                  ავტომატურად შეგიდგენს კურსზე მორგებულ ტექნიკურ ხმოვან გასაუბრებას.
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePage?.('dashboard')}
                    className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold transition"
                  >
                    ჩემს სწავლაზე გადასვლა
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePage?.('courses')}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition"
                  >
                    კურსების კატალოგი
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {eligibleCourses.map((c) => (
                <div
                  key={c.courseId}
                  className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden flex flex-col"
                >
                  <div className="relative h-36 bg-slate-100">
                    {c.thumbnailUrl ? (
                      <img
                        src={resolveBackendUrl(c.thumbnailUrl)}
                        alt={c.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-100 to-indigo-100">
                        <BookOpen className="w-8 h-8 text-violet-500" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      {c.bestScore != null && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold shadow">
                          ქულა: {c.bestScore}/100
                        </span>
                      )}
                      {c.bestAssessedLevel && (
                        <span className="px-2.5 py-1 rounded-full bg-[#0B0719]/85 text-white text-xs font-bold">
                          {c.bestAssessedLevel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-violet-600">
                        {c.categoryName || 'სასერთიფიკატო კურსი'}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 line-clamp-2">{c.title}</h3>
                      <div className="text-xs text-slate-500 flex items-center gap-3 pt-1">
                        <span>პროგრესი: {c.progressPercentage}%</span>
                        <span>•</span>
                        <span>დარჩენილი მცდელობა: {c.attemptsRemaining}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={c.attemptsRemaining <= 0}
                      onClick={() => setCallCourse(c)}
                      className={`w-full py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition ${
                        c.attemptsRemaining > 0
                          ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white shadow-md shadow-violet-200'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Mic className="w-4 h-4" />
                      {c.hasCompletedInterview
                        ? c.attemptsRemaining > 0
                          ? 'ხელახლა გასაუბრება'
                          : 'მცდელობები ამოიწურა'
                        : 'დაიწყე AI გასაუბრება'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        ) : null}

        {/* Section 2: Readiness Scorecard / Voice Preview + CV & Vacancies */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Voice Interview & Scorecard */}
          <div className="lg:col-span-7 space-y-5">
            {!canUseUnarHire ? (
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-7 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  ხმოვანი AI ინტერვიუ · მალე გაიხსნება
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  ცოცხალი AI ტექნიკური გასაუბრება და Readiness Scorecard
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  სულ მალე აქვე შეძლებ გაიარო 6–9 წუთიანი ხმოვანი AI გასაუბრება შენი ატვირთული
                  CV-ისა და დასრულებული კურსების მიხედვით. მანამდე კი მარჯვნივ ატვირთე შენი CV,
                  რომ AI-მ გააანალიზოს შენი სტეკი და გამოგიჩინოს შესაბამისი ვაკანსიები.
                </p>
              </div>
            ) : activeInterview && activeInterview.status === 'Completed' ? (
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-violet-600">
                      Readiness Scorecard
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                      {activeInterview.courseTitle}
                    </h3>
                    <div className="text-xs text-slate-500 mt-1">
                      დონე:{' '}
                      <span className="font-bold text-slate-800">
                        {activeInterview.assessedLevel || 'Junior'}
                      </span>{' '}
                      · ხანგრძლივობა: {activeInterview.durationSeconds} წმ
                      {activeInterview.isPracticeMode && (
                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          სავარჯიშო (Mock)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex flex-col items-center justify-center shadow-lg shadow-violet-200">
                      <span className="text-2xl font-black leading-none">
                        {activeInterview.overallScore}
                      </span>
                      <span className="text-[10px] opacity-80 font-semibold">/ 100</span>
                    </div>
                  </div>
                </div>

                {/* History selector if multiple */}
                {hub?.interviews?.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {hub.interviews.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedInterviewId(item.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 border transition ${
                          activeInterview.id === item.id
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {item.isPracticeMode ? '[Mock] ' : ''}
                        {item.courseTitle} · {item.overallScore}/100
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-3.5">
                  <ScoreBar
                    label="ტექნიკური სიღრმე"
                    score={activeInterview.technicalDepthScore}
                    accentClass="bg-violet-600"
                  />
                  <ScoreBar
                    label="პრაქტიკული აზროვნება"
                    score={activeInterview.practicalThinkingScore}
                    accentClass="bg-indigo-500"
                  />
                  <ScoreBar
                    label="კომუნიკაცია"
                    score={activeInterview.communicationScore}
                    accentClass="bg-emerald-500"
                  />
                </div>

                {activeInterview.summary && (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4 text-sm text-slate-700 leading-relaxed">
                    {activeInterview.summary}
                  </div>
                )}

                {(activeInterview.experienceLevel || activeInterview.experienceSummary) && (
                  <div className="rounded-2xl bg-violet-50/60 border border-violet-200/70 p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                        <Briefcase className="w-4 h-4 text-violet-600" />
                        პრაქტიკული გამოცდილება: {activeInterview.experienceLevel || 'სასწავლო პროექტები'}
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          activeInterview.experienceVerified
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {activeInterview.experienceVerified ? 'დადასტურებულია' : 'გასამტკიცებელია'}
                      </span>
                    </div>
                    {activeInterview.experienceSummary && (
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {activeInterview.experienceSummary}
                      </p>
                    )}
                  </div>
                )}

                {activeInterview.strengths?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4" />
                      ძლიერი მხარეები
                    </div>
                    <ul className="space-y-1.5">
                      {activeInterview.strengths.map((s, idx) => (
                        <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeInterview.weakTopics?.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      გადასამეორებელი თემები კურსიდან
                    </div>
                    <div className="space-y-2.5">
                      {activeInterview.weakTopics.map((wt, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <div className="text-sm font-bold text-slate-900">{wt.topic}</div>
                            <div className="text-xs text-slate-600">{wt.feedback}</div>
                          </div>
                          {wt.lessonId && (
                            <button
                              type="button"
                              onClick={() => handleOpenWeakLesson(activeInterview.courseId, wt.lessonId)}
                              className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 text-xs font-bold shrink-0 inline-flex items-center gap-1 transition"
                            >
                              <Play className="w-3.5 h-3.5" />
                              {wt.lessonTitle ? `გაიმეორე: ${wt.lessonTitle}` : 'გაიმეორე გაკვეთილი'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeInterview.questionReviews?.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="text-xs font-bold uppercase tracking-wider text-violet-700 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      კითხვა-პასუხის გარჩევა (შენი პასუხი vs Senior)
                    </div>
                    <div className="space-y-3">
                      {activeInterview.questionReviews.map((qr, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-4 space-y-2.5"
                        >
                          <div className="text-sm font-bold text-slate-900">
                            {idx + 1}. {qr.question}
                          </div>
                          {qr.yourAnswer && (
                            <div className="text-xs text-slate-600 leading-relaxed">
                              <span className="font-bold text-slate-800">შენი პასუხი: </span>
                              {qr.yourAnswer}
                            </div>
                          )}
                          {qr.feedback && (
                            <div className="text-xs text-amber-800 bg-amber-50/80 border border-amber-200/70 rounded-xl px-3 py-2 leading-relaxed">
                              <span className="font-bold">შეფასება: </span>
                              {qr.feedback}
                            </div>
                          )}
                          <div className="text-xs text-emerald-900 bg-emerald-50/80 border border-emerald-200/70 rounded-xl px-3 py-2 leading-relaxed">
                            <span className="font-bold text-emerald-800">როგორ უპასუხებდა Senior: </span>
                            {qr.seniorAnswer}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeInterview.transcript?.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowTranscript((v) => !v)}
                      className="text-xs font-bold text-violet-600 hover:text-violet-700 inline-flex items-center gap-1"
                    >
                      {showTranscript ? 'დამალე სერვერის ტრანსკრიპტი' : 'ნახე სრული ტრანსკრიპტი'}
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${showTranscript ? 'rotate-90' : ''}`}
                      />
                    </button>

                    {showTranscript && (
                      <div className="mt-3 max-h-64 overflow-y-auto rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                        {activeInterview.transcript.map((turn, idx) => (
                          <div key={idx} className="leading-relaxed">
                            <span className="font-bold text-slate-900">
                              {turn.speaker === 'interviewer' ? 'AI ინტერვიუერი:' : 'შენ:'}
                            </span>{' '}
                            <span className="text-slate-700">{turn.text}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-8 text-center space-y-3">
                <Award className="w-10 h-10 text-violet-500 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">
                  შენი Readiness Scorecard აქ გამოჩნდება
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  როგორც კი დაასრულებ პირველ UnarHire ხმოვან გასაუბრებას, აქ ნახავ დეტალურ
                  შეფასებას 3 კრიტერიუმით და AI CV-ს.
                </p>
              </div>
            )}
          </div>

          {/* Right: CV Upload, AI Analysis, Opt-in & Matching Vacancies */}
          <div className="lg:col-span-5 space-y-5">
            <SettingsCareerCvTab
              currentUser={currentUser}
              setActivePage={setActivePage}
              setNotice={setCvNotice}
            />
          </div>
        </div>
      </div>

      {cvNotice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] p-4 rounded-2xl border shadow-2xl flex items-start gap-3 text-xs sm:text-sm font-semibold ${
            cvNotice.type === 'success'
              ? 'bg-white border-emerald-200 text-emerald-900'
              : 'bg-white border-rose-200 text-rose-900'
          }`}
        >
          <span className="flex-1 leading-snug">{cvNotice.text}</span>
          <button
            type="button"
            onClick={() => setCvNotice(null)}
            className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <UnarHireCallModal
        course={callCourse}
        isOpen={Boolean(callCourse)}
        onClose={() => setCallCourse(null)}
        onCompleted={handleInterviewCompleted}
      />
    </div>
  );
}
