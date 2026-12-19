import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { FinanceSummaryCards } from './finance/FinanceSummaryCards';
import { RevenueModelsComparison } from './finance/RevenueModelsComparison';
import { PayoutRulesPanel } from './finance/PayoutRulesPanel';
import { PayoutBankCard } from './finance/PayoutBankCard';
import { FinanceFaqSection } from './finance/FinanceFaqSection';

export function InstructorFinanceTab({ summary, currentUser, watchEarnings }) {
  const { settings } = useSettings();
  
  // Dynamic admin-controlled revenue sharing rates & payout parameters
  const referralShare = settings?.instructorReferralShare ?? 80;
  const referralPlatformShare = settings?.platformReferralShare ?? 20;
  const organicShare = settings?.instructorOrganicShare ?? 60;
  const organicPlatformShare = settings?.platformOrganicShare ?? 40;
  const subPoolShare = settings?.subscriptionPoolShare ?? 80;
  const subPlatformShare = settings?.platformSubscriptionShare ?? 20;
  const minPayoutThreshold = settings?.minimumPayoutThreshold ?? 50;
  const payoutScheduleDays = settings?.payoutScheduleDays || '5-10';
  const refundBufferDays = settings?.refundBufferDays ?? 14;

  const totalRevenue = Number(summary?.totalRevenue || 0);
  const instructorShare = totalRevenue * (referralShare / 100);
  const platformFee = totalRevenue * (referralPlatformShare / 100);

  const clearedRevenue = Number(summary?.clearedRevenue || 0);
  const bufferedRevenue = Number(summary?.bufferedRevenue || 0);
  const clearedInstructorShare = clearedRevenue * (referralShare / 100);
  const bufferedInstructorShare = bufferedRevenue * (referralShare / 100);
  const earlyReleasedOrdersCount = Number(summary?.earlyReleasedOrdersCount || 0);
  const refundedOrdersCount = Number(summary?.refundedOrdersCount || 0);

  // Local storage key for instructor payout details
  const storageKey = `unarai_instructor_payout_${currentUser?.id || 'default'}`;

  const [bankDetails, setBankDetails] = useState({
    bankName: 'TBC Bank (თიბისი)',
    recipientName: currentUser?.fullName || '',
    personalId: '',
    iban: '',
  });

  const [isSaved, setIsSaved] = useState(false);
  const [payoutNotice, setPayoutNotice] = useState(null);

  // Load saved payout details on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setBankDetails(JSON.parse(saved));
        setIsSaved(true);
      }
    } catch (e) {
      console.warn('Failed to load instructor payout details:', e);
    }
  }, [storageKey]);

  const handleSaveBankDetails = (e) => {
    e.preventDefault();
    if (!bankDetails.iban.trim() || !bankDetails.recipientName.trim()) {
      setPayoutNotice({ type: 'error', message: 'გთხოვთ შეავსოთ მიმღების სახელი და IBAN ანგარიშის ნომერი.' });
      return;
    }

    try {
      localStorage.setItem(storageKey, JSON.stringify(bankDetails));
      setIsSaved(true);
      setPayoutNotice({ type: 'success', message: 'თქვენი საბანკო რეკვიზიტები წარმატებით შეინახა!' });
      setTimeout(() => setPayoutNotice(null), 4000);
    } catch (e) {
      setPayoutNotice({ type: 'error', message: 'შენახვა ვერ მოხერხდა: ' + e.message });
    }
  };

  const handleRequestPayout = () => {
    if (!bankDetails.iban.trim()) {
      setPayoutNotice({ type: 'error', message: 'თანხის გასატანად ჯერ შეინახეთ თქვენი IBAN საბანკო ანგარიში.' });
      return;
    }

    if (instructorShare < minPayoutThreshold) {
      setPayoutNotice({ 
        type: 'warning', 
        message: `მინიმალური გასატანი ზღვარია ₾${minPayoutThreshold}. თქვენი მიმდინარე ბალანსია ₾${instructorShare.toFixed(2)}. თანხა გადავა მომდევნო თვის ანგარიშსწორებაში და დაჯამდება.` 
      });
      return;
    }

    setPayoutNotice({
      type: 'success',
      message: `განაღდების მოთხოვნა ₾${instructorShare.toFixed(2)} ოდენობით მიღებულია! თანხა ჩაირიცხება ${bankDetails.bankName}-ის ანგარიშზე მომდევნო ჩარიცხვის პერიოდში (${payoutScheduleDays} რიცხვში).`
    });
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-200">
      
      {/* Notice Banner */}
      {payoutNotice && (
        <div className={`p-4 rounded-2xl flex items-center justify-between border ${
          payoutNotice.type === 'success' 
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
            : payoutNotice.type === 'warning'
            ? 'bg-amber-50 text-amber-800 border-amber-200'
            : 'bg-red-50 text-red-800 border-red-200'
        }`}>
          <div className="flex items-center gap-3 text-xs sm:text-sm font-semibold">
            {payoutNotice.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
            {payoutNotice.type === 'warning' && <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />}
            {payoutNotice.type === 'error' && <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />}
            <span>{payoutNotice.message}</span>
          </div>
          <button 
            type="button" 
            onClick={() => setPayoutNotice(null)} 
            className="text-gray-400 hover:text-gray-600 text-xs font-bold shrink-0 ml-4"
          >
            დახურვა
          </button>
        </div>
      )}

      <FinanceSummaryCards
        totalRevenue={totalRevenue}
        instructorShare={instructorShare}
        platformFee={platformFee}
        clearedInstructorShare={clearedInstructorShare}
        bufferedInstructorShare={bufferedInstructorShare}
        earlyReleasedOrdersCount={earlyReleasedOrdersCount}
        refundedOrdersCount={refundedOrdersCount}
        referralShare={referralShare}
        referralPlatformShare={referralPlatformShare}
        payoutScheduleDays={payoutScheduleDays}
        minPayoutThreshold={minPayoutThreshold}
        refundBufferDays={refundBufferDays}
        subPoolShare={subPoolShare}
        watchEarnings={watchEarnings}
      />

      <RevenueModelsComparison
        referralShare={referralShare}
        referralPlatformShare={referralPlatformShare}
        organicShare={organicShare}
        organicPlatformShare={organicPlatformShare}
        subPoolShare={subPoolShare}
        subPlatformShare={subPlatformShare}
        refundBufferDays={refundBufferDays}
      />

      {/* Main Grid: Terms & Conditions (Left 7 cols) + Bank Details & Payout (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <PayoutRulesPanel
          referralShare={referralShare}
          referralPlatformShare={referralPlatformShare}
          organicShare={organicShare}
          organicPlatformShare={organicPlatformShare}
          payoutScheduleDays={payoutScheduleDays}
          minPayoutThreshold={minPayoutThreshold}
          refundBufferDays={refundBufferDays}
        />

        <PayoutBankCard
          bankDetails={bankDetails}
          setBankDetails={setBankDetails}
          isSaved={isSaved}
          setIsSaved={setIsSaved}
          handleSaveBankDetails={handleSaveBankDetails}
          handleRequestPayout={handleRequestPayout}
          minPayoutThreshold={minPayoutThreshold}
          referralShare={referralShare}
          instructorShare={instructorShare}
          payoutScheduleDays={payoutScheduleDays}
        />
      </div>

      <FinanceFaqSection refundBufferDays={refundBufferDays} />

    </div>
  );
}

export default InstructorFinanceTab;
