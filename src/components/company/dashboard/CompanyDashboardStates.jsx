import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function CompanyDashboardLoadingState() {
  return (
    <div className="pt-28 pb-24 bg-[#FAFAFB] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 flex flex-col items-center justify-center min-h-[55vh] space-y-4">
        <div className="w-12 h-12 border-4 border-unar-teal border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold text-unar-gray">
          კომპანიის პანელი იტვირთება...
        </p>
      </div>
    </div>
  );
}

export function CompanyDashboardErrorState({ error, onRetry, setActivePage }) {
  return (
    <div className="pt-28 pb-24 bg-[#FAFAFB] min-h-screen">
      <div className="max-w-xl mx-auto px-6">
        <div className="bg-white rounded-[28px] p-8 border border-rose-200 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-poppins font-bold text-xl text-unar-navy">
              კომპანიის პანელის ჩატვირთვა ვერ მოხერხდა
            </h2>
            <p className="text-sm text-unar-gray">{error}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRetry}
              className="px-6 py-2.5 rounded-full bg-unar-teal text-white font-bold text-xs hover:bg-unar-teal-dark transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>ხელახლა ცდა</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage && setActivePage('dashboard')}
              className="px-6 py-2.5 rounded-full bg-slate-100 text-unar-navy font-bold text-xs hover:bg-slate-200 transition-colors cursor-pointer"
            >
              ჩემს სწავლაზე დაბრუნება
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
