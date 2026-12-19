import React from 'react';
import { CreditCard, Sparkles, User, Lock } from 'lucide-react';
import SavedCardSelector from '../common/SavedCardSelector';
import {
  formatCardNumber,
  formatCardExpiry,
  formatCardCvc,
} from './membershipHelpers';

export default function CheckoutCardForm({
  currentUser,
  paymentMethod,
  setPaymentMethod,
  selectedSavedCard,
  setSelectedSavedCard,
  cardData,
  setCardData,
}) {
  const handleCardNumberChange = (e) => {
    const formatted = formatCardNumber(e.target.value);
    setCardData((prev) => ({ ...prev, cardNumber: formatted }));
  };

  const handleExpiryChange = (e) => {
    const raw = formatCardExpiry(e.target.value);
    setCardData((prev) => ({ ...prev, cardExpiry: raw }));
  };

  const handleCvcChange = (e) => {
    const raw = formatCardCvc(e.target.value);
    setCardData((prev) => ({ ...prev, cardCvc: raw }));
  };

  return (
    <>
      {/* Payment Method Selector */}
      <div className="space-y-2">
        <label className="block text-xs font-bold text-unar-navy uppercase tracking-wider">
          გადახდის მეთოდი
        </label>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setPaymentMethod('card')}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
              paymentMethod === 'card'
                ? 'border-unar-teal bg-unar-teal-light/40 text-unar-teal font-bold shadow-sm ring-1 ring-unar-teal'
                : 'border-[#E2E8F0] hover:border-gray-300 text-unar-gray font-medium'
            }`}
          >
            <CreditCard className="w-5 h-5" />
            <span className="text-xs">საბანკო ბარათი</span>
          </button>

          <button
            type="button"
            onClick={() => setPaymentMethod('paypal')}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
              paymentMethod === 'paypal'
                ? 'border-unar-teal bg-unar-teal-light/40 text-unar-teal font-bold shadow-sm ring-1 ring-unar-teal'
                : 'border-[#E2E8F0] hover:border-gray-300 text-unar-gray font-medium'
            }`}
          >
            <span className="font-black text-blue-600 text-sm">PayPal</span>
            <span className="text-[11px]">მომენტალური გადახდა</span>
          </button>

          <button
            type="button"
            onClick={() => setPaymentMethod('googlepay')}
            className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
              paymentMethod === 'googlepay'
                ? 'border-unar-teal bg-unar-teal-light/40 text-unar-teal font-bold shadow-sm ring-1 ring-unar-teal'
                : 'border-[#E2E8F0] hover:border-gray-300 text-unar-gray font-medium'
            }`}
          >
            <span className="font-black text-unar-navy text-sm">G Pay</span>
            <span className="text-[11px]">სწრაფი გადახდა</span>
          </button>
        </div>
      </div>

      {/* Card Fields Form */}
      {paymentMethod === 'card' && (
        <div className="space-y-3.5 bg-[#F4F4F6]/70 p-4 rounded-2xl border border-[#E2E8F0]/80">
          <SavedCardSelector
            currentUser={currentUser}
            selectedCard={selectedSavedCard}
            onSelectCard={setSelectedSavedCard}
          />

          {selectedSavedCard ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between gap-2">
              <span>
                არჩეული ბარათი: <strong>{selectedSavedCard.brand} •••• {selectedSavedCard.last4}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedSavedCard(null)}
                className="text-[11px] font-bold text-[#6D28D9] hover:underline cursor-pointer"
              >
                შეცვლა
              </button>
            </div>
          ) : (
            <>
              {/* Fast Fill Demo Button */}
              <div className="flex items-center justify-between pb-1 border-b border-[#E2E8F0]/60">
                <span className="text-[11px] font-semibold text-unar-gray flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-unar-teal" />
                  ბარათის მონაცემები (Visa / Mastercard)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCardData({
                      cardholderName: currentUser?.fullName || 'Davit Glonti',
                      cardNumber: '4242 4242 4242 4242',
                      cardExpiry: '12/28',
                      cardCvc: '888',
                      postalCode: '0179',
                    });
                  }}
                  className="text-[11px] font-bold text-unar-teal hover:underline flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  ტესტ ბარათის შევსება
                </button>
              </div>

              {/* Cardholder Name */}
              <div>
                <label className="block text-xs font-semibold text-unar-navy mb-1">
                  ბარათის მფლობელი
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-unar-gray" />
                  <input
                    type="text"
                    required
                    placeholder="მაგ: დავით ბერიძე"
                    value={cardData.cardholderName}
                    onChange={(e) => setCardData((prev) => ({ ...prev, cardholderName: e.target.value }))}
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-medium text-unar-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-unar-teal/30 focus:border-unar-teal"
                  />
                </div>
              </div>

              {/* Card Number */}
              <div>
                <label className="block text-xs font-semibold text-unar-navy mb-1">
                  ბარათის ნომერი
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-unar-gray" />
                  <input
                    type="text"
                    required
                    maxLength={19}
                    placeholder="4242 •••• •••• 4242"
                    value={cardData.cardNumber}
                    onChange={handleCardNumberChange}
                    className="w-full pl-10 pr-16 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-mono font-medium text-unar-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-unar-teal/30 focus:border-unar-teal"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[10px] font-black text-unar-navy bg-gray-100 px-1.5 py-0.5 rounded">
                    VISA/MC
                  </div>
                </div>
              </div>

              {/* Expiry & CVC & Postal Code */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-unar-navy mb-1">
                    ვადა (MM/YY)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    placeholder="12/28"
                    value={cardData.cardExpiry}
                    onChange={handleExpiryChange}
                    className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-mono font-medium text-unar-navy text-center placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-unar-teal/30 focus:border-unar-teal"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-unar-navy mb-1 flex items-center justify-between">
                    <span>CVC / CVV</span>
                    <Lock className="w-3 h-3 text-unar-gray" />
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={4}
                    placeholder="•••"
                    value={cardData.cardCvc}
                    onChange={handleCvcChange}
                    className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-mono font-medium text-unar-navy text-center placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-unar-teal/30 focus:border-unar-teal"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-unar-navy mb-1">
                    საფოსტო კოდი
                  </label>
                  <input
                    type="text"
                    placeholder="0179"
                    value={cardData.postalCode}
                    onChange={(e) => setCardData((prev) => ({ ...prev, postalCode: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-mono font-medium text-unar-navy text-center placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-unar-teal/30 focus:border-unar-teal"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {paymentMethod !== 'card' && (
        <div className="p-4 bg-[#F4F4F6] rounded-2xl border border-[#E2E8F0] text-center space-y-2">
          <p className="text-xs text-unar-gray font-medium">
            თქვენ გადამისამართდებით {paymentMethod === 'paypal' ? 'PayPal-ის' : 'Google Pay-ს'} დაცულ გვერდზე ავტორიზაციისა და გადახდის დასადასტურებლად.
          </p>
          <p className="text-[11px] text-emerald-600 font-semibold">
            ✓ თანხის ჩამოჭრის შემდეგ Pro All-Access გააქტიურდება მყისიერად.
          </p>
        </div>
      )}
    </>
  );
}
