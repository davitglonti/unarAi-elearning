import React, { useEffect, useState } from 'react';
import { Smartphone, X, ExternalLink } from 'lucide-react';

const DOWNLOAD_URL = 'https://unarai.com/download';

export function SecondScreenPromoPopover({ isOpen, onClose, embedded = false }) {
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!isOpen || qrDataUrl) return;
    let active = true;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(DOWNLOAD_URL, {
          width: 168,
          margin: 1,
          color: { dark: '#0B0719', light: '#FFFFFF' },
        })
      )
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, qrDataUrl]);

  if (!isOpen) return null;

  if (embedded) {
    return (
      <div className="px-1 pt-1 text-white space-y-2.5">
        <p className="text-[11px] text-slate-300 leading-relaxed">
          დაასკანერე QR კოდი, ჩამოტვირთე აპი და მართე პლეერი, სიჩქარე და ხმა პირდაპირ ტელეფონიდან.
        </p>

        <div className="bg-white rounded-xl p-2 flex items-center justify-center">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="UnarAi App QR Code" className="w-32 h-32 rounded-md" />
          ) : (
            <div className="w-32 h-32 flex items-center justify-center text-[11px] text-slate-500 font-medium">
              QR იტვირთება...
            </div>
          )}
        </div>

        <a
          href={DOWNLOAD_URL}
          target="_blank"
          rel="noreferrer"
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-colors"
        >
          <span>ჩამოტვირთვის გვერდი</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-12 right-0 z-40 w-64 rounded-2xl border border-white/15 bg-slate-900/95 backdrop-blur-xl p-4 shadow-2xl text-white"
    >
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 flex items-center justify-center">
            <Smartphone className="w-3.5 h-3.5 text-[#C084FC]" />
          </div>
          <div className="leading-tight">
            <div className="text-xs font-bold">ტელეფონიდან მართვა</div>
            <div className="text-[10px] text-slate-400">Couch Remote • UnarAi App</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
          aria-label="დახურვა"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[11px] text-slate-300 leading-relaxed mb-3">
        დაასკანერე QR კოდი, ჩამოტვირთე აპი და მართე პლეერი, სიჩქარე და ხმა პირდაპირ ტელეფონიდან.
      </p>

      <div className="bg-white rounded-xl p-2 flex items-center justify-center mb-3">
        {qrDataUrl ? (
          <img src={qrDataUrl} alt="UnarAi App QR Code" className="w-36 h-36 rounded-md" />
        ) : (
          <div className="w-36 h-36 flex items-center justify-center text-[11px] text-slate-500 font-medium">
            QR იტვირთება...
          </div>
        )}
      </div>

      <a
        href={DOWNLOAD_URL}
        target="_blank"
        rel="noreferrer"
        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-colors"
      >
        <span>ჩამოტვირთვის გვერდი</span>
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    </div>
  );
}

export default SecondScreenPromoPopover;
