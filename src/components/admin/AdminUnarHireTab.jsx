import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Loader2,
  Mic,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  Download,
} from 'lucide-react';
import { hireApi } from '../../services/api/hireApi';
import { resolveBackendUrl } from '../../services/api';
import AdminUnarHireVacanciesSection from './AdminUnarHireVacanciesSection';

export function AdminUnarHireTab({ courses = [] }) {
  const [subTab, setSubTab] = useState('candidates'); // 'candidates' | 'vacancies'
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [courseId, setCourseId] = useState('');
  const [minScore, setMinScore] = useState('');
  const [level, setLevel] = useState('');
  const [onlyOptIn, setOnlyOptIn] = useState(false);
  const [selected, setSelected] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await hireApi.getAdminCandidates({
        courseId: courseId || undefined,
        minScore: minScore ? Number(minScore) : undefined,
        level: level || undefined,
        onlyOptIn: onlyOptIn ? true : undefined,
        search: search.trim() || undefined,
      });
      setCandidates(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || 'კანდიდატების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }, [courseId, minScore, level, onlyOptIn, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCandidates();
    }, 200);
    return () => clearTimeout(t);
  }, [loadCandidates]);

  const handleCopyShareCard = async (candidate) => {
    const url = candidate.publicSlug
      ? `${window.location.origin}/pass/${candidate.publicSlug}`
      : '';
    const text = [
      `კანდიდატი: ${candidate.studentName}`,
      candidate.headline ? `პროფილი: ${candidate.headline}` : null,
      `კურსი: ${candidate.courseTitle}`,
      `ქულა: ${candidate.overallScore}/100 (${candidate.assessedLevel || 'Junior'})`,
      candidate.experienceLevel ? `გამოცდილება: ${candidate.experienceLevel}` : null,
      candidate.skills?.length ? `უნარები: ${candidate.skills.join(', ')}` : null,
      url ? `UnarPass ბმული: ${url}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(candidate.interviewId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  return (
    <div className="space-y-6">
      {/* Top Filters Card */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 border border-[#E2E8F0] shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-poppins font-bold text-lg text-unar-navy">
                UnarHire კანდიდატების ბაზა (მაღალი ქულებით)
              </h3>
              <p className="text-xs text-unar-gray">
                გასაუბრებაგავლილი სტუდენტები დალაგებულია ქულის კლებადობით — მზად დამსაქმებლებთან გასაგზავნად.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('candidates')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                subTab === 'candidates'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              კანდიდატების ბაზა
            </button>
            <button
              type="button"
              onClick={() => setSubTab('vacancies')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                subTab === 'vacancies'
                  ? 'bg-violet-600 text-white'
                  : 'bg-violet-50 text-violet-800 hover:bg-violet-100'
              }`}
            >
              ვაკანსიები და სიძლიერით რეიტინგი
            </button>
            <button
              type="button"
              onClick={loadCandidates}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>განახლება</span>
            </button>
          </div>
        </div>
      </div>

      {subTab === 'vacancies' ? (
        <div className="bg-white rounded-[24px] border border-[#E2E8F0] p-6 shadow-sm">
          <AdminUnarHireVacanciesSection courses={courses} />
        </div>
      ) : (
        <>
          <div className="bg-white rounded-[24px] border border-[#E2E8F0] p-6 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ძებნა სახელით, ელფოსტით, უნარებით..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-slate-800 focus:outline-none focus:border-violet-500"
                />
              </div>

              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-slate-700 focus:outline-none focus:border-violet-500"
              >
                <option value="">ყველა კურსი</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-slate-700 focus:outline-none focus:border-violet-500"
              >
                <option value="">ყველა დონე</option>
                <option value="Middle">Middle</option>
                <option value="Strong Junior">Strong Junior</option>
                <option value="Junior">Junior</option>
                <option value="Starter">Starter</option>
              </select>

              <select
                value={minScore}
                onChange={(e) => setMinScore(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-slate-700 focus:outline-none focus:border-violet-500"
              >
                <option value="">მინ. ქულა: ყველა</option>
                <option value="85">85+ (ტოპ კანდიდატები)</option>
                <option value="75">75+ (ძლიერი)</option>
                <option value="60">60+ (საშუალო+)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyOptIn}
                  onChange={(e) => setOnlyOptIn(e.target.checked)}
                  className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500"
                />
                <Filter className="w-3.5 h-3.5 text-violet-600" />
                <span>მხოლოდ Opt-in კანდიდატები (ვინც თანხმობა ჩართო დამსაქმებლებისთვის)</span>
              </label>

              <span className="text-xs font-bold text-slate-500">
                ნაპოვნია: {candidates.length} კანდიდატი
              </span>
            </div>
          </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Candidates Table */}
      <div className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-violet-600" />
            <span className="text-xs font-semibold">იტვირთება კანდიდატების სია...</span>
          </div>
        ) : candidates.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Award className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-700">კანდიდატები ვერ მოიძებნა</div>
            <div className="text-xs text-slate-400">
              შეცვალეთ ფილტრები ან დაელოდეთ სტუდენტების დასრულებულ UnarHire ინტერვიუებს.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">კანდიდატი</th>
                  <th className="py-3.5 px-4">კურსი</th>
                  <th className="py-3.5 px-4">ქულა / დონე</th>
                  <th className="py-3.5 px-4">გამოცდილება</th>
                  <th className="py-3.5 px-4">Opt-in</th>
                  <th className="py-3.5 px-4 text-right">მოქმედება</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {candidates.map((c) => (
                  <tr key={c.interviewId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {c.avatarUrl ? (
                          <img
                            src={resolveBackendUrl(c.avatarUrl)}
                            alt={c.studentName}
                            className="w-9 h-9 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 font-bold flex items-center justify-center shrink-0">
                            {(c.studentName || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{c.studentName}</div>
                          <div className="text-[11px] text-slate-500 truncate">{c.studentEmail}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-700 max-w-[200px]">
                      <div className="truncate">{c.courseTitle}</div>
                      <div className="text-[11px] text-slate-400">
                        {c.durationSeconds} წმ · {c.language?.toUpperCase()}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-lg font-black text-xs ${
                            c.overallScore >= 80
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.overallScore >= 60
                                ? 'bg-violet-100 text-violet-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.overallScore}/100
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]">
                          {c.assessedLevel || 'Starter'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-[220px]">
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">
                          {c.experienceLevel || 'სასწავლო პროექტები'}
                        </span>
                      </div>
                      <div className="mt-0.5">
                        {c.experienceVerified ? (
                          <span className="text-[10px] font-bold text-emerald-700 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> დადასტურებულია
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-amber-700 inline-flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3" /> დასამტკიცებელია
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.isDiscoverableByEmployers ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                            <Eye className="w-3 h-3" /> საჯარო
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-[11px] font-semibold">
                            <EyeOff className="w-3 h-3" /> პირადი
                          </span>
                        )}
                        {(c.tabSwitchCount > 0 || c.longPauseCount > 0) && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold"
                            title="Anti-Cheat მეტრიკა: ფანჯრის დატოვება / 11წმ+ პაუზები"
                          >
                            Tab: {c.tabSwitchCount || 0} · პაუზა: {c.longPauseCount || 0}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {c.uploadedCvUrl && (
                          <a
                            href={resolveBackendUrl(c.uploadedCvUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] inline-flex items-center gap-1 transition"
                            title={c.uploadedCvFileName || 'CV-ის ნახვა'}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>CV</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyShareCard(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                          title="დააკოპირე შეფასება და ბმული დამსაქმებლისთვის გასაგზავნად"
                        >
                          {copiedId === c.interviewId ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>დაკოპირდა</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>გასაგზავნი ბმული</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelected(c)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>დეტალები</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}

      {/* Candidate Detail & Transcript Modal */}
      {selected && (
        <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-violet-600">
                  UnarHire კანდიდატის დოსიე
                </div>
                <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">
                  {selected.studentName}
                </h3>
                <p className="text-xs text-slate-500">
                  {selected.studentEmail} · {selected.courseTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="rounded-2xl bg-violet-50 p-3">
                <div className="text-[11px] font-semibold text-violet-700">საერთო ქულა</div>
                <div className="text-2xl font-black text-violet-900">{selected.overallScore}/100</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <div className="text-[11px] font-semibold text-slate-500">ტექნიკური</div>
                <div className="text-xl font-bold text-slate-900">{selected.technicalDepthScore}</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <div className="text-[11px] font-semibold text-slate-500">პრაქტიკული</div>
                <div className="text-xl font-bold text-slate-900">{selected.practicalThinkingScore}</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <div className="text-[11px] font-semibold text-slate-500">კომუნიკაცია</div>
                <div className="text-xl font-bold text-slate-900">{selected.communicationScore}</div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-violet-600" />
                  გამოცდილება: {selected.experienceLevel || 'სასწავლო პროექტები'}
                </span>
                <div className="flex items-center gap-2">
                  {(selected.tabSwitchCount > 0 || selected.longPauseCount > 0) ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                      ფანჯრის დატოვება: {selected.tabSwitchCount || 0} · 11წმ+ პაუზა: {selected.longPauseCount || 0}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                      სუფთა სესია (Anti-Cheat)
                    </span>
                  )}
                  {selected.experienceVerified ? (
                    <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> დადასტურებულია
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-amber-700">დაუდასტურებელია</span>
                  )}
                </div>
              </div>
              {selected.experienceSummary && (
                <p className="text-xs text-slate-600 leading-relaxed">{selected.experienceSummary}</p>
              )}
            </div>

            {selected.summary && (
              <div className="text-xs text-slate-700 leading-relaxed bg-violet-50/40 border border-violet-100 rounded-2xl p-4">
                {selected.summary}
              </div>
            )}

            {selected.transcript?.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  სერვერის ტრანსკრიპტი
                </div>
                <div className="max-h-56 overflow-y-auto rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                  {selected.transcript.map((turn, idx) => (
                    <div key={idx} className="leading-relaxed">
                      <span className="font-bold text-slate-900">
                        {turn.speaker === 'interviewer' ? 'AI:' : `${selected.studentName}:`}
                      </span>{' '}
                      <span className="text-slate-700">{turn.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              {selected.publicSlug ? (
                <a
                  href={`/pass/${selected.publicSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>UnarPass-ის გახსნა</span>
                </a>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => handleCopyShareCard(selected)}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>დააკოპირე დამსაქმებლისთვის</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminUnarHireTab;
