import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { hireApi } from '../../services/api/hireApi';
import { resolveBackendUrl } from '../../services/api';

export default function SettingsCareerCvTab({ currentUser, setActivePage, setNotice }) {
  const hasProAccess = Boolean(
    currentUser?.isSubscribed ||
    currentUser?.hasActiveOrganizationAccess ||
    String(currentUser?.role || '').toLowerCase() === 'admin',
  );

  const [loading, setLoading] = useState(hasProAccess);
  const [pass, setPass] = useState(null);
  const [vacancies, setVacancies] = useState([]);
  const [loadingVacancies, setLoadingVacancies] = useState(false);

  const [optIn, setOptIn] = useState(false);
  const [cvFile, setCvFile] = useState(null);
  const [showReplaceUpload, setShowReplaceUpload] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingOptIn, setTogglingOptIn] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);

  const loadMatchingVacancies = useCallback(async () => {
    setLoadingVacancies(true);
    try {
      const list = await hireApi.getMatchingVacancies();
      setVacancies(Array.isArray(list) ? list : []);
    } catch {
      setVacancies([]);
    } finally {
      setLoadingVacancies(false);
    }
  }, []);

  useEffect(() => {
    if (!hasProAccess) {
      setLoading(false);
      return;
    }
    let mounted = true;
    hireApi
      .getMyPass()
      .then((res) => {
        if (!mounted) return;
        const p = res?.profile || null;
        setPass(p);
        setOptIn(Boolean(p?.isDiscoverableByEmployers));
        if (p) {
          loadMatchingVacancies();
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [hasProAccess, loadMatchingVacancies]);

  const handleUploadCv = async (e) => {
    e.preventDefault();
    if (!cvFile) {
      setNotice?.({ type: 'error', text: 'აირჩიე PDF, DOC ან DOCX ფაილი.' });
      return;
    }
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('file', cvFile);
      formData.append('isDiscoverableByEmployers', String(optIn));
      const updated = await hireApi.savePassCv(formData);
      setPass(updated);
      setCvFile(null);
      setShowReplaceUpload(false);
      loadMatchingVacancies();
      setNotice?.({
        type: 'success',
        text: 'CV აიტვირთა და AI-მ გააანალიზა უნარები და გამოცდილება!',
      });
    } catch (err) {
      setNotice?.({ type: 'error', text: err?.message || 'CV-ის შენახვა ვერ მოხერხდა.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOptIn = async (nextVal) => {
    setTogglingOptIn(true);
    try {
      const updated = await hireApi.updatePassOptIn({
        isDiscoverableByEmployers: nextVal,
        headline: pass?.headline || '',
      });
      setPass(updated);
      setOptIn(Boolean(updated?.isDiscoverableByEmployers));
      setNotice?.({
        type: 'success',
        text: nextVal
          ? 'შენი CV და პროფილი გახსნილია პარტნიორი დამსაქმებლებისთვის.'
          : 'შენი პროფილი დამალულია დამსაქმებლებისთვის.',
      });
    } catch (err) {
      setNotice?.({ type: 'error', text: err?.message || 'სტატუსის შეცვლა ვერ მოხერხდა.' });
    } finally {
      setTogglingOptIn(false);
    }
  };

  const handleCopySlug = async () => {
    if (!pass?.publicSlug) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/pass/${pass.publicSlug}`);
      setCopiedSlug(true);
      setTimeout(() => setCopiedSlug(false), 2000);
    } catch {}
  };

  if (!hasProAccess) {
    return (
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] shadow-xs space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
          <Crown className="w-3.5 h-3.5 text-amber-600" />
          Pro & B2B წევრების ფუნქციონალი
        </div>
        <div className="space-y-2">
          <h3 className="text-lg sm:text-xl font-bold text-[#0B0719]">
            ატვირთე შენი CV და მოხვდი დამსაქმებლების ვაკანსიებში
          </h3>
          <p className="text-xs sm:text-sm text-[#464555] leading-relaxed max-w-xl">
            CV-ის ატვირთვა (PDF / DOC / DOCX), AI ანალიზი და პარტნიორი კომპანიების
            ვაკანსიების ტოპ სიაში მოხვედრა ხელმისაწვდომია <strong>UnarAi Pro</strong> და{' '}
            <strong>B2B</strong> წევრებისთვის.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActivePage?.('membership')}
          className="px-6 py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer inline-flex items-center gap-2"
        >
          <Crown className="w-4 h-4" />
          <span>Pro პაკეტზე გადასვლა</span>
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white rounded-2xl p-10 border border-[#E2E8F0] flex flex-col items-center justify-center gap-2">
        <Loader2 className="w-6 h-6 text-[#7C3AED] animate-spin" />
        <span className="text-xs text-[#464555]">CV პროფილი იტვირთება...</span>
      </div>
    );
  }

  const hasUploadedCv = Boolean(pass?.uploadedCvUrl);
  const aiSummary = pass?.aiCv?.summary || pass?.customCvNotes || '';
  const aiExpLevel = pass?.aiCv?.experienceLevel || pass?.experienceLevel || '';
  const aiHeadline = pass?.aiCv?.headline || pass?.headline || '';
  const skills = Array.isArray(pass?.skills) ? pass.skills : [];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E2E8F0] shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              კარიერული პორტფოლიო & CV
            </div>
            <h3 className="text-xl font-bold text-[#0B0719] mt-1">
              ჩემი CV ვაკანსიებისთვის
            </h3>
            <p className="text-xs text-[#464555] mt-0.5">
              PDF-ის ატვირთვისას AI ავტომატურად ამოიკითხავს შენს უნარებსა და გამოცდილებას და მოგარგებს აქტიურ ვაკანსიებს.
            </p>
          </div>
          {pass?.publicSlug && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopySlug}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedSlug ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSlug ? 'ბმული დაკოპირდა' : 'პროფილის ბმული'}</span>
              </button>
              <a
                href={`/pass/${pass.publicSlug}`}
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700"
                title="პროფილის ნახვა"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}
        </div>

        {/* Opt-in toggle */}
        <div className="rounded-2xl bg-[#F8F7FC] border border-violet-200/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0B0719]">
              {optIn ? (
                <Eye className="w-4 h-4 text-emerald-600" />
              ) : (
                <EyeOff className="w-4 h-4 text-slate-400" />
              )}
              დამსაქმებლებისთვის ჩვენება (Opt-in)
            </div>
            <p className="text-[11px] text-[#464555]">
              ჩართვის შემთხვევაში შენი CV ხილული იქნება პარტნიორი დამსაქმებლების ვაკანსიებში.
            </p>
          </div>
          <button
            type="button"
            disabled={togglingOptIn}
            onClick={() => handleToggleOptIn(!optIn)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
              optIn
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
            }`}
          >
            {togglingOptIn ? '...' : optIn ? 'ჩართულია' : 'გამორთულია'}
          </button>
        </div>

        {/* Uploaded CV View vs Initial Upload */}
        {hasUploadedCv ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 px-4 py-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-5 h-5 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {pass.uploadedCvFileName || 'ატვირთული CV.pdf'}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold">
                    შენახულია და გაანალიზებულია
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={resolveBackendUrl(pass.uploadedCvUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-100/60 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ნახვა / გადმოწერა</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowReplaceUpload((v) => !v)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{showReplaceUpload ? 'გაუქმება' : 'ახალი CV'}</span>
                </button>
              </div>
            </div>

            {showReplaceUpload && (
              <form
                onSubmit={handleUploadCv}
                className="rounded-2xl border border-dashed border-violet-300 bg-violet-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:bg-[#6D28D9] cursor-pointer"
                />
                <button
                  type="submit"
                  disabled={saving || !cvFile}
                  className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{saving ? 'ანალიზი...' : 'ატვირთვა'}</span>
                </button>
              </form>
            )}

            {/* AI Extracted Summary */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-violet-700 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  რა წაიკითხა AI-მ შენი CV-დან
                </div>
                {aiExpLevel && (
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-violet-600" />
                    გამოცდილება: {aiExpLevel}
                  </span>
                )}
              </div>

              {aiHeadline && (
                <div className="text-sm font-bold text-slate-900">{aiHeadline}</div>
              )}

              {aiSummary ? (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{aiSummary}</p>
              ) : (
                <p className="text-xs text-slate-500">
                  ატვირთე სტანდარტული PDF რეზიუმე, რომ AI-მ სრულად ამოიკითხოს გამოცდილება და შეჯამება.
                </p>
              )}

              {skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {skills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-full bg-white border border-violet-200 text-violet-800 text-[11px] font-semibold"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              {(() => {
                const aiRoles = Array.isArray(pass?.aiCv?.targetRoles) && pass.aiCv.targetRoles.length > 0
                  ? pass.aiCv.targetRoles
                  : [
                      aiHeadline ? `${aiHeadline}-ის პოზიციები` : null,
                      skills.length > 0 ? `${skills.slice(0, 3).join(' / ')} ვაკანსიები` : null,
                      aiExpLevel ? `${aiExpLevel} დონის როლები` : null,
                    ].filter(Boolean);

                if (aiRoles.length === 0) return null;
                return (
                  <div className="pt-3 mt-2 border-t border-slate-200/80 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-600">
                      რა ტიპის ვაკანსიებს მოგიძებნის სისტემა:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {aiRoles.map((role, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] font-bold"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        ) : (
          <form onSubmit={handleUploadCv} className="space-y-4">
            <div className="rounded-2xl border-2 border-dashed border-violet-300/80 bg-[#F8F7FC] p-6 text-center space-y-3">
              <Upload className="w-8 h-8 text-[#7C3AED] mx-auto" />
              <div>
                <div className="text-sm font-bold text-slate-900">
                  ატვირთე შენი CV (PDF, DOC, DOCX · მაქს. 10MB)
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  AI ავტომატურად წაიკითხავს ფაილს, ამოიღებს უნარებსა და გამოცდილებას და გიპოვის შესაბამის ვაკანსიებს.
                </p>
              </div>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                className="mx-auto block text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:bg-[#6D28D9] cursor-pointer"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || !cvFile}
                className="px-6 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{saving ? 'AI აანალიზებს CV-ს...' : 'ატვირთვა და AI ანალიზი'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Matching Active Vacancies */}
      {pass && (
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E2E8F0] shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#7C3AED]" />
                შენთვის შესაბამისი ვაკანსიები
              </h4>
              <p className="text-xs text-slate-500">
                დალაგებულია შენი CV-სა და სტეკის თანხვედრის მიხედვით.
              </p>
            </div>
            {loadingVacancies && <Loader2 className="w-4 h-4 animate-spin text-violet-600" />}
          </div>

          {!loadingVacancies && vacancies.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 text-center text-xs text-slate-500">
              ამჟამად აქტიური ვაკანსიები ჯერ არ არის დამატებული — როგორც კი დამსაქმებელი დაამატებს, აქ გამოჩნდება.
            </div>
          ) : (
            <div className="space-y-3">
              {vacancies.map((v) => (
                <div
                  key={v.vacancyId}
                  className="rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-violet-200 transition"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-xl bg-violet-100 text-violet-800 text-xs font-black">
                        Match {v.matchScore}/100
                      </span>
                      <span className="font-bold text-sm text-slate-900">{v.title}</span>
                      <span className="text-xs text-slate-500">
                        · {v.companyName || 'UnarAi Partner'} · {v.minLevel}+
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {v.matchedSkills?.map((s) => (
                        <span
                          key={`m-${s}`}
                          className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold"
                        >
                          ✓ {s}
                        </span>
                      ))}
                      {v.missingSkills?.map((s) => (
                        <span
                          key={`x-${s}`}
                          className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-400 text-[10px] font-semibold"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
