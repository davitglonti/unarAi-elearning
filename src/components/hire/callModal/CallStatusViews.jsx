import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import UnarFox from '../../UnarFox';

export function ConnectingView() {
  return (
    <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
      <Loader2 className="w-10 h-10 text-violet-400 animate-spin" />
      <div className="text-base font-bold">ვუკავშირდებით UnarHire AI ინტერვიუერს...</div>
      <div className="text-xs text-white/60">გთხოვთ დაუშვათ მიკროფონის გამოყენება ბრაუზერში</div>
    </div>
  );
}

export function ScoringView() {
  return (
    <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
      <UnarFox variant="thinking" size={120} />
      <div className="text-lg font-bold">ინტერვიუ სრულდება და ითვლება ქულა...</div>
      <div className="text-xs text-white/60 max-w-md">
        ვაანალიზებთ ტექნიკურ სიღრმეს, პრაქტიკულ აზროვნებასა და კომუნიკაციას. სულ რამდენიმე წამი.
      </div>
    </div>
  );
}

export function ErrorView({ errorMessage, onRetry, onClose }) {
  return (
    <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center">
        <AlertCircle className="w-6 h-6 text-rose-300" />
      </div>
      <div className="text-base font-bold text-white">ზარის დამუშავება ვერ დასრულდა</div>
      <p className="text-sm text-rose-200/90 max-w-md">{errorMessage}</p>
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold transition"
        >
          თავიდან ცდა
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition"
        >
          დახურვა
        </button>
      </div>
    </div>
  );
}
