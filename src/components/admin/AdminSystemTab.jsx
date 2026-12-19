import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Send,
  Sliders,
  Database,
  HardDrive,
  Cpu,
  Mail,
  Loader2,
  Save,
} from 'lucide-react';
import { api, getSwaggerUrl } from '../../services/api';
import { useSettings } from '../../context/SettingsContext';
import { notify } from '../common/dialogService';

export function AdminSystemTab() {
  const { settings, updateSettings } = useSettings();
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [testEmail, setTestEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const [flags, setFlags] = useState({
    unarHirePublicEnabled: Boolean(settings?.unarHirePublicEnabled),
    maintenanceModeEnabled: Boolean(settings?.maintenanceModeEnabled),
    maintenanceMessage:
      settings?.maintenanceMessage ||
      'პლატფორმაზე მიმდინარეობს გეგმიური ტექნიკური განახლება. მალე დავბრუნდებით!',
    registrationsEnabled: settings?.registrationsEnabled !== false,
    dailyAiRequestLimit: Number(settings?.dailyAiRequestLimit || 100),
  });
  const [savingFlags, setSavingFlags] = useState(false);

  useEffect(() => {
    setFlags({
      unarHirePublicEnabled: Boolean(settings?.unarHirePublicEnabled),
      maintenanceModeEnabled: Boolean(settings?.maintenanceModeEnabled),
      maintenanceMessage:
        settings?.maintenanceMessage ||
        'პლატფორმაზე მიმდინარეობს გეგმიური ტექნიკური განახლება. მალე დავბრუნდებით!',
      registrationsEnabled: settings?.registrationsEnabled !== false,
      dailyAiRequestLimit: Number(settings?.dailyAiRequestLimit || 100),
    });
  }, [settings]);

  const loadHealth = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const data = await api.admin.getSystemHealth();
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const handleSaveFlags = async () => {
    setSavingFlags(true);
    try {
      await updateSettings({
        unarHirePublicEnabled: flags.unarHirePublicEnabled,
        maintenanceModeEnabled: flags.maintenanceModeEnabled,
        maintenanceMessage: flags.maintenanceMessage,
        registrationsEnabled: flags.registrationsEnabled,
        dailyAiRequestLimit: Number(flags.dailyAiRequestLimit) || 100,
      });
      notify('Feature Flags წარმატებით შეინახა!', 'success');
    } catch (err) {
      notify(err.message || 'პარამეტრების შენახვა ვერ მოხერხდა.', 'error');
    } finally {
      setSavingFlags(false);
    }
  };

  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    setSendingEmail(true);
    try {
      const res = await api.admin.sendTestEmail(testEmail.trim());
      notify(res?.message || 'სატესტო წერილი გაიგზავნა.', 'success');
    } catch (err) {
      notify(err.message || 'SMTP ტესტი ჩავარდა.', 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  const swaggerUrl = getSwaggerUrl();
  const displaySwaggerUrl =
    typeof window !== 'undefined' && !swaggerUrl.startsWith('http')
      ? `${window.location.origin}${swaggerUrl}`
      : swaggerUrl;

  return (
    <div className="space-y-8">
      {/* 1. Feature Flags & Operational Controls */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-poppins font-bold text-xl text-[#0B0719] flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#7C3AED]" />
              <span>Feature Flags & პლატფორმის მართვა</span>
            </h3>
            <p className="text-xs text-[#464555] mt-1">
              ჩართეთ ან გამორთეთ კრიტიკული ფუნქციები მყისიერად — კოდის ხელახალი დეპლოის გარეშე.
            </p>
          </div>
          <button
            type="button"
            disabled={savingFlags}
            onClick={handleSaveFlags}
            className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {savingFlags ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>ცვლილებების შენახვა</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="font-bold text-xs text-[#0B0719]">UnarHire საჯაროდ გახსნა (ყველა Pro სტუდენტისთვის)</p>
              <p className="text-[11px] text-[#464555] mt-1">
                გამორთულ მდგომარეობაში UnarHire ღიაა მხოლოდ ადმინისთვის, სხვებს უჩანთ „დეველოპმენტის პროცესშია“.
              </p>
            </div>
            <input
              type="checkbox"
              checked={flags.unarHirePublicEnabled}
              onChange={(e) => setFlags((f) => ({ ...f, unarHirePublicEnabled: e.target.checked }))}
              className="w-5 h-5 accent-[#7C3AED] mt-0.5 shrink-0"
            />
          </label>

          <label className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="font-bold text-xs text-[#0B0719]">ახალი რეგისტრაციების დაშვება</p>
              <p className="text-[11px] text-[#464555] mt-1">
                გამორთვის შემთხვევაში ახალი ანგარიშების შექმნა დროებით დაიბლოკება (სერვერის დონეზეც).
              </p>
            </div>
            <input
              type="checkbox"
              checked={flags.registrationsEnabled}
              onChange={(e) => setFlags((f) => ({ ...f, registrationsEnabled: e.target.checked }))}
              className="w-5 h-5 accent-[#7C3AED] mt-0.5 shrink-0"
            />
          </label>

          <label className="p-4 rounded-2xl border border-amber-200 bg-amber-50/50 flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <p className="font-bold text-xs text-amber-950">ტექნიკური სამუშაოების რეჟიმი (Maintenance Mode)</p>
              <p className="text-[11px] text-amber-800 mt-1">
                ჩართვისას სტუმრებს და სტუდენტებს გამოუჩნდებათ ტექნიკური პაუზის ბანერი (ადმინი ჩვეულებრივად მუშაობს).
              </p>
            </div>
            <input
              type="checkbox"
              checked={flags.maintenanceModeEnabled}
              onChange={(e) => setFlags((f) => ({ ...f, maintenanceModeEnabled: e.target.checked }))}
              className="w-5 h-5 accent-amber-600 mt-0.5 shrink-0"
            />
          </label>

          <div className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] space-y-2">
            <label className="block font-bold text-xs text-[#0B0719]">
              დღიური AI მოთხოვნების ლიმიტი (თითო სტუდენტზე)
            </label>
            <input
              type="number"
              min={5}
              max={10000}
              value={flags.dailyAiRequestLimit}
              onChange={(e) => setFlags((f) => ({ ...f, dailyAiRequestLimit: e.target.value }))}
              className="w-32 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold bg-white"
            />
          </div>
        </div>

        {flags.maintenanceModeEnabled && (
          <div>
            <label className="block text-[11px] font-bold text-[#464555] mb-1">
              ტექნიკური პაუზის შეტყობინება
            </label>
            <input
              type="text"
              value={flags.maintenanceMessage}
              onChange={(e) => setFlags((f) => ({ ...f, maintenanceMessage: e.target.value }))}
              className="w-full px-4 py-2.5 rounded-xl border border-amber-300 text-xs text-[#0B0719]"
            />
          </div>
        )}
      </div>

      {/* 2. Live System Health + SMTP Test */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-poppins font-bold text-xl text-[#0B0719]">სისტემის რეალური სტატუსი</h3>
            <button
              type="button"
              onClick={loadHealth}
              className="px-3 py-1.5 rounded-full border border-[#E2E8F0] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHealth ? 'animate-spin' : ''}`} />
              <span>შემოწმება</span>
            </button>
          </div>

          {loadingHealth && !health ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#464555]">
              <Loader2 className="w-4 h-4 animate-spin text-[#7C3AED]" />
              <span>ტელემეტრია იტვირთება...</span>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`p-4 rounded-2xl border flex items-center gap-3 ${
                  health?.databaseConnected
                    ? 'bg-emerald-50/80 border-emerald-200'
                    : 'bg-rose-50 border-rose-200'
                }`}
              >
                {health?.databaseConnected ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
                <div className="text-xs">
                  <p className="font-bold text-[#0B0719] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5" />
                    <span>ბაზა: {health?.databaseProvider || 'PostgreSQL'}</span>
                  </p>
                  <p className="text-[#464555]">
                    დაყოვნება: {health?.databaseLatencyMs ?? 0}ms · მომხმარებლები: {health?.usersCount ?? 0} · კურსები: {health?.coursesCount ?? 0} · Tracks: {health?.tracksCount ?? 0}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-[#FAFAFB] rounded-2xl border border-[#E2E8F0] flex items-center gap-3 text-xs">
                <HardDrive className="w-5 h-5 text-[#7C3AED] shrink-0" />
                <div>
                  <p className="font-bold text-[#0B0719]">
                    დისკი: {health?.diskFreeGb ?? 0} GB თავისუფალი / {health?.diskTotalGb ?? 0} GB
                  </p>
                  <p className="text-[#464555]">
                    ატვირთული ფაილები (/uploads): {health?.uploadsSizeMb ?? 0} MB
                  </p>
                </div>
              </div>

              <div className="p-4 bg-[#FAFAFB] rounded-2xl border border-[#E2E8F0] flex items-center gap-3 text-xs">
                <Cpu className="w-5 h-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="font-bold text-[#0B0719]">
                    {health?.dotNetVersion || '.NET 9'} · RAM: {health?.processMemoryMb ?? 0} MB
                  </p>
                  <p className="text-[#464555]">
                    Uptime: {health?.uptimeHours ?? 0} სთ · ინტერვიუები: {health?.interviewsCount ?? 0} · Audit ლოგები: {health?.auditLogsCount ?? 0}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* SMTP Test */}
          <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-4">
            <h3 className="font-poppins font-bold text-lg text-[#0B0719] flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#7C3AED]" />
              <span>SMTP ელ-ფოსტის ტესტი</span>
            </h3>
            <p className="text-xs text-[#464555]">
              სტატუსი:{' '}
              <strong className={health?.smtpConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                {health?.smtpConfigured ? `კონფიგურირებულია (${health.smtpHost})` : 'არ არის კონფიგურირებული'}
              </strong>
            </p>
            <form onSubmit={handleSendTestEmail} className="flex gap-2">
              <input
                type="email"
                required
                placeholder="admin@unarai.com"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-xs"
              />
              <button
                type="submit"
                disabled={sendingEmail}
                className="px-4 py-2.5 rounded-xl bg-[#0B0719] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {sendingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>გაგზავნა</span>
              </button>
            </form>
          </div>

          {/* Swagger */}
          <div className="bg-slate-900 rounded-[28px] p-6 text-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-violet-300">{displaySwaggerUrl}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">200 OK</span>
            </div>
            <p className="text-xs text-slate-300">
              ინტერაქტიული OpenAPI / Swagger დოკუმენტაცია ყველა ენდპოინტისთვის.
            </p>
            <a
              href={swaggerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#7C3AED] text-white font-bold text-xs hover:bg-[#6D28D9] transition-colors"
            >
              <span>Swagger UI-ს გახსნა</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
export default AdminSystemTab;
