import React, { useState, useEffect } from 'react';
import { Bot, Save, Key, ShieldCheck, Activity, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (სწრაფი & ეკონომიური)' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (ბალანსირებული)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (მაღალი ინტელექტი)' },
];

export function AdminAiSettingsTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [usage, setUsage] = useState(null);
  const [form, setForm] = useState({
    isEnabled: true,
    model: 'gemini-3.5-flash-lite',
    dailyLimitPerUser: 30,
    requireAiSubscription: true,
    systemPrompt: '',
    apiKey: '',
    hasApiKey: false,
    maskedApiKey: '',
    totalRequestsToday: 0,
    totalRequestsAllTime: 0,
  });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [data, usageData] = await Promise.all([
          api.ai.getAdminSettings(),
          api.admin.getAiUsageOverview(30).catch(() => null),
        ]);
        if (!cancelled && data) {
          setForm({
            ...data,
            apiKey: '',
          });
        }
        if (!cancelled && usageData) {
          setUsage(usageData);
        }
      } catch (err) {
        if (!cancelled) {
          setToast({ type: 'error', text: err.message || 'AI პარამეტრების ჩატვირთვა ვერ მოხერხდა.' });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const updated = await api.ai.updateAdminSettings({
        isEnabled: form.isEnabled,
        model: form.model,
        dailyLimitPerUser: Number(form.dailyLimitPerUser) || 30,
        requireAiSubscription: form.requireAiSubscription,
        systemPrompt: form.systemPrompt,
        apiKey: form.apiKey?.trim() || null,
      });
      setForm({ ...updated, apiKey: '' });
      setToast({ type: 'success', text: 'AI ასისტენტის პარამეტრები წარმატებით შეინახა.' });
    } catch (err) {
      setToast({ type: 'error', text: err.message || 'შენახვა ვერ მოხერხდა.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[28px] p-10 border border-[#E2E8F0] text-center text-sm text-unar-gray">
        იტვირთება AI პარამეტრები...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {toast && (
        <div className={`p-4 rounded-2xl border flex items-center gap-3 text-sm font-medium ${
          toast.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-red-50 border-red-200 text-red-700'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Telemetry Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#E2E8F0] shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#F4F4F6] text-unar-teal flex items-center justify-center">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-unar-gray">API სტატუსი</p>
            <p className="font-bold text-sm text-unar-navy">
              {form.hasApiKey ? `აქტიური (${form.maskedApiKey})` : 'გასაღები არ არის მითითებული'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E2E8F0] shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-unar-gray">დღევანდელი მოთხოვნები</p>
            <p className="font-poppins font-black text-xl text-unar-navy">{form.totalRequestsToday}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#E2E8F0] shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-unar-gray">სულ AI მოთხოვნა</p>
            <p className="font-poppins font-black text-xl text-unar-navy">{form.totalRequestsAllTime}</p>
          </div>
        </div>
      </div>

      {/* Main Config Card */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div>
            <h3 className="font-poppins font-bold text-lg text-unar-navy">Google Gemini AI კონფიგურაცია</h3>
            <p className="text-xs text-unar-gray">
              მართეთ AI მენტორის API გასაღები, მოდელი, დღიური ლიმიტები და გამოწერის წვდომა.
            </p>
          </div>

          <label className="flex items-center gap-2 cursor-pointer px-4 py-2 rounded-full bg-[#F4F4F6] border border-[#E2E8F0] text-xs font-bold text-unar-navy">
            <input
              type="checkbox"
              checked={form.isEnabled}
              onChange={(e) => setForm(prev => ({ ...prev, isEnabled: e.target.checked }))}
              className="rounded text-unar-teal focus:ring-unar-teal"
            />
            <span>AI ასისტენტი ჩართულია</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-unar-navy uppercase tracking-wider flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-unar-teal" />
              <span>Gemini API Key {form.hasApiKey && <span className="text-emerald-600 font-normal">(შენახულია: {form.maskedApiKey})</span>}</span>
            </label>
            <input
              type="password"
              value={form.apiKey}
              onChange={(e) => setForm(prev => ({ ...prev, apiKey: e.target.value }))}
              placeholder={form.hasApiKey ? 'ახალი გასაღების ჩასაწერად შეიყვანეთ აქ (ცარიელი = ძველი რჩება)' : 'AIzaSy...'}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-xs sm:text-sm font-mono focus:outline-none focus:border-unar-teal"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-unar-navy uppercase tracking-wider">
              Gemini მოდელი
            </label>
            <select
              value={form.model}
              onChange={(e) => setForm(prev => ({ ...prev, model: e.target.value }))}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-xs sm:text-sm bg-white font-semibold focus:outline-none focus:border-unar-teal"
            >
              {GEMINI_MODELS.map(m => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-unar-navy uppercase tracking-wider">
              დღიური ლიმიტი თითო სტუდენტზე (მოთხოვნა / დღე)
            </label>
            <input
              type="number"
              min="1"
              max="1000"
              value={form.dailyLimitPerUser}
              onChange={(e) => setForm(prev => ({ ...prev, dailyLimitPerUser: parseInt(e.target.value, 10) || 1 }))}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-xs sm:text-sm font-bold text-unar-navy focus:outline-none focus:border-unar-teal"
            />
          </div>

          <div className="flex items-center p-4 rounded-2xl bg-[#F4F4F6]/50 border border-[#E2E8F0]">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requireAiSubscription}
                onChange={(e) => setForm(prev => ({ ...prev, requireAiSubscription: e.target.checked }))}
                className="mt-0.5 rounded text-unar-teal focus:ring-unar-teal"
              />
              <div>
                <span className="text-xs font-bold text-unar-navy flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-unar-teal" />
                  <span>მხოლოდ Pro + AI გამომწერებისთვის</span>
                </span>
                <p className="text-[11px] text-unar-gray mt-0.5">
                  თუ გათიშულია, ნებისმიერ დარეგისტრირებულ სტუდენტს შეეძლება AI-ს ტესტირება დღიური ლიმიტის ფარგლებში.
                </p>
              </div>
            </label>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy uppercase tracking-wider">
            სისტემური ინსტრუქცია (System Prompt)
          </label>
          <textarea
            rows={4}
            value={form.systemPrompt}
            onChange={(e) => setForm(prev => ({ ...prev, systemPrompt: e.target.value }))}
            className="w-full px-4 py-3 rounded-xl border border-[#E2E8F0] text-xs sm:text-sm focus:outline-none focus:border-unar-teal"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-full bg-unar-teal hover:bg-unar-teal-dark text-white text-xs font-bold shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'ინახება...' : 'AI პარამეტრების შენახვა'}</span>
          </button>
        </div>
      </div>

      {/* Live AI Usage & UnarHire Cost Monitoring (Last 30 Days) */}
      {usage && (
        <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-poppins font-bold text-lg text-[#0B0719] flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#7C3AED]" />
                <span>AI ხარჯებისა და მოხმარების მონიტორინგი (ბოლო {usage.days} დღე)</span>
              </h4>
              <p className="text-xs text-[#464555] mt-0.5">
                Gemini ტოკენების მოხმარება, UnarHire ინტერვიუების წუთები და ყველაზე აქტიური მომხმარებლები.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#464555]">AI მოთხოვნები (დღეს / 30დ)</p>
              <p className="font-poppins font-black text-xl text-[#0B0719] mt-1">
                {usage.requestsToday} / {usage.requestsPeriod}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#464555]">ჯამური ტოკენები (30დ)</p>
              <p className="font-poppins font-black text-xl text-[#7C3AED] mt-1">
                {((usage.promptTokensPeriod || 0) + (usage.completionTokensPeriod || 0)).toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#464555]">UnarHire ინტერვიუები (30დ)</p>
              <p className="font-poppins font-black text-xl text-[#006C49] mt-1">
                {usage.interviewsPeriod} ({usage.interviewsToday} დღეს)
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0]">
              <p className="text-[11px] font-bold text-[#464555]">UnarHire აუდიო წუთები (30დ)</p>
              <p className="font-poppins font-black text-xl text-[#0B0719] mt-1">
                {usage.interviewMinutesPeriod} წთ
              </p>
            </div>
          </div>

          {Array.isArray(usage.topUsers) && usage.topUsers.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#464555] font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">ტოპ მომხმარებელი</th>
                    <th className="py-2.5 px-3">დღეს</th>
                    <th className="py-2.5 px-3">30 დღეში</th>
                    <th className="py-2.5 px-3">ტოკენები</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {usage.topUsers.map((u) => (
                    <tr key={u.userId}>
                      <td className="py-2.5 px-3">
                        <span className="font-bold text-[#0B0719]">{u.fullName}</span>{' '}
                        <span className="text-[#464555]">({u.email})</span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#7C3AED]">{u.requestsToday}</td>
                      <td className="py-2.5 px-3 font-bold text-[#0B0719]">{u.requestsPeriod}</td>
                      <td className="py-2.5 px-3 font-mono text-[#464555]">{Number(u.totalTokens || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
export default AdminAiSettingsTab;
