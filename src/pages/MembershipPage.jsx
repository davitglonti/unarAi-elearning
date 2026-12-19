import React, { useState, useEffect } from 'react';
import { notify } from '../components/common/dialogService';
import { api } from '../services/api';
import { useSettings, defaultMembershipContent } from '../context/SettingsContext';
import CorporateLicenseHub from '../components/membership/CorporateLicenseHub';
import ActiveSubscriptionView from '../components/membership/ActiveSubscriptionView';
import PricingPlansSection from '../components/membership/PricingPlansSection';
import SubscriptionCheckoutModal from '../components/membership/SubscriptionCheckoutModal';
import CancelSubscriptionModal from '../components/membership/CancelSubscriptionModal';
import {
  isCorporatePlan,
  formatPlanCard,
  buildAiPlans,
  getCheckoutAmountLabel,
  validateCardData,
  formatExpiryDate,
} from '../components/membership/membershipHelpers';

export default function MembershipPage({ setActivePage, openAuthModal, currentUser, onSubscriptionUpdated }) {
  const { settings } = useSettings();
  const membershipContent = settings?.membershipContent || defaultMembershipContent;
  const headerContent = membershipContent.header || defaultMembershipContent.header;

  const [annualBilling, setAnnualBilling] = useState(true);
  const [proWithAi, setProWithAi] = useState(false);
  const [selectedPlanModal, setSelectedPlanModal] = useState(null);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [subscriptionSuccess, setSubscriptionSuccess] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [viewOtherPlans, setViewOtherPlans] = useState(false);
  const [checkoutReferralCode, setCheckoutReferralCode] = useState(() => {
    try {
      return (localStorage.getItem('unarai_referral_code') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });
  const [referralValidation, setReferralValidation] = useState(null);

  useEffect(() => {
    const clean = (checkoutReferralCode || '').trim();
    if (clean.length < 4 || !selectedPlanModal) {
      setReferralValidation(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api.auth.validateReferralCode(clean)
        .then((res) => {
          if (!cancelled) setReferralValidation(res);
        })
        .catch(() => {
          if (!cancelled) setReferralValidation(null);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkoutReferralCode, selectedPlanModal]);

  // Real Payment / Checkout form state
  const [paymentMethod, setPaymentMethod] = useState('card'); // 'card', 'paypal', 'googlepay'
  const [selectedSavedCard, setSelectedSavedCard] = useState(null);
  const [cardData, setCardData] = useState({
    cardholderName: currentUser?.fullName || '',
    cardNumber: '',
    cardExpiry: '',
    cardCvc: '',
    postalCode: '',
  });

  const rawPlans =
    membershipContent.plans && membershipContent.plans.length > 0
      ? membershipContent.plans
      : defaultMembershipContent.plans;

  const plans = rawPlans
    .filter((p) => p.isEnabled !== false)
    .map((p) => formatPlanCard(p, annualBilling));

  const aiSection = membershipContent.aiSection || defaultMembershipContent.aiSection;
  const {
    aiCurrency,
    aiMonthlyAddon,
    aiAnnualMonthlyAddon,
    aiStandalonePlan,
    proAiPlan,
  } = buildAiPlans({
    rawPlans,
    fallbackProPlan: defaultMembershipContent.plans[1],
    aiSection,
    annualBilling,
  });

  const handleSelectPlan = (plan) => {
    if (isCorporatePlan(plan)) {
      setActivePage('corporate-inquiry');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (plan.planId === 'Free') {
      if (!currentUser) openAuthModal('register');
      else setActivePage('courses');
      return;
    }

    if (!currentUser) {
      openAuthModal('login');
      return;
    }

    // Initialize cardholder name from current user
    setCardData((prev) => ({
      ...prev,
      cardholderName: prev.cardholderName || currentUser.fullName || '',
    }));
    setErrorMessage('');
    setSelectedPlanModal(plan);
  };

  const handleConfirmSubscription = async (e) => {
    if (e) e.preventDefault();
    if (!selectedPlanModal) return;
    setErrorMessage('');

    if (paymentMethod === 'card' && !selectedSavedCard) {
      const validationError = validateCardData(cardData);
      if (validationError) {
        setErrorMessage(validationError);
        return;
      }
    }

    setIsSubscribing(true);

    try {
      const billingCycle = annualBilling ? 'annual' : 'monthly';
      const activeReferral = (checkoutReferralCode || '').trim() || undefined;
      const effectiveCardPayload = selectedSavedCard
        ? {
            cardNumber: `**** **** **** ${selectedSavedCard.last4}`,
            cardholderName: selectedSavedCard.cardholderName,
            cardExpiry: `${String(selectedSavedCard.expiryMonth).padStart(2, '0')}/${String(selectedSavedCard.expiryYear).slice(-2)}`,
            cardCvc: '***',
            postalCode: cardData.postalCode,
          }
        : {
            cardNumber: cardData.cardNumber,
            cardholderName: cardData.cardholderName,
            cardExpiry: cardData.cardExpiry,
            cardCvc: cardData.cardCvc,
            postalCode: cardData.postalCode,
          };
      const res = await api.subscriptions.subscribe(selectedPlanModal.planId, billingCycle, {
        paymentMethod,
        ...effectiveCardPayload,
        ...(activeReferral ? { referralCode: activeReferral } : {}),
      });
      try {
        localStorage.removeItem('unarai_referral_code');
      } catch {}

      if (onSubscriptionUpdated && res.user) {
        onSubscriptionUpdated({ ...currentUser, ...res.user });
      }

      setSubscriptionSuccess(res);
      setTimeout(() => {
        setSelectedPlanModal(null);
        setSubscriptionSuccess(null);
        setActivePage('dashboard');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 2500);
    } catch (err) {
      setErrorMessage(err.message || 'გადახდა ვერ განხორციელდა. გთხოვთ გადაამოწმოთ ბარათის მონაცემები.');
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleCancelSubscription = async () => {
    setIsCancelling(true);
    try {
      await api.subscriptions.cancel();
      const updatedUser = {
        ...currentUser,
        isSubscribed: false,
        subscriptionPlan: 'None',
        subscriptionExpiresAt: null,
        hasAiSubscription: false,
        aiSubscriptionPlan: 'None',
        aiSubscriptionExpiresAt: null,
      };
      if (onSubscriptionUpdated) {
        onSubscriptionUpdated(updatedUser);
      }
      setShowCancelModal(false);
    } catch (err) {
      notify(err.message || 'გამოწერის გაუქმება ვერ მოხერხდა.', 'error');
    } finally {
      setIsCancelling(false);
    }
  };

  const formattedExpiryDate = formatExpiryDate(currentUser?.subscriptionExpiresAt);

  return (
    <div className="pt-32 pb-24 bg-[#FAFAFB]">
      <div className="max-w-[1440px] mx-auto px-6 md:px-12">
        {currentUser?.hasActiveOrganizationAccess && !currentUser?.isSubscribed && !viewOtherPlans ? (
          <CorporateLicenseHub
            currentUser={currentUser}
            aiSection={aiSection}
            aiStandalonePlan={aiStandalonePlan}
            setActivePage={setActivePage}
            handleSelectPlan={handleSelectPlan}
            setViewOtherPlans={setViewOtherPlans}
          />
        ) : currentUser?.isSubscribed && !viewOtherPlans ? (
          <ActiveSubscriptionView
            currentUser={currentUser}
            formattedExpiryDate={formattedExpiryDate}
            aiSection={aiSection}
            aiCurrency={aiCurrency}
            aiMonthlyAddon={aiMonthlyAddon}
            aiAnnualMonthlyAddon={aiAnnualMonthlyAddon}
            aiStandalonePlan={aiStandalonePlan}
            annualBilling={annualBilling}
            setActivePage={setActivePage}
            handleSelectPlan={handleSelectPlan}
            setShowCancelModal={setShowCancelModal}
            setViewOtherPlans={setViewOtherPlans}
          />
        ) : (
          <PricingPlansSection
            headerContent={headerContent}
            viewOtherPlans={viewOtherPlans}
            setViewOtherPlans={setViewOtherPlans}
            annualBilling={annualBilling}
            setAnnualBilling={setAnnualBilling}
            plans={plans}
            proAiPlan={proAiPlan}
            proWithAi={proWithAi}
            setProWithAi={setProWithAi}
            aiSection={aiSection}
            aiStandalonePlan={aiStandalonePlan}
            currentUser={currentUser}
            handleSelectPlan={handleSelectPlan}
          />
        )}
      </div>

      {selectedPlanModal && (
        <SubscriptionCheckoutModal
          selectedPlanModal={selectedPlanModal}
          onClose={() => setSelectedPlanModal(null)}
          subscriptionSuccess={subscriptionSuccess}
          handleConfirmSubscription={handleConfirmSubscription}
          errorMessage={errorMessage}
          annualBilling={annualBilling}
          checkoutAmountLabel={getCheckoutAmountLabel(selectedPlanModal, annualBilling, aiCurrency)}
          currentUser={currentUser}
          checkoutReferralCode={checkoutReferralCode}
          setCheckoutReferralCode={setCheckoutReferralCode}
          referralValidation={referralValidation}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          selectedSavedCard={selectedSavedCard}
          setSelectedSavedCard={setSelectedSavedCard}
          cardData={cardData}
          setCardData={setCardData}
          isSubscribing={isSubscribing}
        />
      )}

      {showCancelModal && (
        <CancelSubscriptionModal
          onClose={() => setShowCancelModal(false)}
          onConfirm={handleCancelSubscription}
          isCancelling={isCancelling}
        />
      )}
    </div>
  );
}
