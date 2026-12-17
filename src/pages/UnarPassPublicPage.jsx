import React, { useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  FileText,
  Lock,
  Printer,
  ShieldCheck,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import UnarFox from '../components/UnarFox';
import { hireApi } from '../services/api/hireApi';
import { resolveBackendUrl } from '../services/api';

export default function UnarPassPublicPage({ slug, setActivePage }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await hireApi.getPublicPass(slug);
        if (active) setProfile(data);
      } catch (err) {
        if (active) {
          setError(err?.message || 'ეს UnarPass პროფილი დაფარულია ან არ არსებობს.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    if (slug) load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 text-violet-600 animate-spin mb-3" />
        <p className="text-sm text-slate-500">ვერიფიცირებული UnarPass იტვირთება...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <UnarFox variant="empty" size={140} />
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
          <Lock className="w-3.5 h-3.5" />
          პირადი ან მიუწვდომელი პროფილი
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">UnarPass პროფილი ვერ მოიძებნა</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {error || 'კანდიდატს ჯერ არ გაუხსნია საჯარო წვდომა დამსაქმებლებისთვის.'}
        </p>
        <button
          type="button"
          onClick={() => setActivePage?.('home')}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold inline-flex items-center gap-2 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          მთავარ გვერდზე დაბრუნება
        </button>
      </div>
    );
  }

  const cv = profile.aiCv;

  return (
    <div className="min-h-screen bg-[#F8F7FC] py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between print:hidden">
          <button
            type="button"
            onClick={() => setActivePage?.('home')}
            className="text-sm font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            UnarAi მთავარი
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
          >
            <Printer className="w-4 h-4" />
            PDF / ბეჭდვა
          </button>
        </div>

        {/* Verified Candidate Banner */}
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-[#0B0719] via-[#1B113C] to-[#2C1863] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              {profile.avatarUrl ? (
                <img
                  src={resolveBackendUrl(profile.avatarUrl)}
                  alt={profile.studentName}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-white/25"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-violet-500/30 border border-white/20 flex items-center justify-center text-2xl font-black">
                  {(profile.studentName || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold mb-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  UnarPass · ვერიფიცირებული AI გასაუბრებით
                </div>
                <h1 className="text-2xl font-extrabold">{profile.studentName}</h1>
                <p className="text-sm text-white/75">
                  {profile.headline || cv?.headline || 'UnarAi კურსდამთავრებული'}
                </p>
              </div>
            </div>

            {profile.verifiedScore != null && (
              <div className="rounded-2xl bg-white/10 border border-white/15 px-5 py-3 text-center shrink-0">
                <div className="text-xs uppercase tracking-wider text-violet-200 font-bold">
                  {profile.assessedLevel || 'Verified'}
                </div>
                <div className="text-3xl font-black text-white leading-tight">
                  {profile.verifiedScore}
                  <span className="text-sm font-semibold opacity-70">/100</span>
                </div>
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {cv?.summary && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-violet-600" />
                  პროფესიული შეჯამება (AI CV)
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{cv.summary}</p>
              </div>
            )}

            {(profile.experienceLevel || profile.experienceSummary || cv?.experienceLevel) && (
              <div className="rounded-2xl bg-violet-50/60 border border-violet-200/80 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-violet-800 flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-violet-600" />
                    პრაქტიკული გამოცდილება: {profile.experienceLevel || cv?.experienceLevel}
                  </div>
                  {(profile.experienceVerified || cv?.experienceVerified) && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                      ვერიფიცირებულია ინტერვიუთი
                    </span>
                  )}
                </div>
                {(profile.experienceSummary || cv?.experienceSummary) && (
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {profile.experienceSummary || cv?.experienceSummary}
                  </p>
                )}
              </div>
            )}

            {profile.verifiedInterviews?.length > 1 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    ვერიფიცირებული მიმართულებები ({profile.verifiedInterviews.length})
                  </div>
                  <span className="text-[11px] font-semibold text-violet-700 bg-violet-100/80 px-2.5 py-0.5 rounded-full">
                    მულტი-ტრეკ პროფილი
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {profile.verifiedInterviews.map((item) => (
                    <div
                      key={item.interviewId}
                      className="rounded-xl bg-white border border-slate-200/90 p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-slate-900 truncate">
                            {item.courseTitle}
                          </div>
                          <div className="text-xs font-semibold text-slate-500 mt-0.5">
                            დონე: <span className="text-violet-700 font-bold">{item.assessedLevel}</span>
                          </div>
                        </div>
                        <div className="shrink-0 px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-800 text-sm font-black">
                          {item.overallScore}/100
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {[
                          { label: 'სიღრმე', val: item.technicalDepthScore, color: 'bg-violet-600' },
                          { label: 'პრაქტიკა', val: item.practicalThinkingScore, color: 'bg-indigo-500' },
                          { label: 'კომუნიკაცია', val: item.communicationScore, color: 'bg-emerald-500' },
                        ].map((m) => (
                          <div key={m.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                              <span>{m.label}</span>
                              <span className="text-slate-900 font-bold">{m.val}</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${m.color}`}
                                style={{ width: `${Math.max(0, Math.min(100, m.val))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : profile.technicalDepthScore != null && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 space-y-3.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Readiness Scorecard (ვერიფიცირებული კრიტერიუმები)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { label: 'ტექნიკური სიღრმე', val: profile.technicalDepthScore, color: 'bg-violet-600' },
                    { label: 'პრაქტიკული აზროვნება', val: profile.practicalThinkingScore ?? 0, color: 'bg-indigo-500' },
                    { label: 'კომუნიკაცია', val: profile.communicationScore ?? 0, color: 'bg-emerald-500' },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-600">{item.label}</span>
                        <span className="text-slate-900 font-bold">{item.val}/100</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{ width: `${Math.max(0, Math.min(100, item.val))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profile.skills?.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  დადასტურებული ტექნოლოგიები და უნარები
                </div>
                <div className="flex flex-wrap gap-2">
                  {profile.skills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-800 text-xs font-bold"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {cv?.verifiedCourses?.length > 0 && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-600" />
                    გავლილი კურსები
                  </div>
                  <ul className="space-y-1.5">
                    {cv.verifiedCourses.map((c, idx) => (
                      <li key={idx} className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {cv?.practicalProjects?.length > 0 && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-violet-600" />
                    პრაქტიკული პროექტები
                  </div>
                  <ul className="space-y-1.5">
                    {cv.practicalProjects.map((p, idx) => (
                      <li key={idx} className="text-sm text-slate-700 leading-relaxed">
                        • {p}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
