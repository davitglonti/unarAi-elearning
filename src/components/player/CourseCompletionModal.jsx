import React, { useEffect, useState } from 'react';
import { 
  ShieldAlert, AlertTriangle, RefreshCw, X, 
  Award, ArrowRight, Sparkles 
} from 'lucide-react';
import { UnarFox } from '../UnarFox';

export function CourseCompletionModal({
  strikeModal,
  setStrikeModal,
  handleRetakeQuiz,
  showCompletionCelebration,
  setShowCompletionCelebration,
  earnedCertificate,
  resolvedUser,
  courseContent,
  activeCourse,
  copiedCertLink,
  handleCopyCertLink,
  handleDownloadPdf,
  setActivePage,
}) {
  const [redirectProgress, setRedirectProgress] = useState(0);

  useEffect(() => {
    if (!showCompletionCelebration || !earnedCertificate || !setActivePage) {
      setRedirectProgress(0);
      return;
    }

    const totalMs = 2600;
    const started = Date.now();
    const tick = setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - started) / totalMs) * 100));
      setRedirectProgress(pct);
    }, 50);

    const timer = setTimeout(() => {
      setShowCompletionCelebration(false);
      setActivePage('certificate-detail', earnedCertificate);
    }, totalMs);

    return () => {
      clearInterval(tick);
      clearTimeout(timer);
    };
  }, [showCompletionCelebration, earnedCertificate, setActivePage, setShowCompletionCelebration]);

  return (
    <>
      {/* STRIKE WARNING & DISQUALIFICATION OVERLAY MODAL */}
      {strikeModal?.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className={`max-w-md w-full p-6 sm:p-7 rounded-3xl border shadow-2xl space-y-5 text-center ${
            strikeModal.strikes >= 3
              ? 'bg-red-950/95 border-red-500/60'
              : 'bg-slate-900 border-amber-500/60'
          }`}>
            <div className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-lg ${
              strikeModal.strikes >= 3
                ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/40 animate-pulse'
            }`}>
              {strikeModal.strikes >= 3 ? (
                <ShieldAlert className="w-8 h-8" />
              ) : (
                <AlertTriangle className="w-8 h-8" />
              )}
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-lg text-white">
                {strikeModal.strikes >= 3
                  ? '❌ გამოცდა გაუქმებულია (დისკვალიფიკაცია)'
                  : `⚠️ საგამოცდო წესების დარღვევა (${strikeModal.strikes} / 3)`}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {strikeModal.message}
              </p>
            </div>

            <div className="pt-2">
              {strikeModal.strikes >= 3 ? (
                <button
                  onClick={() => {
                    setStrikeModal({ isOpen: false, strikes: 0, message: '' });
                    if (handleRetakeQuiz) handleRetakeQuiz();
                  }}
                  className="w-full py-3 rounded-full bg-red-500 hover:bg-red-600 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>გასაგებია (საგამოცდო პაუზაზე გადასვლა)</span>
                </button>
              ) : (
                <button
                  onClick={() => setStrikeModal({ isOpen: false, strikes: strikeModal.strikes, message: '' })}
                  className="w-full py-3 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-lg transition-all"
                >
                  გასაგებია, ვაგრძელებ გამოცდას
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COURSE COMPLETION — UNARFOX CELEBRATION & DIRECT CERTIFICATE REDIRECT */}
      {showCompletionCelebration && (
        <div className="fixed inset-0 z-50 bg-[#0B0719]/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="relative max-w-md w-full bg-[#120D24] text-white border border-violet-500/30 rounded-3xl shadow-2xl p-6 sm:p-8 text-center space-y-5 animate-in zoom-in-95">
            <button
              type="button"
              onClick={() => setShowCompletionCelebration(false)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition cursor-pointer"
              title="დახურვა"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="pt-1">
              <UnarFox
                variant="celebrate"
                size={165}
                className="mx-auto max-sm:!w-[125px] max-sm:!h-[125px]"
              />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                კურსი დასრულებულია 100%
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">
                გილოცავთ! წარმატებით დაასრულეთ კურსი!
              </h2>
              <p className="text-sm font-semibold text-violet-300">
                {earnedCertificate?.courseTitle || courseContent?.title || activeCourse?.title}
              </p>
              <p className="text-xs text-white/70 leading-relaxed">
                თქვენი ოფიციალური სერტიფიკატი მზად არის — გადაგიყვანთ სერტიფიკატის გვერდზე...
              </p>
            </div>

            {/* Auto-redirect progress bar */}
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-75"
                style={{ width: `${earnedCertificate ? redirectProgress : 25}%` }}
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={!earnedCertificate}
                onClick={() => {
                  setShowCompletionCelebration(false);
                  if (setActivePage) setActivePage('certificate-detail', earnedCertificate);
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs font-extrabold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 shadow-lg shadow-violet-900/40 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Award className="w-4 h-4" />
                <span>სერტიფიკატის ნახვა</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setShowCompletionCelebration(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs font-semibold text-white/75 hover:text-white bg-white/10 hover:bg-white/15 transition-all cursor-pointer"
              >
                დარჩენა კურსში
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
export default CourseCompletionModal;
