import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { api } from '../services/api';
import UnarPortalShell from '../components/common/UnarPortalShell';
import { getOrgStatusBadge } from '../components/company/dashboard/companyDashboardUtils';
import { useCompanyDashboardActions } from '../components/company/dashboard/useCompanyDashboardActions';
import {
  CompanyDashboardLoadingState,
  CompanyDashboardErrorState,
} from '../components/company/dashboard/CompanyDashboardStates';
import CompanyDashboardHeader from '../components/company/dashboard/CompanyDashboardHeader';
import CompanyActionBanner from '../components/company/dashboard/CompanyActionBanner';
import CompanySeatUtilizationCard from '../components/company/dashboard/CompanySeatUtilizationCard';
import CompanyInviteMemberCard from '../components/company/dashboard/CompanyInviteMemberCard';
import CompanyDashboardTabs from '../components/company/dashboard/CompanyDashboardTabs';
import CompanyRevokeMemberModal from '../components/company/dashboard/CompanyRevokeMemberModal';

export default function CompanyDashboardPage({ currentUser, setActivePage, onLogout }) {
  const initialOrgId = currentUser?.managedOrganizations?.[0]?.organizationId || '';
  const [selectedOrgId, setSelectedOrgId] = useState(initialOrgId);
  const [dashboard, setDashboard] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [auditError, setAuditError] = useState('');

  // Tab & filtering
  const [activeTab, setActiveTab] = useState('members'); // 'members' | 'billing' | 'audit-logs'
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');

  const hasLoadedRef = useRef(false);
  const skipNextOrgFetchRef = useRef(null);

  const loadCompanyData = useCallback(async (orgIdToLoad, isManualRefresh = false) => {
    if (!api.company) {
      setError('კომპანიის API მოდული ჯერ ხელმისაწვდომი არ არის.');
      setLoading(false);
      return;
    }

    try {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      setAuditError('');

      const targetId = orgIdToLoad || undefined;
      const [dashboardData, logsData] = await Promise.all([
        api.company.getDashboard(targetId),
        api.company.getAuditLogs(targetId).catch((err) => {
          setAuditError(err?.message || 'აუდიტის ჟურნალის ჩატვირთვა ვერ მოხერხდა.');
          return [];
        }),
      ]);

      hasLoadedRef.current = true;
      setDashboard(dashboardData);
      setAuditLogs(Array.isArray(logsData) ? logsData : []);

      if (!orgIdToLoad && dashboardData?.organizationId) {
        skipNextOrgFetchRef.current = dashboardData.organizationId;
        setSelectedOrgId(dashboardData.organizationId);
      }
    } catch (err) {
      setError(err?.message || 'კომპანიის პანელის ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (skipNextOrgFetchRef.current && skipNextOrgFetchRef.current === selectedOrgId) {
      skipNextOrgFetchRef.current = null;
      return;
    }
    loadCompanyData(selectedOrgId, hasLoadedRef.current);
  }, [selectedOrgId, loadCompanyData]);

  const managedOrganizations = useMemo(() => {
    if (dashboard?.managedOrganizations?.length) {
      return dashboard.managedOrganizations;
    }
    return currentUser?.managedOrganizations || [];
  }, [dashboard?.managedOrganizations, currentUser?.managedOrganizations]);

  const activeOrgId = selectedOrgId || dashboard?.organizationId || undefined;
  const members = useMemo(() => dashboard?.members || [], [dashboard?.members]);
  const invoices = useMemo(() => dashboard?.invoices || [], [dashboard?.invoices]);
  const pendingInvoicesCount = useMemo(
    () => invoices.filter((inv) => inv.status === 'Pending').length,
    [invoices]
  );

  const billingModel = dashboard?.billingModel || 'PrepaidSeats';
  const isMeteredBilling = billingModel === 'ActiveSeatMetered';
  const pricePerSeatMonthly = dashboard?.pricePerSeatMonthly ?? 0;
  const billingCycle = dashboard?.billingCycle === 'annual' ? 'annual' : 'monthly';
  const revokedMembersCount = dashboard?.revokedMembersCount ?? 0;
  const billableSeatsCount = dashboard?.billableSeatsCount ?? (isMeteredBilling ? (dashboard?.activeSeats ?? 0) : (dashboard?.seatLimit ?? 0));
  const estimatedNextInvoiceAmount = dashboard?.estimatedNextInvoiceAmount ?? 0;
  const billingCurrency = dashboard?.currency || 'GEL';

  const isExpired = useMemo(() => {
    if (!dashboard?.subscriptionEndAt) return false;
    const end = new Date(dashboard.subscriptionEndAt);
    return !Number.isNaN(end.getTime()) && end <= new Date();
  }, [dashboard?.subscriptionEndAt]);

  const isOrgActive = Boolean(dashboard?.isActive);
  const seatLimit = dashboard?.seatLimit ?? 0;
  const usedSeats = dashboard?.usedSeats ?? 0;
  const activeSeats = dashboard?.activeSeats ?? 0;
  const pendingInvites = dashboard?.pendingInvites ?? 0;
  const availableSeats = dashboard?.availableSeats ?? Math.max(0, seatLimit - usedSeats);
  const seatsFull = usedSeats >= seatLimit || availableSeats <= 0;
  const canAddMembers = Boolean(dashboard) && isOrgActive && !isExpired && !seatsFull;

  const usagePercentage = seatLimit > 0
    ? Math.min(100, Math.round((usedSeats / seatLimit) * 100))
    : 0;

  const orgStatusBadge = useMemo(
    () => getOrgStatusBadge(isOrgActive, isExpired),
    [isOrgActive, isExpired]
  );

  const statusCounts = useMemo(() => ({
    ALL: members.length,
    Active: members.filter((m) => m.status === 'Active').length,
    PendingInvite: members.filter((m) => m.status === 'PendingInvite').length,
    Revoked: members.filter((m) => m.status === 'Revoked').length,
  }), [members]);

  const filteredMembers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return members.filter((member) => {
      const matchesStatus = statusFilter === 'ALL' || member.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        (member.email || '').toLowerCase().includes(q) ||
        (member.fullName || '').toLowerCase().includes(q) ||
        (member.orgRole || '').toLowerCase().includes(q)
      );
    });
  }, [members, searchTerm, statusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter((log) =>
      (log.action || '').toLowerCase().includes(q) ||
      (log.targetEmail || '').toLowerCase().includes(q) ||
      (log.actorEmail || '').toLowerCase().includes(q) ||
      (log.actorName || '').toLowerCase().includes(q) ||
      (log.details || '').toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const {
    generatingInvoice,
    payingInvoiceId,
    inviteEmail,
    setInviteEmail,
    submittingInvite,
    actionBanner,
    setActionBanner,
    copiedLink,
    rowActionId,
    revokeTarget,
    setRevokeTarget,
    handleGenerateInvoice,
    handlePayInvoice,
    handleAddMember,
    handleResendInvite,
    handleConfirmRevoke,
    handleCopyInviteUrl,
  } = useCompanyDashboardActions({
    activeOrgId,
    dashboard,
    canAddMembers,
    loadCompanyData,
  });

  if (loading && !dashboard) {
    return <CompanyDashboardLoadingState />;
  }

  if (error && !dashboard) {
    return (
      <CompanyDashboardErrorState
        error={error}
        onRetry={() => loadCompanyData(selectedOrgId)}
        setActivePage={setActivePage}
      />
    );
  }

  const seatPercent = usagePercentage;

  return (
    <UnarPortalShell
      variant="b2b"
      activeNavId={activeTab === 'billing' ? 'billing' : 'overview'}
      onSelectNav={(navId) => {
        if (navId === 'billing') setActiveTab('billing');
        else if (navId === 'employees' || navId === 'overview') setActiveTab('members');
        else if (navId === 'analytics') setActiveTab('audit-logs');
      }}
      currentUser={currentUser}
      setActivePage={setActivePage}
      onLogout={onLogout}
      searchPlaceholder="თანამშრომლის, გუნდის ან კურსის ძებნა..."
      searchValue={searchTerm}
      onSearchChange={setSearchTerm}
      sidebarFooter={
        <div className="flex flex-col gap-3 p-3.5 bg-white rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[#464555]">ლიცენზიები</span>
            <span className="text-[#006C49]">{seatPercent}%</span>
          </div>
          <div className="text-xs font-bold text-[#0B0719]">
            {usedSeats}/{seatLimit} გამოყენებული
          </div>
          <div className="w-full h-1.5 bg-[#E4E4E9] rounded-full overflow-hidden">
            <div className="bg-[#006C49] h-full rounded-full transition-all duration-500" style={{ width: `${seatPercent}%` }} />
          </div>
        </div>
      }
    >
      <div className="max-w-[1440px] mx-auto space-y-8">
        <CompanyDashboardHeader
          dashboard={dashboard}
          orgStatusBadge={orgStatusBadge}
          currentUser={currentUser}
          managedOrganizations={managedOrganizations}
          activeOrgId={activeOrgId}
          onSelectOrg={setSelectedOrgId}
          onRefresh={() => loadCompanyData(activeOrgId, true)}
          refreshing={refreshing}
        />

        <CompanyActionBanner
          actionBanner={actionBanner}
          copiedLink={copiedLink}
          onCopyInviteUrl={handleCopyInviteUrl}
          onDismiss={() => setActionBanner(null)}
        />

        {/* Top Grid: Seat Utilization Card + Add Employee Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <CompanySeatUtilizationCard
            usedSeats={usedSeats}
            seatLimit={seatLimit}
            usagePercentage={usagePercentage}
            activeSeats={activeSeats}
            pendingInvites={pendingInvites}
            availableSeats={availableSeats}
            isMeteredBilling={isMeteredBilling}
            revokedMembersCount={revokedMembersCount}
            billableSeatsCount={billableSeatsCount}
            pricePerSeatMonthly={pricePerSeatMonthly}
            billingCurrency={billingCurrency}
            billingCycle={billingCycle}
            estimatedNextInvoiceAmount={estimatedNextInvoiceAmount}
            onOpenBilling={() => setActiveTab('billing')}
          />

          <CompanyInviteMemberCard
            allowedDomain={dashboard?.allowedDomain}
            isOrgActive={isOrgActive}
            isExpired={isExpired}
            seatsFull={seatsFull}
            usedSeats={usedSeats}
            seatLimit={seatLimit}
            canAddMembers={canAddMembers}
            inviteEmail={inviteEmail}
            onInviteEmailChange={setInviteEmail}
            submittingInvite={submittingInvite}
            onSubmit={handleAddMember}
          />
        </div>

        <CompanyDashboardTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          membersCount={members.length}
          auditLogsCount={auditLogs.length}
          invoicesCount={invoices.length}
          pendingInvoicesCount={pendingInvoicesCount}
          searchTerm={searchTerm}
          onSearchTermChange={setSearchTerm}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          statusCounts={statusCounts}
          auditSearch={auditSearch}
          onAuditSearchChange={setAuditSearch}
          generatingInvoice={generatingInvoice}
          billableSeatsCount={billableSeatsCount}
          onGenerateInvoice={handleGenerateInvoice}
          filteredMembers={filteredMembers}
          rowActionId={rowActionId}
          onResendInvite={handleResendInvite}
          onRequestRevoke={setRevokeTarget}
          isMeteredBilling={isMeteredBilling}
          revokedMembersCount={revokedMembersCount}
          pendingInvites={pendingInvites}
          seatLimit={seatLimit}
          billingCycle={billingCycle}
          estimatedNextInvoiceAmount={estimatedNextInvoiceAmount}
          billingCurrency={billingCurrency}
          invoices={invoices}
          payingInvoiceId={payingInvoiceId}
          onPayInvoice={handlePayInvoice}
          auditError={auditError}
          filteredAuditLogs={filteredAuditLogs}
        />
      </div>

      <CompanyRevokeMemberModal
        revokeTarget={revokeTarget}
        rowActionId={rowActionId}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
      />
    </UnarPortalShell>
  );
}
