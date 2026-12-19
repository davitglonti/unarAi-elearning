import React, { useState, useEffect } from 'react';
import {
  Save,
  Plus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  Building2,
  Mic,
  Loader2,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { defaultUnarHireLanding } from '../../context/settings/defaultUnarHireLanding';
import { defaultBusinessContent } from '../../context/settings/defaultBusinessContent';

const HIRE_ICON_OPTIONS = [
  'FileText',
  'Mic',
  'ShieldCheck',
  'TrendingUp',
  'Layers',
  'BarChart3',
  'QrCode',
  'Lock',
  'Sparkles',
  'Award',
  'Briefcase',
  'Target',
  'Zap',
];

const BUSINESS_ICON_OPTIONS = [
  'Layers',
  'Bot',
  'Repeat',
  'BarChart3',
  'Award',
  'FileText',
  'Building2',
  'Briefcase',
  'Users',
  'Sparkles',
  'ShieldCheck',
];

export default function AdminPagesCmsTab() {
  const { settings, updateUnarHireLanding, updateBusinessContent } = useSettings();
  const [subTab, setSubTab] = useState('unarhire'); // 'unarhire' | 'business'
  const [hireDraft, setHireDraft] = useState(() => settings?.unarHireLanding || defaultUnarHireLanding);
  const [bizDraft, setBizDraft] = useState(() => settings?.businessContent || defaultBusinessContent);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (settings?.unarHireLanding) setHireDraft(settings.unarHireLanding);
  }, [settings?.unarHireLanding]);

  useEffect(() => {
    if (settings?.businessContent) setBizDraft(settings.businessContent);
  }, [settings?.businessContent]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleSaveHire = async () => {
    setSaving(true);
    try {
      await updateUnarHireLanding(hireDraft);
      showToast('✓ UnarHire გვერდის კონტენტი შენახულია ბაზაში!');
    } catch (err) {
      showToast(`შეცდომა: ${err?.message || 'შენახვა ვერ მოხერხდა'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusiness = async () => {
    setSaving(true);
    try {
      await updateBusinessContent(bizDraft);
      showToast('✓ ბიზნესის გვერდის კონტენტი შენახულია ბაზაში!');
    } catch (err) {
      showToast(`შეცდომა: ${err?.message || 'შენახვა ვერ მოხერხდა'}`);
    } finally {
      setSaving(false);
    }
  };

  const updateHireArrayItem = (field, idx, key, value) => {
    setHireDraft((prev) => ({
      ...prev,
      [field]: (prev[field] || []).map((item, i) => (i === idx ? { ...item, [key]: value } : item)),
    }));
  };

  const updateBizArrayItem = (field, idx, key, value) => {
    setBizDraft((prev) => ({
      ...prev,
      [field]: (prev[field] || []).map((item, i) => (i === idx ? { ...item, [key]: value } : item)),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Sub-tab Switcher & Save Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#F4F4F6] border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setSubTab('unarhire')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              subTab === 'unarhire'
                ? 'bg-[#6C2BFF] text-white shadow-xs'
                : 'text-[#464555] hover:text-[#0B0719]'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>UnarHire გვერდი (/unarhire)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('business')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              subTab === 'business'
                ? 'bg-[#0B0719] text-white shadow-xs'
                : 'text-[#464555] hover:text-[#0B0719]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>ბიზნესის გვერდი (/business)</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (subTab === 'unarhire') setHireDraft(defaultUnarHireLanding);
              else setBizDraft(defaultBusinessContent);
              showToast('ნაგულისხმევი ტექსტები ჩაიტვირთა (შესანახად დააჭირე „შენახვას“).');
            }}
            className="px-3.5 py-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#464555] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ნაგულისხმევის აღდგენა</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={subTab === 'unarhire' ? handleSaveHire : handleSaveBusiness}
            className="px-5 py-2 rounded-xl bg-[#6C2BFF] hover:bg-[#5B21E6] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'ინახება...' : 'შენახვა ბაზაში'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#006C49] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* TAB 1: UNARHIRE LANDING CMS */}
      {subTab === 'unarhire' && (
        <div className="space-y-6">
          {/* Hero */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <h3 className="font-extrabold text-sm text-[#0B0719] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#6C2BFF]" />
              <span>მთავარი ბანერი (Hero)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">ზედა ბეიჯი</label>
                <input
                  type="text"
                  value={hireDraft.heroBadge || ''}
                  onChange={(e) => setHireDraft({ ...hireDraft, heroBadge: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">სათაური (დასაწყისი)</label>
                <input
                  type="text"
                  value={hireDraft.heroTitleBefore || ''}
                  onChange={(e) => setHireDraft({ ...hireDraft, heroTitleBefore: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">გამოყოფილი ფრაზა (ფერადი)</label>
                <input
                  type="text"
                  value={hireDraft.heroTitleHighlight || ''}
                  onChange={(e) => setHireDraft({ ...hireDraft, heroTitleHighlight: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">სათაური (ბოლო)</label>
                <input
                  type="text"
                  value={hireDraft.heroTitleAfter || ''}
                  onChange={(e) => setHireDraft({ ...hireDraft, heroTitleAfter: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#464555] mb-1">ქვესათაური</label>
              <textarea
                rows={2}
                value={hireDraft.heroSubtitle || ''}
                onChange={(e) => setHireDraft({ ...hireDraft, heroSubtitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E2E8F0]">
              {(hireDraft.trustMetrics || []).map((m, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] space-y-2">
                  <input
                    type="text"
                    value={m.value || ''}
                    onChange={(e) => updateHireArrayItem('trustMetrics', idx, 'value', e.target.value)}
                    placeholder="მაგ: 100%"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-extrabold"
                  />
                  <input
                    type="text"
                    value={m.label || ''}
                    onChange={(e) => updateHireArrayItem('trustMetrics', idx, 'label', e.target.value)}
                    placeholder="აღწერა"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[11px]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Steps */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm text-[#0B0719]">
                ნაბიჯები — „როგორ მუშაობს UnarHire?“ ({hireDraft.steps?.length || 0})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setHireDraft((prev) => ({
                    ...prev,
                    steps: [
                      ...(prev.steps || []),
                      {
                        num: String((prev.steps?.length || 0) + 1).padStart(2, '0'),
                        icon: 'Sparkles',
                        title: 'ახალი ნაბიჯი',
                        desc: '',
                        accent: 'from-violet-600 to-indigo-600',
                      },
                    ],
                  }))
                }
                className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-[#6C2BFF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ნაბიჯის დამატება</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(hireDraft.steps || []).map((step, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={step.num || ''}
                      onChange={(e) => updateHireArrayItem('steps', idx, 'num', e.target.value)}
                      className="w-12 px-2 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-mono font-bold text-center"
                    />
                    <select
                      value={step.icon || 'Sparkles'}
                      onChange={(e) => updateHireArrayItem('steps', idx, 'icon', e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold"
                    >
                      {HIRE_ICON_OPTIONS.map((ic) => (
                        <option key={ic} value={ic}>{ic}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={step.title || ''}
                      onChange={(e) => updateHireArrayItem('steps', idx, 'title', e.target.value)}
                      placeholder="სათაური"
                      className="flex-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHireDraft((prev) => ({
                          ...prev,
                          steps: prev.steps.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-gray-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={step.desc || ''}
                    onChange={(e) => updateHireArrayItem('steps', idx, 'desc', e.target.value)}
                    placeholder="ნაბიჯის აღწერა..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Features */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm text-[#0B0719]">
                უპირატესობები და შესაძლებლობები ({hireDraft.features?.length || 0})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setHireDraft((prev) => ({
                    ...prev,
                    features: [
                      ...(prev.features || []),
                      { icon: 'Sparkles', title: 'ახალი უპირატესობა', desc: '', badge: 'New' },
                    ],
                  }))
                }
                className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-[#6C2BFF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>უპირატესობის დამატება</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(hireDraft.features || []).map((feat, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] space-y-2.5">
                  <div className="flex items-center gap-2">
                    <select
                      value={feat.icon || 'Sparkles'}
                      onChange={(e) => updateHireArrayItem('features', idx, 'icon', e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold"
                    >
                      {HIRE_ICON_OPTIONS.map((ic) => (
                        <option key={ic} value={ic}>{ic}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={feat.badge || ''}
                      onChange={(e) => updateHireArrayItem('features', idx, 'badge', e.target.value)}
                      placeholder="ბეიჯი"
                      className="w-24 px-2 py-1 rounded-lg border border-[#E2E8F0] bg-white text-[11px] font-semibold"
                    />
                    <input
                      type="text"
                      value={feat.title || ''}
                      onChange={(e) => updateHireArrayItem('features', idx, 'title', e.target.value)}
                      placeholder="სათაური"
                      className="flex-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHireDraft((prev) => ({
                          ...prev,
                          features: prev.features.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-gray-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={feat.desc || ''}
                    onChange={(e) => updateHireArrayItem('features', idx, 'desc', e.target.value)}
                    placeholder="აღწერა..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* FAQs */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm text-[#0B0719]">
                ხშირად დასმული კითხვები ({hireDraft.faqs?.length || 0})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setHireDraft((prev) => ({
                    ...prev,
                    faqs: [...(prev.faqs || []), { q: 'ახალი კითხვა?', a: '' }],
                  }))
                }
                className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-[#6C2BFF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>კითხვის დამატება</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {(hireDraft.faqs || []).map((faq, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={faq.q || ''}
                      onChange={(e) => updateHireArrayItem('faqs', idx, 'q', e.target.value)}
                      placeholder="კითხვა"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHireDraft((prev) => ({
                          ...prev,
                          faqs: prev.faqs.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-gray-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.a || ''}
                    onChange={(e) => updateHireArrayItem('faqs', idx, 'a', e.target.value)}
                    placeholder="პასუხი..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUSINESS PAGE CMS */}
      {subTab === 'business' && (
        <div className="space-y-6">
          {/* Hero */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <h3 className="font-extrabold text-sm text-[#0B0719]">ბიზნესის გვერდის Hero</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">ბეიჯი</label>
                <input
                  type="text"
                  value={bizDraft.heroBadge || ''}
                  onChange={(e) => setBizDraft({ ...bizDraft, heroBadge: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">სათაური (ნაწილი 1)</label>
                <input
                  type="text"
                  value={bizDraft.heroTitleBefore || ''}
                  onChange={(e) => setBizDraft({ ...bizDraft, heroTitleBefore: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">გამოყოფილი ფრაზა</label>
                <input
                  type="text"
                  value={bizDraft.heroTitleHighlight || ''}
                  onChange={(e) => setBizDraft({ ...bizDraft, heroTitleHighlight: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#464555] mb-1">ქვესათაური</label>
              <textarea
                rows={2}
                value={bizDraft.heroSubtitle || ''}
                onChange={(e) => setBizDraft({ ...bizDraft, heroSubtitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
              />
            </div>
          </div>

          {/* Benefits */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm text-[#0B0719]">
                კორპორატიული უპირატესობები ({bizDraft.benefits?.length || 0})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setBizDraft((prev) => ({
                    ...prev,
                    benefits: [
                      ...(prev.benefits || []),
                      { icon: 'Layers', title: 'ახალი უპირატესობა', description: '', accent: 'text-[#6D28D9] bg-[#F4F4F6]' },
                    ],
                  }))
                }
                className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-[#6C2BFF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>დამატება</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(bizDraft.benefits || []).map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center gap-2">
                    <select
                      value={item.icon || 'Layers'}
                      onChange={(e) => updateBizArrayItem('benefits', idx, 'icon', e.target.value)}
                      className="px-2 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold"
                    >
                      {BUSINESS_ICON_OPTIONS.map((ic) => (
                        <option key={ic} value={ic}>{ic}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={item.title || ''}
                      onChange={(e) => updateBizArrayItem('benefits', idx, 'title', e.target.value)}
                      className="flex-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setBizDraft((prev) => ({
                          ...prev,
                          benefits: prev.benefits.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-gray-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={item.description || ''}
                    onChange={(e) => updateBizArrayItem('benefits', idx, 'description', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Packages */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm text-[#0B0719]">
                B2B პაკეტები ({bizDraft.packages?.length || 0})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setBizDraft((prev) => ({
                    ...prev,
                    packages: [
                      ...(prev.packages || []),
                      { name: 'Custom Plan', seats: '10+ ადგილი', badge: 'ახალი', highlight: false, features: [''] },
                    ],
                  }))
                }
                className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-[#6C2BFF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>პაკეტის დამატება</span>
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {(bizDraft.packages || []).map((pkg, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pkg.name || ''}
                      onChange={(e) => updateBizArrayItem('packages', idx, 'name', e.target.value)}
                      placeholder="პაკეტის სახელი"
                      className="flex-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setBizDraft((prev) => ({
                          ...prev,
                          packages: prev.packages.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-gray-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={pkg.seats || ''}
                      onChange={(e) => updateBizArrayItem('packages', idx, 'seats', e.target.value)}
                      placeholder="ადგილები"
                      className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-[11px]"
                    />
                    <input
                      type="text"
                      value={pkg.badge || ''}
                      onChange={(e) => updateBizArrayItem('packages', idx, 'badge', e.target.value)}
                      placeholder="ბეიჯი"
                      className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white text-[11px]"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={(pkg.features || []).join('\n')}
                    onChange={(e) =>
                      updateBizArrayItem(
                        'packages',
                        idx,
                        'features',
                        e.target.value.split('\n').filter((l) => l.trim().length > 0)
                      )
                    }
                    placeholder="თითო პუნქტი ახალ ხაზზე..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[11px]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
