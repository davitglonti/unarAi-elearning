import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { hireApi } from '../../services/api/hireApi';
import { resolveBackendUrl } from '../../services/api';

const LEVEL_OPTIONS = ['Starter', 'Junior', 'Strong Junior', 'Middle'];

export default function AdminUnarHireVacanciesSection({ courses = [] }) {
  const [vacancies, setVacancies] = useState([]);
  const [loadingVacancies, setLoadingVacancies] = useState(true);
  const [selectedVacancyId, setSelectedVacancyId] = useState(null);
  const [ranked, setRanked] = useState([]);
  const [loadingRanked, setLoadingRanked] = useState(false);
  const [onlyWithCv, setOnlyWithCv] = useState(false);
  const [onlyOptIn, setOnlyOptIn] = useState(false);
  const [error, setError] = useState('');
  const [copiedSlug, setCopiedSlug] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    companyName: '',
    requiredSkillsText: '',
    minLevel: 'Junior',
    minScore: 0,
    preferredCourseId: '',
    requireUploadedCv: false,
    description: '',
  });

  const loadVacancies = useCallback(async () => {
    setLoadingVacancies(true);
    setError('');
    try {
      const list = await hireApi.getAdminVacancies();
      const items = Array.isArray(list) ? list : [];
      setVacancies(items);
      if (items.length > 0 && !items.some((v) => v.id === selectedVacancyId)) {
        setSelectedVacancyId(items[0].id);
      }
    } catch (err) {
      setError(err?.message || 'ვაკანსიების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoadingVacancies(false);
    }
  }, [selectedVacancyId]);

  useEffect(() => {
    loadVacancies();
  }, [loadVacancies]);

  const loadRanked = useCallback(async () => {
    if (!selectedVacancyId) {
      setRanked([]);
      return;
    }
    setLoadingRanked(true);
    setError('');
    try {
      const list = await hireApi.getRankedCandidatesForVacancy(selectedVacancyId, {
        onlyWithCv,
        onlyOptIn,
      });
      setRanked(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || 'კანდიდატების რეიტინგის ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoadingRanked(false);
    }
  }, [selectedVacancyId, onlyWithCv, onlyOptIn]);

  useEffect(() => {
    loadRanked();
  }, [loadRanked]);

  const handleCreateVacancy = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    setError('');
    try {
      const created = await hireApi.createAdminVacancy({
        title: form.title.trim(),
        companyName: form.companyName.trim() || null,
        description: form.description.trim() || null,
        requiredSkills: form.requiredSkillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        minLevel: form.minLevel,
        minScore: Number(form.minScore || 0),
        preferredCourseId: form.preferredCourseId || null,
        requireUploadedCv: Boolean(form.requireUploadedCv),
        isActive: true,
      });
      setForm({
        title: '',
        companyName: '',
        requiredSkillsText: '',
        minLevel: 'Junior',
        minScore: 0,
        preferredCourseId: '',
        requireUploadedCv: false,
        description: '',
      });
      setShowForm(false);
      setVacancies((prev) => [created, ...prev]);
      setSelectedVacancyId(created.id);
    } catch (err) {
      setError(err?.message || 'ვაკანსიის შექმნა ვერ მოხერხდა.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVacancy = async (id) => {
    try {
      await hireApi.deleteAdminVacancy(id);
      setVacancies((prev) => prev.filter((v) => v.id !== id));
      if (selectedVacancyId === id) {
        setSelectedVacancyId(null);
      }
    } catch (err) {
      setError(err?.message || 'ვაკანსიის წაშლა ვერ მოხერხდა.');
    }
  };

  const copyPassLink = async (slug) => {
    if (!slug) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/pass/${slug}`);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {}
  };

  const activeVacancy = vacancies.find((v) => v.id === selectedVacancyId) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            ვაკანსიები და სიძლიერის რეიტინგი (CV + UnarHire)
          </h4>
          <p className="text-xs text-slate-500">
            შექმენი ვაკანსია და სისტემა მომხმარებლების შენახული CV-ებისა და AI ინტერვიუს ქულებით ავტომატურად დაალაგებს საუკეთესო კანდიდატებს.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'დახურვა' : 'ახალი ვაკანსია'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreateVacancy}
          className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">ვაკანსიის სათაური *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="მაგ: Junior Frontend Developer"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">კომპანია</label>
              <input
                type="text"
                value={form.companyName}
                onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                placeholder="მაგ: Magti / Partner"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">მინიმალური დონე</label>
              <select
                value={form.minLevel}
                onChange={(e) => setForm((f) => ({ ...f, minLevel: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              >
                {LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                მოთხოვნილი უნარები (მძიმით გამოყოფილი)
              </label>
              <input
                type="text"
                value={form.requiredSkillsText}
                onChange={(e) => setForm((f) => ({ ...f, requiredSkillsText: e.target.value }))}
                placeholder="React, TypeScript, HTML, CSS, Git"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">სასურველი კურსი</label>
              <select
                value={form.preferredCourseId}
                onChange={(e) => setForm((f) => ({ ...f, preferredCourseId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              >
                <option value="">ნებისმიერი კურსი</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requireUploadedCv}
                onChange={(e) => setForm((f) => ({ ...f, requireUploadedCv: e.target.checked }))}
                className="rounded border-slate-300 text-violet-600"
              />
              მხოლოდ ატვირთული PDF/DOC CV-ის მქონე კანდიდატები
            </label>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
            >
              {saving ? 'იქმნება...' : 'ვაკანსიის შენახვა'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Vacancy list */}
        <div className="lg:col-span-4 space-y-2.5">
          {loadingVacancies ? (
            <div className="p-6 text-center text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-violet-600" />
              ვაკანსიები იტვირთება...
            </div>
          ) : vacancies.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
              ჯერ არცერთი ვაკანსია არ არის შექმნილი. დააჭირე „ახალი ვაკანსია“-ს.
            </div>
          ) : (
            vacancies.map((v) => {
              const isSelected = v.id === selectedVacancyId;
              return (
                <div
                  key={v.id}
                  onClick={() => setSelectedVacancyId(v.id)}
                  className={`rounded-2xl border p-4 cursor-pointer transition ${
                    isSelected
                      ? 'bg-violet-50/80 border-violet-400 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-violet-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{v.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {v.companyName || 'UnarAi Partner'} · {v.minLevel}+
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteVacancy(v.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      title="წაშლა"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {v.requiredSkills?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {v.requiredSkills.slice(0, 5).map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right: Ranked candidates */}
        <div className="lg:col-span-8 space-y-3">
          {activeVacancy && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-violet-600" />
                <span>
                  „{activeVacancy.title}“ — საუკეთესო კანდიდატები ({ranked.length})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyWithCv}
                    onChange={(e) => setOnlyWithCv(e.target.checked)}
                    className="rounded border-slate-300 text-violet-600"
                  />
                  მხოლოდ ატვირთული CV
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyOptIn}
                    onChange={(e) => setOnlyOptIn(e.target.checked)}
                    className="rounded border-slate-300 text-violet-600"
                  />
                  მხოლოდ Opt-in
                </label>
              </div>
            </div>
          )}

          {loadingRanked ? (
            <div className="rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-violet-600" />
              კანდიდატების სიძლიერე ითვლება...
            </div>
          ) : !activeVacancy ? (
            <div className="rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              აირჩიე ვაკანსია მარცხნივ კანდიდატების რეიტინგის სანახავად.
            </div>
          ) : ranked.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              ამ ვაკანსიის კრიტერიუმებზე შენახული CV-ით კანდიდატი ჯერ არ მოიძებნა.
            </div>
          ) : (
            <div className="space-y-3">
              {ranked.map((c) => (
                <div
                  key={c.userId}
                  className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-violet-200 transition"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-slate-900 text-white text-xs font-black">
                        #{c.rank}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-violet-100 text-violet-800 text-xs font-black inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        Match {c.strengthScore}/100
                      </span>
                      <span className="font-bold text-sm text-slate-900 truncate">{c.studentName}</span>
                      {c.assessedLevel && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {c.assessedLevel} {c.overallScore != null ? `· ${c.overallScore}/100` : ''}
                        </span>
                      )}
                      {c.experienceVerified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {c.experienceLevel || 'დადასტურებული'}
                        </span>
                      )}
                    </div>

                    {c.headline && <div className="text-xs font-semibold text-slate-600">{c.headline}</div>}

                    <div className="flex flex-wrap gap-1.5">
                      {c.matchedSkills?.map((s) => (
                        <span
                          key={`m-${s}`}
                          className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold"
                        >
                          ✓ {s}
                        </span>
                      ))}
                      {c.missingSkills?.map((s) => (
                        <span
                          key={`x-${s}`}
                          className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-400 text-[10px] font-semibold"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {c.uploadedCvUrl && (
                      <a
                        href={resolveBackendUrl(c.uploadedCvUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>CV</span>
                      </a>
                    )}
                    {c.publicSlug && (
                      <>
                        <button
                          type="button"
                          onClick={() => copyPassLink(c.publicSlug)}
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedSlug === c.publicSlug ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>UnarPass</span>
                        </button>
                        <a
                          href={`/pass/${c.publicSlug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                          title="პროფილის ნახვა"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
