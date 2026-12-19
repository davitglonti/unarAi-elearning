import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  HelpCircle,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { defaultInstructorGuide } from '../../context/settings/defaultInstructorGuide';
import { api, resolveBackendUrl } from '../../services/api';
import { notify } from '../common/dialogService';

export function AdminInstructorGuideCmsTab() {
  const { settings, updateInstructorGuide } = useSettings();
  const [form, setForm] = useState(() => settings?.instructorGuide || defaultInstructorGuide);
  const [saving, setSaving] = useState(false);
  const [uploadingStepIdx, setUploadingStepIdx] = useState(null);

  useEffect(() => {
    if (settings?.instructorGuide) {
      setForm(settings.instructorGuide);
    }
  }, [settings?.instructorGuide]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateInstructorGuide(form);
      notify('ლექტორის გზამკვლევი და კითხვა-პასუხი წარმატებით შეინახა!', 'success');
    } catch (err) {
      notify(err.message || 'შენახვა ვერ მოხერხდა.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setForm(defaultInstructorGuide);
    notify('ნაგულისხმევი შაბლონი ჩაიტვირთა — დასამახსოვრებლად დააჭირეთ „შენახვა“-ს.', 'info');
  };

  const updateStep = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      steps: (prev.steps || []).map((s, i) => (i === idx ? { ...s, [field]: value } : s)),
    }));
  };

  const handleUploadStepImage = async (idx, file) => {
    if (!file) return;
    setUploadingStepIdx(idx);
    try {
      const res = await api.admin.uploadAsset(file);
      if (res?.url) {
        updateStep(idx, 'imageUrl', res.url);
        notify('ფოტო აიტვირთა!', 'success');
      }
    } catch (err) {
      notify(err.message || 'ფოტოს ატვირთვა ვერ მოხერხდა.', 'error');
    } finally {
      setUploadingStepIdx(null);
    }
  };

  const addStep = () => {
    const nextNum = (form.steps?.length || 0) + 1;
    setForm((prev) => ({
      ...prev,
      steps: [
        ...(prev.steps || []),
        {
          id: `step-${Date.now()}`,
          badge: `ნაბიჯი ${nextNum}`,
          title: '',
          description: '',
          tip: '',
          imageUrl: '',
        },
      ],
    }));
  };

  const removeStep = (idx) => {
    setForm((prev) => ({
      ...prev,
      steps: (prev.steps || []).filter((_, i) => i !== idx),
    }));
  };

  const updateFaq = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      faqs: (prev.faqs || []).map((f, i) => (i === idx ? { ...f, [field]: value } : f)),
    }));
  };

  const addFaq = () => {
    setForm((prev) => ({
      ...prev,
      faqs: [
        ...(prev.faqs || []),
        { id: `faq-${Date.now()}`, question: '', answer: '' },
      ],
    }));
  };

  const removeFaq = (idx) => {
    setForm((prev) => ({
      ...prev,
      faqs: (prev.faqs || []).filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-poppins font-bold text-xl text-[#0B0719] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#7C3AED]" />
              <span>ლექტორის გზამკვლევი და კითხვა-პასუხი (CMS)</span>
            </h3>
            <p className="text-xs text-[#464555] mt-1">
              მართეთ ინსტრუქციები, ფოტოები და ხშირად დასმული კითხვები, რომლებსაც ლექტორები ხედავენ „კითხვა-პასუხი“ სექციაში.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 rounded-full bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ნაგულისხმევი</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>შენახვა</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-[#464555] mb-1">მთავარი სათაური</label>
            <input
              type="text"
              value={form.title || ''}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#0B0719]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#464555] mb-1">ქვესათაური</label>
            <input
              type="text"
              value={form.subtitle || ''}
              onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs text-[#0B0719]"
            />
          </div>
        </div>
      </div>

      {/* Illustrated Steps Editor */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h4 className="font-poppins font-bold text-lg text-[#0B0719]">
            ნაბიჯ-ნაბიჯ ინსტრუქციები (ფოტოებით)
          </h4>
          <button
            type="button"
            onClick={addStep}
            className="px-4 py-2 rounded-full bg-violet-50 text-[#6D28D9] border border-violet-200 hover:bg-violet-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ნაბიჯის დამატება</span>
          </button>
        </div>

        <div className="space-y-4">
          {(form.steps || []).map((step, idx) => (
            <div key={step.id || idx} className="p-5 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="text"
                    value={step.badge || ''}
                    onChange={(e) => updateStep(idx, 'badge', e.target.value)}
                    placeholder="ნაბიჯი 1"
                    className="w-28 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold text-[#6D28D9]"
                  />
                  <input
                    type="text"
                    value={step.title || ''}
                    onChange={(e) => updateStep(idx, 'title', e.target.value)}
                    placeholder="ნაბიჯის სათაური"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold text-[#0B0719]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeStep(idx)}
                  className="p-2 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <textarea
                rows={3}
                value={step.description || ''}
                onChange={(e) => updateStep(idx, 'description', e.target.value)}
                placeholder="დეტალური აღწერა..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#0B0719]"
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={step.tip || ''}
                  onChange={(e) => updateStep(idx, 'tip', e.target.value)}
                  placeholder="რჩევა (Pro Tip) — არასავალდებულო"
                  className="px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#0B0719]"
                />

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={step.imageUrl || ''}
                    onChange={(e) => updateStep(idx, 'imageUrl', e.target.value)}
                    placeholder="ფოტოს URL ან ატვირთეთ →"
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#0B0719]"
                  />
                  <label className="px-3.5 py-2 rounded-xl bg-[#0B0719] hover:bg-[#7C3AED] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    {uploadingStepIdx === idx ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UploadCloud className="w-3.5 h-3.5" />
                    )}
                    <span>ფოტო</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadStepImage(idx, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              {step.imageUrl && (
                <img
                  src={resolveBackendUrl(step.imageUrl)}
                  alt={step.title}
                  className="h-28 rounded-xl border border-[#E2E8F0] object-cover"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* FAQ Editor */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h4 className="font-poppins font-bold text-lg text-[#0B0719] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#7C3AED]" />
            <span>ხშირად დასმული კითხვები (FAQ)</span>
          </h4>
          <button
            type="button"
            onClick={addFaq}
            className="px-4 py-2 rounded-full bg-violet-50 text-[#6D28D9] border border-violet-200 hover:bg-violet-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>კითხვის დამატება</span>
          </button>
        </div>

        <div className="space-y-3">
          {(form.faqs || []).map((faq, idx) => (
            <div key={faq.id || idx} className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={faq.question || ''}
                  onChange={(e) => updateFaq(idx, 'question', e.target.value)}
                  placeholder="კითხვა..."
                  className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-bold text-[#0B0719]"
                />
                <button
                  type="button"
                  onClick={() => removeFaq(idx)}
                  className="p-2 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={2}
                value={faq.answer || ''}
                onChange={(e) => updateFaq(idx, 'answer', e.target.value)}
                placeholder="პასუხი..."
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#0B0719]"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
export default AdminInstructorGuideCmsTab;
