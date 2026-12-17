import React, { useState } from 'react';
import { ArrowLeft, CheckCircle, AlertCircle, Sparkles, X } from 'lucide-react';
import SettingsCareerCvTab from '../components/settings/SettingsCareerCvTab';

export default function CareerCvPage({ currentUser, setActivePage }) {
  const [notice, setNotice] = useState(null);

  return (
    <div className="min-h-screen bg-[#F8F7FC] pt-24 sm:pt-28 pb-16 px-4 sm:px-6 lg:px-10">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActivePage?.('dashboard')}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#6D28D9] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ჩემი სწავლა</span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-100 text-[#6D28D9] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            AI აანალიზებს ატვირთულ PDF-ს ვაკანსიებისთვის
          </span>
        </div>

        <SettingsCareerCvTab
          currentUser={currentUser}
          setActivePage={setActivePage}
          setNotice={setNotice}
        />
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] p-4 rounded-2xl border shadow-2xl flex items-start gap-3 text-xs sm:text-sm font-semibold ${
            notice.type === 'success'
              ? 'bg-white border-emerald-200 text-emerald-900'
              : 'bg-white border-rose-200 text-rose-900'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              notice.type === 'success'
                ? 'bg-emerald-100 text-emerald-600'
                : 'bg-rose-100 text-rose-600'
            }`}
          >
            {notice.type === 'success' ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
          </div>
          <span className="flex-1 leading-snug pt-0.5">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="დახურვა"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
