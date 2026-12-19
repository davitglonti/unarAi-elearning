import React from 'react';
import { UserPlus, Globe, AlertTriangle, Mail, RefreshCw, Send } from 'lucide-react';
import { normalizeDomainDisplay } from './companyDashboardUtils';

export default function CompanyInviteMemberCard({
  allowedDomain,
  isOrgActive,
  isExpired,
  seatsFull,
  usedSeats,
  seatLimit,
  canAddMembers,
  inviteEmail,
  onInviteEmailChange,
  submittingInvite,
  onSubmit,
}) {
  return (
    <div className="lg:col-span-6 bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm flex flex-col justify-between space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-unar-gray">
            გუნდის გაფართოება
          </span>
          <h2 className="font-poppins font-bold text-xl text-unar-navy">
            თანამშრომლის დამატება ელ-ფოსტით
          </h2>
          <p className="text-xs text-unar-gray leading-relaxed">
            თანამშრომელს გაეგზავნება მოწვევის ბმული. რეგისტრაციის ან შესვლის შემდეგ ის ავტომატურად მიიღებს ორგანიზაციულ წვდომას.
          </p>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
          <UserPlus className="w-6 h-6" />
        </div>
      </div>

      {/* Domain Hint */}
      {allowedDomain && (
        <div className="px-3.5 py-2.5 rounded-xl bg-[#F4F4F6] border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
          <Globe className="w-4 h-4 text-unar-teal shrink-0" />
          <span>
            დასაშვებია მხოლოდ კორპორატიული დომენი:{' '}
            <strong className="text-unar-navy">{normalizeDomainDisplay(allowedDomain)}</strong>
          </span>
        </div>
      )}

      {/* Blocked Warnings */}
      {(!isOrgActive || isExpired || seatsFull) && (
        <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {!isOrgActive
              ? 'ორგანიზაციის ლიცენზია შეჩერებულია. ახალი თანამშრომლის მოწვევა დროებით გამორთულია.'
              : isExpired
              ? 'ორგანიზაციის სააბონენტო ვადა ამოიწურა. მოწვევის გასაგზავნად განაახლეთ ლიცენზია.'
              : `ყველა ადგილი დაკავებულია (${usedSeats}/${seatLimit}). ახალი თანამშრომლის დასამატებლად გააუქმეთ გამოუყენებელი წვდომა ან გაზარდეთ ლიმიტი.`}
          </span>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              disabled={!canAddMembers || submittingInvite}
              value={inviteEmail}
              onChange={(e) => onInviteEmailChange(e.target.value)}
              placeholder={
                allowedDomain
                  ? `employee${normalizeDomainDisplay(allowedDomain)}`
                  : 'employee@company.ge'
              }
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E2E8F0] bg-[#F4F4F6]/70 focus:bg-white text-xs sm:text-sm text-unar-navy focus:outline-none focus:border-unar-teal focus:ring-2 focus:ring-unar-teal/20 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
            />
          </div>

          <button
            type="submit"
            disabled={!canAddMembers || submittingInvite || !inviteEmail.trim()}
            className="h-11 px-6 rounded-xl bg-unar-teal hover:bg-unar-teal-dark text-white font-bold text-xs sm:text-sm transition-all shadow-sm hover:shadow flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submittingInvite ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>იგზავნება...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>მოწვევის გაგზავნა</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
