import React from 'react';
import {
  Building2,
  BookOpen,
  Bot,
  Globe,
  Calendar,
  ShieldCheck,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import { formatDate, normalizeDomainDisplay } from './companyDashboardUtils';

export default function CompanyDashboardHeader({
  dashboard,
  orgStatusBadge,
  currentUser,
  managedOrganizations,
  activeOrgId,
  onSelectOrg,
  onRefresh,
  refreshing,
}) {
  return (
    <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold uppercase tracking-wide">
              <Building2 className="w-3.5 h-3.5" />
              <span>B2B კომპანიის პანელი</span>
            </span>

            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${orgStatusBadge.className}`}>
              <span className={`w-2 h-2 rounded-full ${orgStatusBadge.dotClass}`} />
              <span>{orgStatusBadge.label}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F4F6] text-unar-teal border border-[#C7C4D8]/60 text-xs font-bold">
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {dashboard?.accessType === 'SelectedCourses'
                  ? 'SelectedCourses • არჩეული კურსები'
                  : 'AllCourses • ყველა კურსი'}
              </span>
            </span>

            {dashboard?.includesAiAccess && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-[#6D28D9] border border-indigo-200 text-xs font-black">
                <Bot className="w-3.5 h-3.5" />
                <span>AI Pro მოდელი ჩართულია</span>
              </span>
            )}

            {dashboard?.allowedDomain && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold">
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                <span>დომენი: {normalizeDomainDisplay(dashboard.allowedDomain)}</span>
              </span>
            )}
          </div>

          <h1 className="font-poppins font-extrabold text-2xl sm:text-3xl text-unar-navy tracking-tight">
            {dashboard?.organizationName || 'ორგანიზაცია'}
          </h1>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-unar-gray font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-unar-teal" />
              <span>
                ლიცენზიის პერიოდი: {formatDate(dashboard?.subscriptionStartAt)} — <strong className="text-unar-navy">{formatDate(dashboard?.subscriptionEndAt)}</strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>HR წარმომადგენელი: {currentUser?.email}</span>
            </span>
          </div>
        </div>

        {/* Right Controls: Multi-Org Selector & Refresh */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {managedOrganizations.length > 1 && (
            <div className="relative">
              <select
                aria-label="ორგანიზაციის არჩევა"
                value={activeOrgId || ''}
                onChange={(e) => onSelectOrg(e.target.value)}
                className="appearance-none pl-4 pr-10 py-2.5 rounded-full border border-[#E2E8F0] bg-[#F4F4F6] hover:bg-white text-xs font-bold text-unar-navy focus:outline-none focus:border-unar-teal cursor-pointer transition-colors"
              >
                {managedOrganizations.map((org) => (
                  <option key={org.organizationId} value={org.organizationId}>
                    {org.organizationName} ({org.seatLimit} ადგილი)
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-unar-gray absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="px-4 py-2.5 rounded-full border border-[#E2E8F0] bg-white hover:bg-[#F4F4F6] text-xs font-bold text-unar-navy transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-unar-teal' : ''}`} />
            <span>განახლება</span>
          </button>
        </div>
      </div>
    </div>
  );
}
