import React from 'react';
import { Users, History, Receipt, Search, RefreshCw } from 'lucide-react';
import CompanyMembersTable from './CompanyMembersTable';
import CompanyBillingPanel from './CompanyBillingPanel';
import CompanyAuditLogsTable from './CompanyAuditLogsTable';

export default function CompanyDashboardTabs({
  activeTab,
  onTabChange,
  membersCount,
  auditLogsCount,
  invoicesCount,
  pendingInvoicesCount,
  searchTerm,
  onSearchTermChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  auditSearch,
  onAuditSearchChange,
  generatingInvoice,
  billableSeatsCount,
  onGenerateInvoice,
  filteredMembers,
  rowActionId,
  onResendInvite,
  onRequestRevoke,
  isMeteredBilling,
  revokedMembersCount,
  pendingInvites,
  seatLimit,
  billingCycle,
  estimatedNextInvoiceAmount,
  billingCurrency,
  invoices,
  payingInvoiceId,
  onPayInvoice,
  auditError,
  filteredAuditLogs,
}) {
  return (
    <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTabChange('members')}
            className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'members'
                ? 'bg-unar-navy text-white shadow-sm'
                : 'bg-slate-100 text-unar-gray hover:text-unar-navy'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>თანამშრომლები</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${
              activeTab === 'members' ? 'bg-white/20 text-white' : 'bg-white text-unar-navy'
            }`}>
              {membersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('audit-logs')}
            className={`px-4 py-2.5 rounded-full text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'audit-logs'
                ? 'bg-unar-navy text-white shadow-sm'
                : 'bg-slate-100 text-unar-gray hover:text-unar-navy'
            }`}
          >
            <History className="w-4 h-4" />
            <span>აუდიტის ჟურნალი</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${
              activeTab === 'audit-logs' ? 'bg-white/20 text-white' : 'bg-white text-unar-navy'
            }`}>
              {auditLogsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('billing')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'billing'
                ? 'bg-unar-navy text-white shadow-sm'
                : 'bg-slate-100 text-unar-gray hover:text-unar-navy'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>ინვოისები და ბილინგი</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${
              activeTab === 'billing'
                ? 'bg-white/20 text-white'
                : pendingInvoicesCount > 0
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-white text-unar-navy'
            }`}>
              {pendingInvoicesCount > 0 ? `${pendingInvoicesCount} გადასახდელი` : invoicesCount}
            </span>
          </button>
        </div>

        {activeTab === 'members' ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-unar-gray absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ძებნა სახელით ან ელ-ფოსტით..."
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                className="pl-9 pr-4 py-2 rounded-full border border-[#E2E8F0] text-xs text-unar-navy focus:outline-none focus:border-unar-teal w-56 sm:w-64"
              />
            </div>

            <select
              aria-label="სტატუსის ფილტრი"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="px-4 py-2 rounded-full border border-[#E2E8F0] text-xs font-bold text-unar-navy bg-white focus:outline-none focus:border-unar-teal cursor-pointer"
            >
              <option value="ALL">ყველა სტატუსი ({statusCounts.ALL})</option>
              <option value="Active">Active ({statusCounts.Active})</option>
              <option value="PendingInvite">PendingInvite ({statusCounts.PendingInvite})</option>
              <option value="Revoked">Revoked ({statusCounts.Revoked})</option>
            </select>
          </div>
        ) : activeTab === 'billing' ? (
          <button
            type="button"
            disabled={generatingInvoice}
            onClick={onGenerateInvoice}
            className="px-4 py-2.5 rounded-full bg-unar-teal hover:bg-unar-teal-dark text-white text-xs font-bold transition-colors flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {generatingInvoice ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Receipt className="w-3.5 h-3.5" />}
            <span>მიმდინარე ციკლის ინვოისის გენერირება ({billableSeatsCount} ადგილი)</span>
          </button>
        ) : (
          <div className="relative">
            <Search className="w-4 h-4 text-unar-gray absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="ძებნა აუდიტის ჟურნალში..."
              value={auditSearch}
              onChange={(e) => onAuditSearchChange(e.target.value)}
              className="pl-9 pr-4 py-2 rounded-full border border-[#E2E8F0] text-xs text-unar-navy focus:outline-none focus:border-unar-teal w-56 sm:w-64"
            />
          </div>
        )}
      </div>

      {activeTab === 'members' ? (
        <CompanyMembersTable
          filteredMembers={filteredMembers}
          rowActionId={rowActionId}
          onResendInvite={onResendInvite}
          onRequestRevoke={onRequestRevoke}
        />
      ) : activeTab === 'billing' ? (
        <CompanyBillingPanel
          isMeteredBilling={isMeteredBilling}
          billableSeatsCount={billableSeatsCount}
          revokedMembersCount={revokedMembersCount}
          pendingInvites={pendingInvites}
          seatLimit={seatLimit}
          billingCycle={billingCycle}
          estimatedNextInvoiceAmount={estimatedNextInvoiceAmount}
          billingCurrency={billingCurrency}
          invoices={invoices}
          payingInvoiceId={payingInvoiceId}
          onPayInvoice={onPayInvoice}
        />
      ) : (
        <CompanyAuditLogsTable
          auditError={auditError}
          filteredAuditLogs={filteredAuditLogs}
        />
      )}
    </div>
  );
}
