import React from 'react';
import { Receipt, CreditCard } from 'lucide-react';
import { formatDate } from './companyDashboardUtils';

export default function CompanyBillingPanel({
  isMeteredBilling,
  billableSeatsCount,
  revokedMembersCount,
  pendingInvites,
  seatLimit,
  billingCycle,
  estimatedNextInvoiceAmount,
  billingCurrency,
  invoices,
  payingInvoiceId,
  onPayInvoice,
}) {
  return (
    <div className="space-y-4">
      <div className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isMeteredBilling
          ? 'bg-[#F4F4F6]/70 border-[#C7C4D8]/60 text-unar-navy'
          : 'bg-[#F4F4F6] border-slate-200 text-unar-navy'
      }`}>
        <div className="space-y-1">
          <p className="font-bold">
            {isMeteredBilling
              ? 'აქტიური ადგილებით ბილინგი (Active-Seat Metered)'
              : 'ფიქსირებული ლიმიტით ბილინგი (Prepaid Seats)'}
          </p>
          <p className="text-unar-gray leading-relaxed">
            {isMeteredBilling
              ? `თუ თანამშრომელს წვდომას გაუუქმებთ, ის მყისიერად კარგავს კურსებზე წვდომას და მომდევნო ინვოისში აღარ ჩაითვლება. ამჟამად გადასახდელია ${billableSeatsCount} აქტიური ადგილი (გაუქმებული: ${revokedMembersCount}, მოლოდინში: ${pendingInvites}).`
              : `ორგანიზაცია იხდის სრული Seat Limit პაკეტის (${seatLimit} ადგილი) ღირებულებას ყოველ ${billingCycle === 'annual' ? 'წლიურ' : 'თვიურ'} ციკლში.`}
          </p>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-unar-gray block">
            მომდევნო ინვოისის შეფასება
          </span>
          <span className="font-poppins font-black text-lg text-unar-teal">
            {Number(estimatedNextInvoiceAmount).toLocaleString('ka-GE')} {billingCurrency}
          </span>
        </div>
      </div>

      {invoices.length === 0 ? (
        <div className="py-12 text-center space-y-2 border border-dashed border-[#E2E8F0] rounded-2xl">
          <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-unar-navy">ინვოისები ჯერ არ შექმნილა</p>
          <p className="text-xs text-unar-gray">
            დააჭირეთ „მიმდინარე ციკლის ინვოისის გენერირებას“, რათა დააფიქსიროთ {billableSeatsCount} ადგილის ინვოისი.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-unar-gray font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">ინვოისი</th>
                <th className="py-3 px-4">პერიოდი</th>
                <th className="py-3 px-4">ადგილების ფიქსაცია</th>
                <th className="py-3 px-4">ტარიფი / ჯამი</th>
                <th className="py-3 px-4">სტატუსი</th>
                <th className="py-3 px-4 text-right">მოქმედება</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {invoices.map((inv) => {
                const isPaid = inv.status === 'Paid';
                const isVoided = inv.status === 'Voided';
                const badgeClass = isPaid
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : isVoided
                    ? 'bg-slate-100 text-slate-500 border-slate-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200';
                const statusLabel = isPaid ? 'გადახდილია' : isVoided ? 'ჩანაცვლებულია' : 'გადასახდელი';

                return (
                  <tr key={inv.id} className="hover:bg-[#F4F4F6]/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-poppins font-bold text-unar-navy">{inv.invoiceNumber}</div>
                      <div className="text-[10px] text-unar-gray">
                        {inv.billingModel === 'ActiveSeatMetered' ? 'Active-Seat Metered' : 'Prepaid Seats'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-unar-gray whitespace-nowrap">
                      {formatDate(inv.billingPeriodStart)} — {formatDate(inv.billingPeriodEnd)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-unar-navy">{inv.billableSeatsCount} გადასახდელი</span>
                      <div className="text-[10px] text-unar-gray">
                        აქტიური: {inv.activeSeatsSnapshot} • მოწვეული: {inv.pendingSeatsSnapshot} • გაუქმებული: {inv.revokedSeatsSnapshot}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-poppins font-black text-unar-navy">
                        {Number(inv.totalAmount || 0).toLocaleString('ka-GE')} {inv.currency || 'GEL'}
                      </div>
                      <div className="text-[10px] text-unar-gray">
                        {Number(inv.unitPricePerSeat || 0).toLocaleString('ka-GE')} × {inv.billableSeatsCount}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeClass}`}>
                        {statusLabel}
                      </span>
                      {inv.paidAt && (
                        <div className="text-[10px] text-emerald-700 mt-1">
                          {formatDate(inv.paidAt)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {inv.status === 'Pending' ? (
                        <button
                          type="button"
                          disabled={payingInvoiceId === inv.id}
                          onClick={() => onPayInvoice(inv)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{payingInvoiceId === inv.id ? 'იხდის...' : 'გადახდა'}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-unar-gray font-medium">
                          {inv.paymentReference || '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
