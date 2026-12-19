export const MEMBER_STATUS_CONFIG = {
  Active: {
    label: 'აქტიური',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  PendingInvite: {
    label: 'მოწვევა გაგზავნილია',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500 animate-pulse',
  },
  Revoked: {
    label: 'გაუქმებული',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
};

export const AUDIT_ACTION_CONFIG = {
  CreatedOrg: {
    label: 'ორგანიზაციის შექმნა',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  UpdatedSeatLimit: {
    label: 'ადგილების განახლება',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  InvitedMember: {
    label: 'წევრის მოწვევა',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  ActivatedMember: {
    label: 'წევრის გააქტიურება',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  RevokedMember: {
    label: 'წვდომის გაუქმება',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  GeneratedInvoice: {
    label: 'ინვოისის გენერირება',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  PaidInvoice: {
    label: 'ინვოისის გადახდა',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export function formatDate(dateValue, includeTime = false) {
  if (!dateValue) return '—';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('ka-GE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function normalizeDomainDisplay(domain) {
  if (!domain) return '';
  const trimmed = domain.trim();
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
}

export function getOrgStatusBadge(isOrgActive, isExpired) {
  if (!isOrgActive) {
    return {
      label: 'Inactive / შეჩერებული',
      className: 'bg-rose-50 text-rose-700 border-rose-200',
      dotClass: 'bg-rose-500',
    };
  }
  if (isExpired) {
    return {
      label: 'Expired / ვადაგასული',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }
  return {
    label: 'Active / აქტიური',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  };
}
