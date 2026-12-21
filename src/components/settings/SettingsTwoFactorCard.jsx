import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ShieldCheck, ShieldAlert, Copy, Check, Download, KeyRound,
  Loader2, RefreshCw, X, Lock
} from 'lucide-react';
import { api } from '../../services/api';

export default function SettingsTwoFactorCard({ currentUser, onUserUpdated, setNotice }) {
  const isEnabled = Boolean(currentUser?.isTwoFactorEnabled);
  const recoveryRemaining = Number(currentUser?.twoFactorRecoveryCodesRemaining || 0);
  const isAdmin = currentUser?.role === 'Admin';

  const [step, setStep] = useState('idle'); // 'idle' | 'setup' | 'recovery'
  const [setupData, setSetupData] = useState(null); // { secret, otpAuthUri }
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [copiedKey, setCopiedKey] = useState('');
  const [busy, setBusy] = useState(false);

  // Disable / Regenerate modal
  const [modalMode, setModalMode] = useState(null); // null | 'disable' | 'regen'
  const [modalCode, setModalCode] = useState('');
  const [modalPassword, setModalPassword] = useState('');

  useEffect(() => {
    let active = true;
    if (!setupData?.otpAuthUri) {
      setQrDataUrl('');
      return undefined;
    }
    QRCode.toDataURL(setupData.otpAuthUri, {
      width: 220,
      margin: 2,
      color: { dark: '#0B0719', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [setupData?.otpAuthUri]);

  const copyText = async (value, tag) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(tag);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadRecoveryCodes = (codes) => {
    const content = [
      'UnarAi — 2FA Recovery Codes (ერთჯერადი სარეზერვო კოდები)',
      `ანგარიში: ${currentUser?.email || ''}`,
      `თარიღი: ${new Date().toLocaleString('ka-GE')}`,
      '',
      'შეინახეთ ეს კოდები უსაფრთხო ადგილას. თითოეული კოდი გამოიყენება მხოლოდ ერთხელ.',
      '',
      ...codes.map((c, i) => `${i + 1}. ${c}`),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'unarai-2fa-recovery-codes.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const refreshProfile = async () => {
    try {
      const updated = await api.users.getProfile();
      if (updated && onUserUpdated) onUserUpdated(updated);
    } catch {
      // ignore refresh errors
    }
  };

  const handleStartSetup = async () => {
    setBusy(true);
    setNotice?.(null);
    try {
      const data = await api.auth.setupTwoFactor();
      setSetupData(data);
      setVerifyCode('');
      setStep('setup');
    } catch (err) {
      setNotice?.({ type: 'error', text: err?.message || '2FA-ს დაწყება ვერ მოხერხდა.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSetup = async (e) => {
    e.preventDefault();
    const cleaned = verifyCode.replace(/\s+/g, '');
    if (cleaned.length < 6) {
      setNotice?.({ type: 'error', text: 'შეიყვანეთ 6-ნიშნა კოდი Authenticator აპლიკაციიდან.' });
      return;
    }
    setBusy(true);
    setNotice?.(null);
    try {
      const res = await api.auth.confirmTwoFactor(cleaned);
      setRecoveryCodes(res?.recoveryCodes || []);
      setSetupData(null);
      setVerifyCode('');
      setStep('recovery');
      await refreshProfile();
      setNotice?.({ type: 'success', text: 'ორფაქტორიანი ავთენტიფიკაცია (2FA) წარმატებით ჩაირთო!' });
    } catch (err) {
      setNotice?.({ type: 'error', text: err?.message || 'კოდი არასწორია.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDisableSubmit = async (e) => {
    e.preventDefault();
    if (!modalCode.trim()) return;
    setBusy(true);
    setNotice?.(null);
    try {
      await api.auth.disableTwoFactor({
        password: modalPassword || undefined,
        code: modalCode.trim(),
      });
      setModalMode(null);
      setModalCode('');
      setModalPassword('');
      setStep('idle');
      await refreshProfile();
      setNotice?.({ type: 'success', text: 'ორფაქტორიანი ავთენტიფიკაცია გამორთულია.' });
    } catch (err) {
      setNotice?.({ type: 'error', text: err?.message || '2FA-ს გამორთვა ვერ მოხერხდა.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRegenSubmit = async (e) => {
    e.preventDefault();
    if (!modalCode.trim()) return;
    setBusy(true);
    setNotice?.(null);
    try {
      const res = await api.auth.regenerateRecoveryCodes(modalCode.trim());
      setRecoveryCodes(res?.recoveryCodes || []);
      setModalMode(null);
      setModalCode('');
      setStep('recovery');
      await refreshProfile();
      setNotice?.({ type: 'success', text: 'ახალი სარეზერვო კოდები გენერირებულია.' });
    } catch (err) {
      setNotice?.({ type: 'error', text: err?.message || 'კოდების განახლება ვერ მოხერხდა.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#E4E4E7] p-6 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              isEnabled
                ? 'bg-emerald-50 text-emerald-600'
                : isAdmin
                ? 'bg-amber-50 text-amber-600'
                : 'bg-[#F4F4F6] text-[#7C3AED]'
            }`}
          >
            {isEnabled ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-poppins font-bold text-base sm:text-lg text-[#0B0719]">
                ორფაქტორიანი ავთენტიფიკაცია (2FA)
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isEnabled
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-[#F4F4F6] text-[#52525B]'
                }`}
              >
                {isEnabled ? 'ჩართულია' : 'გამორთულია'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#52525B] mt-1 leading-relaxed">
              დაიცავით ანგარიში Google Authenticator, Microsoft Authenticator ან 1Password-ის 6-ნიშნა კოდით.
              {isAdmin && !isEnabled && (
                <span className="block text-amber-700 font-semibold mt-1">
                  ადმინისტრატორის ანგარიშისთვის 2FA-ს ჩართვა რეკომენდებულია უსაფრთხოებისთვის.
                </span>
              )}
            </p>
          </div>
        </div>

        {step === 'idle' && !isEnabled && (
          <button
            type="button"
            disabled={busy}
            onClick={handleStartSetup}
            className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            <span>2FA-ს ჩართვა</span>
          </button>
        )}
      </div>

      {/* Active state controls */}
      {step === 'idle' && isEnabled && (
        <div className="pt-4 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#52525B]">
            დარჩენილი სარეზერვო (Recovery) კოდები:{' '}
            <strong className="text-[#0B0719]">{recoveryRemaining} / 8</strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setModalMode('regen');
                setModalCode('');
              }}
              className="px-3.5 py-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E7] text-[#0B0719] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Recovery კოდების განახლება</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setModalMode('disable');
                setModalCode('');
                setModalPassword('');
              }}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>2FA-ს გამორთვა</span>
            </button>
          </div>
        </div>
      )}

      {/* Setup step: QR Code + Confirm */}
      {step === 'setup' && setupData && (
        <div className="pt-4 border-t border-[#E4E4E7] grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-5 flex flex-col items-center gap-3">
            <div className="p-3 bg-white rounded-2xl border border-[#E4E4E7] shadow-xs">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="2FA QR Code" className="w-48 h-48 rounded-lg" />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#7C3AED]" />
                </div>
              )}
            </div>
            <p className="text-[11px] text-[#71717A] text-center">
              დაასკანერეთ Google / Microsoft Authenticator აპლიკაციით
            </p>
          </div>

          <div className="md:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#0B0719]">
                ან შეიყვანეთ გასაღები ხელით:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-xl bg-[#F4F4F6] border border-[#E4E4E7] text-xs font-mono font-bold text-[#0B0719] break-all select-all">
                  {setupData.secret}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(setupData.secret, 'secret')}
                  className="p-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E7] text-[#0B0719] cursor-pointer shrink-0"
                  title="კოპირება"
                >
                  {copiedKey === 'secret' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <form onSubmit={handleConfirmSetup} className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#0B0719]">
                  შეიყვანეთ აპლიკაციაში გამოჩენილი 6-ნიშნა კოდი:
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="123456"
                  className="w-full max-w-[220px] h-11 px-4 rounded-xl bg-[#F4F4F6] border border-[#E4E4E7] text-base font-mono font-bold tracking-[0.25em] text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>დადასტურება და ჩართვა</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('idle');
                    setSetupData(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E7] text-[#52525B] text-xs font-bold cursor-pointer"
                >
                  გაუქმება
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-time Recovery Codes display */}
      {step === 'recovery' && recoveryCodes.length > 0 && (
        <div className="pt-4 border-t border-[#E4E4E7] space-y-4">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
            <strong>აუცილებლად შეინახეთ ეს 8 ერთჯერადი კოდი!</strong> თუ ტელეფონი დაკარგეთ, ამ კოდებით შეძლებთ ანგარიშში შესვლას. ეს კოდები მეტჯერ აღარ გამოჩნდება.
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {recoveryCodes.map((code) => (
              <div
                key={code}
                className="px-3 py-2 rounded-xl bg-[#F4F4F6] border border-[#E4E4E7] font-mono text-xs font-bold text-[#0B0719] text-center select-all"
              >
                {code}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyText(recoveryCodes.join('\n'), 'codes')}
              className="px-4 py-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E7] text-[#0B0719] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'codes' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'codes' ? 'დაკოპირდა' : 'ყველას კოპირება'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadRecoveryCodes(recoveryCodes)}
              className="px-4 py-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E7] text-[#0B0719] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.txt ჩამოტვირთვა</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRecoveryCodes([]);
                setStep('idle');
              }}
              className="px-5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold cursor-pointer ml-auto"
            >
              შევინახე, დასრულება
            </button>
          </div>
        </div>
      )}

      {/* Disable / Regenerate Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-[#0B0719]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={modalMode === 'disable' ? handleDisableSubmit : handleRegenSubmit}
            className="w-full max-w-md bg-white rounded-3xl border border-[#E4E4E7] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-poppins font-bold text-base text-[#0B0719]">
                {modalMode === 'disable' ? '2FA-ს გამორთვა' : 'Recovery კოდების განახლება'}
              </h4>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 rounded-lg text-[#71717A] hover:bg-[#F4F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalMode === 'disable' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#0B0719]">
                  მიმდინარე პაროლი (არასავალდებულო Google ანგარიშისთვის)
                </label>
                <input
                  type="password"
                  value={modalPassword}
                  onChange={(e) => setModalPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-4 rounded-xl bg-[#F4F4F6] border border-[#E4E4E7] text-sm text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0B0719]">
                6-ნიშნა 2FA კოდი ან Recovery კოდი *
              </label>
              <input
                type="text"
                required
                value={modalCode}
                onChange={(e) => setModalCode(e.target.value)}
                placeholder="123456 ან ABCD-1234"
                className="w-full h-11 px-4 rounded-xl bg-[#F4F4F6] border border-[#E4E4E7] text-sm font-mono font-bold text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-4 py-2 rounded-xl bg-[#F4F4F6] text-[#52525B] text-xs font-bold cursor-pointer"
              >
                გაუქმება
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`px-5 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  modalMode === 'disable' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#7C3AED] hover:bg-[#6D28D9]'
                }`}
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{modalMode === 'disable' ? 'გამორთვა' : 'განახლება'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
