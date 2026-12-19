import React from 'react';
import { X, Lock, AlertTriangle, Gift, ShieldCheck } from 'lucide-react';
import CheckoutSuccessState from './CheckoutSuccessState';
import CheckoutCardForm from './CheckoutCardForm';

export default function SubscriptionCheckoutModal({
  selectedPlanModal,
  onClose,
  subscriptionSuccess,
  handleConfirmSubscription,
  errorMessage,
  annualBilling,
  checkoutAmountLabel,
  currentUser,
  checkoutReferralCode,
  setCheckoutReferralCode,
  referralValidation,
  paymentMethod,
  setPaymentMethod,
  selectedSavedCard,
  setSelectedSavedCard,
  cardData,
  setCardData,
  isSubscribing,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-[28px] p-6 sm:p-8 shadow-2xl border border-[#E2E8F0] overflow-hidden my-8">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-unar-navy transition-colors z-10"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>

        {subscriptionSuccess ? (
          <CheckoutSuccessState subscriptionSuccess={subscriptionSuccess} />
        ) : (
          <form onSubmit={handleConfirmSubscription} className="space-y-5">
            {/* Header */}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-unar-teal-light text-unar-teal text-[11px] font-bold uppercase tracking-wider">
                  <Lock className="w-3 h-3" />
                  უსაფრთხო გადახდა
                </span>
                <span className="text-xs text-unar-gray font-medium">256-Bit SSL Checkout</span>
              </div>
              <h3 className="font-poppins font-black text-2xl text-unar-navy">
                {selectedPlanModal.name} – გამოწერა
              </h3>
              <p className="text-xs text-unar-gray">
                შეიყვანეთ საბანკო ბარათის მონაცემები ულიმიტო წვდომის მყისიერი გააქტიურებისთვის.
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs font-semibold rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Plan Price Summary Card */}
            <div className="p-4 bg-gradient-to-br from-gray-50 to-emerald-50/40 rounded-2xl border border-[#E2E8F0] flex items-center justify-between">
              <div>
                <div className="text-xs text-unar-gray font-medium">არჩეული ტარიფი</div>
                <div className="text-sm font-bold text-unar-navy flex items-center gap-1.5">
                  <span>{selectedPlanModal.name}</span>
                  <span className="text-[10px] font-semibold text-unar-teal bg-unar-teal-light px-2 py-0.5 rounded-full">
                    {annualBilling ? 'წლიური (დაზოგე 25%)' : 'თვიური'}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-unar-gray font-medium">გადასახდელი თანხა</div>
                <div className="text-2xl font-black text-unar-teal">
                  {checkoutAmountLabel}
                </div>
              </div>
            </div>

            {/* Referral Bonus Callout / Optional Code Input for Pro Packages */}
            {(selectedPlanModal.planId === 'Pro' || selectedPlanModal.planId === 'ProAI') && (
              currentUser?.hasPendingReferralBonus ? (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-950">
                  <Gift className="w-4 h-4 text-[#006C49] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">რეფერალური ბონუსი გააქტიურდება!</span>
                    <span className="text-[11px] text-emerald-800">
                      Pro პაკეტის შეძენისას თქვენც და თქვენი მომწვევიც მიიღებთ 1-თვიან უფასო AI გამოწერას.
                    </span>
                  </div>
                </div>
              ) : !currentUser?.referralRewardClaimed ? (
                <div className="p-3.5 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#0B0719]">
                    <div className="flex items-center gap-1.5">
                      <Gift className="w-4 h-4 text-[#7C3AED]" />
                      <span>გაქვთ რეფერალური კოდი? (არასავალდებულო)</span>
                    </div>
                    {checkoutReferralCode && referralValidation && (
                      <span className={`text-[11px] font-bold ${referralValidation.valid ? 'text-[#006C49]' : 'text-rose-600'}`}>
                        {referralValidation.valid ? '✓ კოდი ვალიდურია' : 'კოდი ვერ მოიძებნა'}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={checkoutReferralCode}
                    onChange={(e) => setCheckoutReferralCode(e.target.value.toUpperCase())}
                    placeholder="შეიყვანეთ მეგობრის კოდი (მაგ. 09901C5F)"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-mono uppercase text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
                  />
                  <p className="text-[11px] text-[#464555]">
                    Pro პაკეტის შეძენისას ორივეს დაგერიცხებათ <strong>1-თვიანი უფასო AI გამოწერა</strong>.
                  </p>
                </div>
              ) : null
            )}

            <CheckoutCardForm
              currentUser={currentUser}
              paymentMethod={paymentMethod}
              setPaymentMethod={setPaymentMethod}
              selectedSavedCard={selectedSavedCard}
              setSelectedSavedCard={setSelectedSavedCard}
              cardData={cardData}
              setCardData={setCardData}
            />

            {/* Trust Badges */}
            <div className="pt-1 flex items-center justify-between text-[11px] text-unar-gray border-t border-[#E2E8F0]">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>PCI-DSS Level 1 დაცული</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-unar-teal" />
                <span>30-დღიანი თანხის დაბრუნების გარანტია</span>
              </div>
            </div>

            {/* Buttons */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 rounded-full text-xs font-semibold text-unar-gray hover:bg-gray-100 transition-colors"
              >
                გაუქმება
              </button>
              <button
                type="submit"
                disabled={isSubscribing}
                className="flex-1 sm:flex-none px-8 py-3.5 rounded-full font-bold text-sm bg-unar-teal text-white hover:bg-unar-teal-dark shadow-lg shadow-unar-teal/25 flex items-center justify-center gap-2 transition-all disabled:opacity-70 cursor-pointer"
              >
                {isSubscribing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>გადახდა მუშავდება...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>
                      გადახდა ({checkoutAmountLabel}) და გააქტიურება
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
