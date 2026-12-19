import React from 'react';
import { CreditCard, Check, DollarSign, Info } from 'lucide-react';

export function PayoutBankCard({
  bankDetails,
  setBankDetails,
  isSaved,
  setIsSaved,
  handleSaveBankDetails,
  handleRequestPayout,
  minPayoutThreshold,
  referralShare,
  instructorShare,
  payoutScheduleDays,
}) {
  return (
    <div className="lg:col-span-5 space-y-6">
      
      {/* Bank Account Form */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-poppins font-bold text-base text-unar-navy">საბანკო რეკვიზიტები</h4>
              <p className="text-xs text-unar-gray">თანხის ჩასარიცხი IBAN ანგარიში</p>
            </div>
          </div>
          {isSaved && (
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200 inline-flex items-center gap-1">
              <Check className="w-3 h-3" />
              შენახულია
            </span>
          )}
        </div>

        <form onSubmit={handleSaveBankDetails} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-unar-navy mb-1.5 uppercase tracking-wider">
              ბანკი *
            </label>
            <select
              value={bankDetails.bankName}
              onChange={(e) => { setBankDetails({ ...bankDetails, bankName: e.target.value }); setIsSaved(false); }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-bold text-unar-navy bg-white focus:outline-none focus:border-unar-teal cursor-pointer"
            >
              <option value="TBC Bank (თიბისი ბანკი)">TBC Bank (თიბისი ბანკი)</option>
              <option value="Bank of Georgia (საქართველოს ბანკი)">Bank of Georgia (საქართველოს ბანკი)</option>
              <option value="Liberty Bank (ლიბერთი ბანკი)">Liberty Bank (ლიბერთი ბანკი)</option>
              <option value="Basisbank (ბაზისბანკი)">Basisbank (ბაზისბანკი)</option>
              <option value="TeraBank (ტერაბანკი)">TeraBank (ტერაბანკი)</option>
              <option value="ProCredit Bank (პროკრედიტ ბანკი)">ProCredit Bank (პროკრედიტ ბანკი)</option>
              <option value="სხვა კომერციული ბანკი">სხვა კომერციული ბანკი</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-unar-navy mb-1.5 uppercase tracking-wider">
              მიმღების სრული სახელი და გვარი *
            </label>
            <input
              type="text"
              required
              value={bankDetails.recipientName}
              onChange={(e) => { setBankDetails({ ...bankDetails, recipientName: e.target.value }); setIsSaved(false); }}
              placeholder="მაგ: დავით გლონტი"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs text-unar-navy focus:outline-none focus:border-unar-teal"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-unar-navy mb-1.5 uppercase tracking-wider">
              პირადი ნომერი / საიდენტ. კოდი
            </label>
            <input
              type="text"
              value={bankDetails.personalId}
              onChange={(e) => { setBankDetails({ ...bankDetails, personalId: e.target.value }); setIsSaved(false); }}
              placeholder="მაგ: 01024089765"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs text-unar-navy focus:outline-none focus:border-unar-teal font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-unar-navy mb-1.5 uppercase tracking-wider">
              IBAN საბანკო ანგარიშის ნომერი (GEL) *
            </label>
            <input
              type="text"
              required
              value={bankDetails.iban}
              onChange={(e) => { setBankDetails({ ...bankDetails, iban: e.target.value.toUpperCase() }); setIsSaved(false); }}
              placeholder="მაგ: GE00TB0000000000000000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs text-unar-navy focus:outline-none focus:border-unar-teal font-mono uppercase font-bold"
            />
            <p className="text-[10px] text-unar-gray mt-1">
              გთხოვთ მიუთითოთ 22-ნიშნა ქართული IBAN ანგარიში ლარში (GEL).
            </p>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-xl bg-unar-navy hover:bg-slate-800 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>რეკვიზიტების შენახვა</span>
            </button>
          </div>
        </form>
      </div>

      {/* Quick Payout Action Card */}
      <div className="bg-gradient-to-br from-slate-900 to-[#2F327D] rounded-[28px] p-6 sm:p-7 text-white shadow-lg space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-teal-300 uppercase tracking-wider">ანგარიშსწორება</span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white text-[10px] font-bold">
            მინიმუმ ₾{minPayoutThreshold}
          </span>
        </div>

        <div>
          <p className="text-xs text-white/70">გასატანად ხელმისაწვდომი თანხა ({referralShare}%):</p>
          <h3 className="font-poppins font-black text-3xl text-white mt-1">
            ₾{instructorShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h3>
        </div>

        <p className="text-[11px] text-white/70 leading-relaxed">
          თანხა ავტომატურად ირიცხება თვის {payoutScheduleDays} რიცხვში. საჭიროების შემთხვევაში, შეგიძლიათ გაგზავნოთ ადრეული განაღდების მოთხოვნა.
        </p>

        <button
          type="button"
          onClick={handleRequestPayout}
          className="w-full py-3 px-4 rounded-xl bg-unar-teal hover:bg-[#3da5a7] text-white font-bold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
        >
          <DollarSign className="w-4 h-4" />
          <span>განაღდების მოთხოვნა</span>
        </button>
      </div>

      {/* Support / Help Card */}
      <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-teal-150 flex items-start gap-3">
        <Info className="w-4 h-4 text-unar-teal shrink-0 mt-0.5" />
        <div className="text-xs text-unar-navy leading-relaxed">
          <span className="font-bold">ფინანსური მხარდაჭერა:</span> კითხვების ან ინვოისის მოთხოვნის შემთხვევაში დაუკავშირდით ფინანსურ განყოფილებას ელ-ფოსტაზე: <a href="mailto:finance@unarai.ge" className="text-unar-teal font-bold underline">finance@unarai.ge</a>
        </div>
      </div>

    </div>
  );
}

export default PayoutBankCard;
