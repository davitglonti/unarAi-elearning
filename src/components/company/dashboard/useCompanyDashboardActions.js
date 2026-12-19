import { useState } from 'react';
import { api } from '../../../services/api';

function buildInviteUrl(res) {
  const tokenFromRes = res?.inviteToken || res?.token;
  return res?.inviteUrl || (
    tokenFromRes ? `${window.location.origin}/invite?token=${encodeURIComponent(tokenFromRes)}` : ''
  );
}

export function useCompanyDashboardActions({
  activeOrgId,
  dashboard,
  canAddMembers,
  loadCompanyData,
}) {
  const [generatingInvoice, setGeneratingInvoice] = useState(false);
  const [payingInvoiceId, setPayingInvoiceId] = useState(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [submittingInvite, setSubmittingInvite] = useState(false);
  const [actionBanner, setActionBanner] = useState(null); // { type: 'success'|'error', text, inviteUrl? }
  const [copiedLink, setCopiedLink] = useState(false);
  const [rowActionId, setRowActionId] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);

  const handleGenerateInvoice = async () => {
    if (!dashboard || generatingInvoice) return;
    setGeneratingInvoice(true);
    setActionBanner(null);

    try {
      const created = await api.company.generateInvoice({ organizationId: activeOrgId });
      setActionBanner({
        type: 'success',
        text: `ინვოისი ${created.invoiceNumber} დაგენერირდა (${created.billableSeatsCount} ადგილი • ${Number(created.totalAmount || 0).toLocaleString('ka-GE')} ${created.currency || 'GEL'}).`,
      });
      await loadCompanyData(activeOrgId, true);
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: err?.message || 'ინვოისის გენერირება ვერ მოხერხდა.',
      });
    } finally {
      setGeneratingInvoice(false);
    }
  };

  const handlePayInvoice = async (invoice) => {
    if (!invoice || payingInvoiceId) return;
    setPayingInvoiceId(invoice.id);
    setActionBanner(null);

    try {
      const paid = await api.company.payInvoice(invoice.id, {
        organizationId: activeOrgId,
        paymentReference: `CORP-${invoice.invoiceNumber}`,
      });
      setActionBanner({
        type: 'success',
        text: `ინვოისი ${paid.invoiceNumber} გადახდილია! ორგანიზაციის წვდომის ვადა განახლდა (${paid.billableSeatsCount} ადგილი).`,
      });
      await loadCompanyData(activeOrgId, true);
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: err?.message || 'ინვოისის გადახდა ვერ მოხერხდა.',
      });
    } finally {
      setPayingInvoiceId(null);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    const cleanedEmail = inviteEmail.trim();
    if (!cleanedEmail || !canAddMembers) return;

    setSubmittingInvite(true);
    setActionBanner(null);
    setCopiedLink(false);

    try {
      const res = await api.company.addMember(cleanedEmail, activeOrgId);
      const generatedInviteUrl = buildInviteUrl(res);

      setInviteEmail('');
      setActionBanner({
        type: 'success',
        text: res?.message || `მოწვევა წარმატებით გაიგზავნა მისამართზე ${cleanedEmail}.`,
        inviteUrl: generatedInviteUrl,
      });
      await loadCompanyData(activeOrgId, true);
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: err?.message || 'თანამშრომლის დამატება ვერ მოხერხდა.',
      });
    } finally {
      setSubmittingInvite(false);
    }
  };

  const handleResendInvite = async (member) => {
    setRowActionId(member.id);
    setActionBanner(null);
    setCopiedLink(false);

    try {
      const res = await api.company.resendInvite(member.id, activeOrgId);
      const generatedInviteUrl = buildInviteUrl(res);

      setActionBanner({
        type: 'success',
        text: res?.message || `მოწვევა ხელახლა გაიგზავნა: ${member.email}`,
        inviteUrl: generatedInviteUrl,
      });
      await loadCompanyData(activeOrgId, true);
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: err?.message || 'მოწვევის ხელახლა გაგზავნა ვერ მოხერხდა.',
      });
    } finally {
      setRowActionId(null);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    const member = revokeTarget;
    setRowActionId(member.id);
    setActionBanner(null);

    try {
      await api.company.revokeMember(member.id, activeOrgId);
      setRevokeTarget(null);
      setActionBanner({
        type: 'success',
        text: `${member.email}-ის წვდომა გაუქმდა და ადგილი გათავისუფლდა.`,
      });
      await loadCompanyData(activeOrgId, true);
    } catch (err) {
      setActionBanner({
        type: 'error',
        text: err?.message || 'წევრის წვდომის გაუქმება ვერ მოხერხდა.',
      });
    } finally {
      setRowActionId(null);
    }
  };

  const handleCopyInviteUrl = async (url) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard API may be blocked in insecure contexts
    }
  };

  return {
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
  };
}
