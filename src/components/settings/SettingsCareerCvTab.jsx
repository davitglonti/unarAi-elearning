import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  ShieldCheck,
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
  const [headline, setHeadline] = useState('');
  const [skillsCsv, setSkillsCsv] = useState('');
  const [cvNotes, setCvNotes] = useState('');
  const [optIn, setOptIn] = useState(false);
  const [cvFile, setCvFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [togglingOptIn, setTogglingOptIn] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);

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
        setHeadline(p?.headline || '');
        setSkillsCsv(Array.isArray(p?.skills) ? p.skills.join(', ') : '');
        setCvNotes(p?.customCvNotes || '');
        setOptIn(Boolean(p?.isDiscoverableByEmployers));
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [hasProAccess]);

  const handleSaveCv = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      if (cvFile) formData.append('file', cvFile);
      formData.append('headline', headline || '');
      formData.append('skillsCsv', skillsCsv || '');
      formData.append('customCvNotes', cvNotes || '');
      formData.append('isDiscoverableByEmployers', String(optIn));
      const updated = await hireApi.savePassCv(formData);
      setPass(updated);
      setHeadline(updated?.headline || headline);
      setSkillsCsv(Array.isArray(updated?.skills) ? updated.skills.join(', ') : skillsCsv);
      setCvNotes(updated?.customCvNotes || cvNotes);
      setCvFile(null);
      setNotice?.({
        type: 'success',
        text: cvFile
          ? 'CV აიტვირთა და AI-მ გააანალიზა უნარები და გამოცდილება!'
          : 'შენი CV და კარიერული პროფილი შენახულია.',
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
        headline,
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
            CV-ის ატვირთვა (PDF / DOC / DOCX), უნარების მითითება და პარტნიორი კომპანიების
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

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E2E8F0] shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              კარიერული პორტფოლიო & CV
            </div>
            <h3 className="text-lg font-bold text-[#0B0719] mt-1">
              ჩემი CV ვაკანსიებისთვის
            </h3>
            <p className="text-xs text-[#464555] mt-0.5">
              PDF-ის ატვირთვისას AI ავტომატურად ამოიკითხავს შენს უნარებსა და გამოცდილებას და მოგარგებს ვაკანსიებს.
            </p>
          </div>
          {pass?.verifiedScore != null && (
            <span className="px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-bold">
              UnarHire: {pass.assessedLevel} · {pass.verifiedScore}/100
            </span>
          )}
        </div>

        {/* Opt-in card */}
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
              ჩართვის შემთხვევაში შენი CV და კარიერული პროფილი ხილული იქნება ვაკანსიების რეიტინგში.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={togglingOptIn}
              onClick={() => handleToggleOptIn(!optIn)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                optIn
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              {togglingOptIn ? '...' : optIn ? 'ჩართულია' : 'გამორთულია'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveCv} className="space-y-4">
          {pass?.uploadedCvUrl && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="text-xs font-bold text-slate-800 truncate">
                  {pass.uploadedCvFileName || 'ატვირთული CV.pdf'}
                </span>
              </div>
              <a
                href={resolveBackendUrl(pass.uploadedCvUrl)}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-emerald-800 hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                ნახვა / გადმოწერა
              </a>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#0B0719] mb-1.5">
              პროფესიული სათაური (Headline)
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="მაგ: Junior Frontend Developer · React & TypeScript"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs sm:text-sm text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B0719] mb-1.5">
              CV ფაილი (PDF, DOC, DOCX · მაქს. 10MB)
            </label>
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-3.5">
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:bg-[#6D28D9] cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B0719] mb-1.5">
              ტექნიკური უნარები (მძიმით გამოყოფილი)
            </label>
            <input
              type="text"
              value={skillsCsv}
              onChange={(e) => setSkillsCsv(e.target.value)}
              placeholder="მაგ: React, TypeScript, HTML, CSS, C#, SQL, Figma"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs sm:text-sm text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B0719] mb-1.5">
              გამოცდილება, პროექტები და პორტფოლიო ბმულები
            </label>
            <textarea
              rows={4}
              value={cvNotes}
              onChange={(e) => setCvNotes(e.target.value)}
              placeholder="მოკლედ აღწერე შენი გამოცდილება, დასრულებული პროექტები, GitHub / LinkedIn ბმულები..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs sm:text-sm text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {pass?.publicSlug ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySlug}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedSlug ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSlug ? 'დაკოპირდა' : 'დააკოპირე პროფილის ბმული'}</span>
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
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{saving ? 'ინახება...' : 'CV-ის შენახვა'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
