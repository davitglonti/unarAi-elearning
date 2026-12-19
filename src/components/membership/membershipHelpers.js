export function isCorporatePlan(plan) {
  return (
    plan.planId === 'Enterprise' ||
    plan.id === 'enterprise' ||
    plan.isCorporate ||
    plan.planId?.toLowerCase?.() === 'enterprise'
  );
}

export function formatPlanCard(plan, annualBilling) {
  const isFree =
    plan.planId === 'Free' ||
    (Number(plan.monthlyPrice) === 0 && Number(plan.annualMonthlyPrice) === 0);
  const isCorporate = isCorporatePlan(plan);
  const curr = plan.currency || '₾';

  let displayPrice = `${curr}0`;
  let displayPeriod = plan.periodText || 'უფასო სამუდამოდ';

  if (isCorporate) {
    displayPrice = 'მოთხოვნით';
    displayPeriod = 'ინდივიდუალური გაანგარიშება';
  } else if (!isFree) {
    if (annualBilling) {
      const mPrice =
        Number(
          plan.annualMonthlyPrice !== undefined
            ? plan.annualMonthlyPrice
            : plan.monthlyPrice
        ) || 0;
      const fullAnnual = Math.round(mPrice * 12 * 100) / 100;
      displayPrice = `${curr}${mPrice}`;
      displayPeriod = `/ თვეში (წლიური ${curr}${fullAnnual})`;
    } else {
      displayPrice = `${curr}${plan.monthlyPrice}`;
      displayPeriod = plan.periodText || '/ თვეში';
    }
  }

  let btnStyle = 'bg-gray-100 text-unar-navy hover:bg-gray-200';
  if (plan.buttonStyle === 'primary' || plan.isPopular) {
    btnStyle =
      'bg-unar-teal text-white hover:bg-unar-teal-dark shadow-lg shadow-unar-teal/30';
  } else if (plan.buttonStyle === 'dark' || isCorporate) {
    btnStyle = 'bg-unar-navy text-white hover:bg-slate-800 shadow-lg';
  } else if (plan.buttonStyle && plan.buttonStyle.includes(' ')) {
    btnStyle = plan.buttonStyle;
  }

  return {
    ...plan,
    isCorporate,
    price: displayPrice,
    period: displayPeriod,
    buttonStyle: btnStyle,
    buttonText: isCorporate
      ? 'კორპორატიული შეთავაზების მიღება'
      : plan.buttonText ||
        (isFree ? 'მიმდინარე უფასო პაკეტი' : `${plan.name}-ის გააქტიურება`),
  };
}

export function buildAiPlans({ rawPlans, fallbackProPlan, aiSection, annualBilling }) {
  const rawProPlan =
    rawPlans.find((p) => p.planId?.toLowerCase() === 'pro') || fallbackProPlan;
  const aiCurrency = rawProPlan?.currency || '₾';
  const aiMonthlyAddon = Number(aiSection?.monthlyAddonPrice ?? 20);
  const aiAnnualMonthlyAddon = Number(aiSection?.annualMonthlyAddonPrice ?? 17);

  const aiStandalonePlan = {
    id: 'ai-addon',
    planId: 'AiAddon',
    currency: aiCurrency,
    name: 'AI ასისტენტის დამატება (Add-on)',
    desc:
      aiSection?.desc ||
      'პერსონალური AI მენტორი გაკვეთილებში, კონსპექტები და ტესტების ანალიზი.',
    price: annualBilling
      ? `${aiCurrency}${aiAnnualMonthlyAddon}`
      : `${aiCurrency}${aiMonthlyAddon}`,
    period: annualBilling
      ? `/ თვეში (წლიური ${aiCurrency}${aiAnnualMonthlyAddon * 12})`
      : '/ თვეში',
    checkoutAmount: annualBilling ? aiAnnualMonthlyAddon * 12 : aiMonthlyAddon,
    features: aiSection?.extraFeatures || [],
  };

  const proAiPlan =
    aiSection?.isEnabled !== false && rawProPlan
      ? formatPlanCard(
          {
            ...rawProPlan,
            id: 'pro-ai',
            planId: 'ProAI',
            name: aiSection?.name || 'Pro + AI სრული პაკეტი',
            desc: aiSection?.desc || rawProPlan.desc,
            monthlyPrice: Number(rawProPlan.monthlyPrice ?? 65) + aiMonthlyAddon,
            annualMonthlyPrice:
              Number(
                rawProPlan.annualMonthlyPrice ?? rawProPlan.monthlyPrice ?? 49
              ) + aiAnnualMonthlyAddon,
            annualFullPrice:
              Math.round(
                (Number(
                  rawProPlan.annualMonthlyPrice ?? rawProPlan.monthlyPrice ?? 49
                ) +
                  aiAnnualMonthlyAddon) *
                  12 *
                  100
              ) / 100,
            features: [
              ...(rawProPlan.features || []),
              ...(aiSection?.extraFeatures || []),
            ],
            buttonText: aiSection?.buttonText || 'Pro + AI-ს გააქტიურება',
            buttonStyle: 'primary',
            isPopular: true,
          },
          annualBilling
        )
      : null;

  return {
    aiCurrency,
    aiMonthlyAddon,
    aiAnnualMonthlyAddon,
    aiStandalonePlan,
    proAiPlan,
  };
}

export function getCheckoutAmountLabel(plan, annualBilling, aiCurrency) {
  if (!plan) return '₾0.00';
  const curr = plan.currency || aiCurrency;
  if (plan.checkoutAmount != null) {
    return `${curr}${Number(plan.checkoutAmount).toFixed(2)}`;
  }
  const annualMonthly = Number(plan.annualMonthlyPrice ?? plan.monthlyPrice ?? 0);
  const raw = annualBilling
    ? Math.round(annualMonthly * 12 * 100) / 100
    : Number(plan.monthlyPrice ?? 0);
  return `${curr}${raw.toFixed(2)}`;
}

export function formatCardNumber(value) {
  const raw = value.replace(/\D/g, '').slice(0, 16);
  return raw.replace(/(.{4})/g, '$1 ').trim();
}

export function formatCardExpiry(value) {
  let raw = value.replace(/\D/g, '').slice(0, 4);
  if (raw.length >= 3) {
    raw = `${raw.slice(0, 2)}/${raw.slice(2)}`;
  }
  return raw;
}

export function formatCardCvc(value) {
  return value.replace(/\D/g, '').slice(0, 4);
}

export function validateCardData(cardData) {
  const cleanNum = cardData.cardNumber.replace(/\s+/g, '');
  if (cleanNum.length < 13) {
    return 'გთხოვთ შეიყვანოთ ბარათის ვალიდური ნომერი (16 ციფრი).';
  }
  if (!cardData.cardholderName.trim()) {
    return 'გთხოვთ მიუთითოთ ბარათის მფლობელის სახელი და გვარი.';
  }
  if (cardData.cardExpiry.length < 5) {
    return 'გთხოვთ მიუთითოთ ბარათის მოქმედების ვადა (MM/YY).';
  }
  if (cardData.cardCvc.length < 3) {
    return 'გთხოვთ მიუთითოთ ბარათის CVC კოდი (3 ციფრი).';
  }
  return null;
}

export function formatExpiryDate(subscriptionExpiresAt) {
  if (!subscriptionExpiresAt) {
    return 'შემდეგი გადახდის ციკლი (30 დღე)';
  }
  return new Date(subscriptionExpiresAt).toLocaleDateString('ka-GE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
