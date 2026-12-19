import React from 'react';
import { Users, TrendingDown, Receipt } from 'lucide-react';

export default function CompanySeatUtilizationCard({
  usedSeats,
  seatLimit,
  usagePercentage,
  activeSeats,
  pendingInvites,
  availableSeats,
  isMeteredBilling,
  revokedMembersCount,
  billableSeatsCount,
  pricePerSeatMonthly,
  billingCurrency,
  billingCycle,
  estimatedNextInvoiceAmount,
  onOpenBilling,
}) {
  return (
    <div className="lg:col-span-6 bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm flex flex-col justify-between space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-unar-gray">
            ადგილების გამოყენება (Seats)
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-poppins font-black text-3xl sm:text-4xl text-unar-navy">
              {usedSeats} / {seatLimit}
            </span>
            <span className="text-xs font-bold text-unar-gray">
              ({usagePercentage}% დაკავებული)
            </span>
          </div>
        </div>

        <div className="w-12 h-12 rounded-2xl bg-[#F4F4F6] text-unar-teal flex items-center justify-center shrink-0">
          <Users className="w-6 h-6" />
        </div>
      </div>

      {/* Visual Progress Bar */}
      <div className="space-y-2">
        <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden p-0.5 border border-slate-200/70">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              usagePercentage >= 100
                ? 'bg-rose-500'
                : usagePercentage >= 80
                ? 'bg-amber-500'
                : 'bg-gradient-to-r from-unar-teal to-unar-cyan'
            }`}
            style={{ width: `${usagePercentage}%` }}
          />
        </div>
        <p className="text-[11px] text-unar-gray">
          გამოყენებული ადგილები აერთიანებს აქტიურ თანამშრომლებსა და მოლოდინში მყოფ მოწვევებს.
        </p>
      </div>

      {/* Seat Pills */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Active Seats
          </p>
          <p className="text-xl font-black text-emerald-900 mt-0.5">{activeSeats}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
            Pending Invites
          </p>
          <p className="text-xl font-black text-amber-900 mt-0.5">{pendingInvites}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-[#F4F4F6]/70 border border-[#E2E8F0]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-unar-teal">
            Available Seats
          </p>
          <p className="text-xl font-black text-unar-navy mt-0.5">{availableSeats}</p>
        </div>
      </div>

      {/* Active-Seat Metered Billing Telemetry Strip */}
      <div className="p-3.5 rounded-2xl bg-[#F4F4F6] border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-unar-navy">
              {isMeteredBilling ? 'ბილინგი: მხოლოდ აქტიური ადგილებით' : 'ბილინგი: ფიქსირებული ლიმიტით (Prepaid)'}
            </span>
            {revokedMembersCount > 0 && isMeteredBilling && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                <TrendingDown className="w-3 h-3" />
                {revokedMembersCount} გაუქმებული გამოკლებულია
              </span>
            )}
          </div>
          <p className="text-[11px] text-unar-gray">
            გადასახდელი ადგილები: <strong className="text-unar-navy">{billableSeatsCount}</strong> • ტარიფი:{' '}
            <strong className="text-unar-navy">{Number(pricePerSeatMonthly).toLocaleString('ka-GE')} {billingCurrency}</strong> / თვე ({billingCycle === 'annual' ? 'წლიური' : 'თვიური'})
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBilling}
          className="px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:border-unar-teal text-xs font-bold text-unar-navy transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Receipt className="w-3.5 h-3.5 text-unar-teal" />
          <span>შემდეგი ინვოისი: ~{Number(estimatedNextInvoiceAmount).toLocaleString('ka-GE')} {billingCurrency}</span>
        </button>
      </div>
    </div>
  );
}
