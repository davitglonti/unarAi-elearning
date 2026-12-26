import React, { useState } from 'react';
import { Check, Copy, Smartphone, X } from 'lucide-react';

/**
 * Floating dark-glass card displayed inside the PC/TV video player when a user taps
 * "კომპიუტერზე გაგზავნა" on the Mobile Second Screen companion.
 */
export function SecondScreenSnippetPopup({ snippet, onDismiss }) {
  const [copied, setCopied] = useState(false);

  if (!snippet?.text) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for older browsers
      try {
        const ta = document.createElement('textarea');
        ta.value = snippet.text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div
      className="absolute bottom-16 right-4 z-50 w-[min(92%,380px)] rounded-2xl border border-violet-400/40 bg-[#0B0719]/95 p-3.5 text-white shadow-2xl backdrop-blur-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-[11px] font-extrabold text-violet-200 truncate">
            {snippet.title || 'მობილურიდან გამოგზავნილი'}
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition"
          aria-label="დახურვა"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/50 border border-white/10 p-2.5 text-[12px] leading-relaxed font-mono text-emerald-100 select-text">
        {snippet.text}
      </pre>

      <div className="mt-2.5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 px-3 py-1.5 text-xs font-extrabold text-white transition"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-300" />
              <span>დაკოპირდა!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>კოპირება</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
