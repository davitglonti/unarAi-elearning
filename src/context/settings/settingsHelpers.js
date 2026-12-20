import { BLOG_POSTS } from '../../data/blogPosts';
import { defaultHomeContent } from './defaultHomeContent';
import { defaultMembershipContent } from './defaultMembershipContent';
import { defaultSettings } from './defaultSettings';
import { defaultInstructorGuide } from './defaultInstructorGuide';
import { defaultUnarHireLanding } from './defaultUnarHireLanding';
import { defaultBusinessContent } from './defaultBusinessContent';

export function parseHomeContent(homeContentJson) {
  if (!homeContentJson) return defaultHomeContent;
  try {
    const parsed = JSON.parse(homeContentJson);
    return {
      hero: { ...defaultHomeContent.hero, ...(parsed.hero || {}) },
      stats: { ...defaultHomeContent.stats, ...(parsed.stats || {}) },
      cloudSoftware: { ...defaultHomeContent.cloudSoftware, ...(parsed.cloudSoftware || {}) },
      whatIsUnarAi: { ...defaultHomeContent.whatIsUnarAi, ...(parsed.whatIsUnarAi || {}) },
      classroom: { ...defaultHomeContent.classroom, ...(parsed.classroom || {}) },
      features: { ...defaultHomeContent.features, ...(parsed.features || {}) },
      testimonials: {
        ...defaultHomeContent.testimonials,
        ...(parsed.testimonials || {}),
        items:
          Array.isArray(parsed.testimonials?.items) && parsed.testimonials.items.length > 0
            ? parsed.testimonials.items
            : defaultHomeContent.testimonials.items,
      },
      news: { ...defaultHomeContent.news, ...(parsed.news || {}) },
      learningPaths: { ...defaultHomeContent.learningPaths, ...(parsed.learningPaths || {}) },
      mentors: { ...defaultHomeContent.mentors, ...(parsed.mentors || {}) },
      socialLinks: { ...defaultHomeContent.socialLinks, ...(parsed.socialLinks || {}) },
      aiStudio: {
        ...defaultHomeContent.aiStudio,
        ...(parsed.aiStudio || {}),
        style: {
          ...defaultHomeContent.aiStudio.style,
          ...(parsed.aiStudio?.style || {}),
        },
        features:
          Array.isArray(parsed.aiStudio?.features) && parsed.aiStudio.features.length > 0
            ? parsed.aiStudio.features
            : defaultHomeContent.aiStudio.features,
        previews: {
          explain: {
            ...defaultHomeContent.aiStudio.previews.explain,
            ...(parsed.aiStudio?.previews?.explain || {}),
          },
          summary: {
            ...defaultHomeContent.aiStudio.previews.summary,
            ...(parsed.aiStudio?.previews?.summary || {}),
            chapters:
              Array.isArray(parsed.aiStudio?.previews?.summary?.chapters) &&
              parsed.aiStudio.previews.summary.chapters.length > 0
                ? parsed.aiStudio.previews.summary.chapters
                : defaultHomeContent.aiStudio.previews.summary.chapters,
          },
          project: {
            ...defaultHomeContent.aiStudio.previews.project,
            ...(parsed.aiStudio?.previews?.project || {}),
            examples:
              Array.isArray(parsed.aiStudio?.previews?.project?.examples) &&
              parsed.aiStudio.previews.project.examples.length > 0
                ? parsed.aiStudio.previews.project.examples
                : defaultHomeContent.aiStudio.previews.project.examples,
          },
          exam: {
            ...defaultHomeContent.aiStudio.previews.exam,
            ...(parsed.aiStudio?.previews?.exam || {}),
          },
        },
      },
      faq: {
        ...defaultHomeContent.faq,
        ...(parsed.faq || {}),
        items:
          Array.isArray(parsed.faq?.items) && parsed.faq.items.length > 0
            ? parsed.faq.items
            : defaultHomeContent.faq.items,
      },
    };
  } catch (e) {
    console.warn('Could not parse homeContentJson:', e.message);
    return defaultHomeContent;
  }
}

export function parseMembershipContent(membershipContentJson) {
  if (!membershipContentJson) return defaultMembershipContent;
  try {
    const parsedMem = JSON.parse(membershipContentJson);
    return {
      header: { ...defaultMembershipContent.header, ...(parsedMem.header || {}) },
      plans:
        Array.isArray(parsedMem.plans) && parsedMem.plans.length > 0
          ? parsedMem.plans
          : defaultMembershipContent.plans,
      aiSection: {
        ...defaultMembershipContent.aiSection,
        ...(parsedMem.aiSection || {}),
        extraFeatures:
          Array.isArray(parsedMem.aiSection?.extraFeatures) &&
          parsedMem.aiSection.extraFeatures.length > 0
            ? parsedMem.aiSection.extraFeatures
            : defaultMembershipContent.aiSection.extraFeatures,
      },
    };
  } catch (e) {
    console.warn('Could not parse membershipContentJson:', e.message);
    return defaultMembershipContent;
  }
}

export function parseAchievementRewards(achievementRewardsJson) {
  if (!achievementRewardsJson) return defaultSettings.achievementRewards;
  try {
    const rawRewards = JSON.parse(achievementRewardsJson);
    if (Array.isArray(rawRewards) && rawRewards.length > 0) {
      return defaultSettings.achievementRewards.map((def) => {
        const match = rawRewards.find((r) => Number(r.levelNumber) === def.levelNumber);
        return match ? { ...def, ...match } : def;
      });
    }
  } catch (e) {
    console.warn('Could not parse achievementRewardsJson:', e.message);
  }
  return defaultSettings.achievementRewards;
}

export function parsePartners(partnersJson) {
  if (!partnersJson) return defaultSettings.partners;
  try {
    const rawPartners = JSON.parse(partnersJson);
    if (Array.isArray(rawPartners)) {
      return rawPartners;
    }
  } catch (e) {
    console.warn('Could not parse partnersJson:', e.message);
  }
  return defaultSettings.partners;
}

export function parseBlogPosts(blogPostsJson) {
  if (!blogPostsJson) return BLOG_POSTS;
  try {
    const rawPosts = JSON.parse(blogPostsJson);
    if (Array.isArray(rawPosts) && rawPosts.length > 0) {
      return rawPosts;
    }
  } catch (e) {
    console.warn('Could not parse blogPostsJson:', e.message);
  }
  return BLOG_POSTS;
}

export function parseInstructorGuide(instructorGuideJson) {
  if (!instructorGuideJson) return defaultInstructorGuide;
  try {
    const parsed = JSON.parse(instructorGuideJson);
    return {
      title: parsed.title || defaultInstructorGuide.title,
      subtitle: parsed.subtitle || defaultInstructorGuide.subtitle,
      steps:
        Array.isArray(parsed.steps) && parsed.steps.length > 0
          ? parsed.steps
          : defaultInstructorGuide.steps,
      faqs:
        Array.isArray(parsed.faqs) && parsed.faqs.length > 0
          ? parsed.faqs
          : defaultInstructorGuide.faqs,
    };
  } catch (e) {
    console.warn('Could not parse instructorGuideJson:', e.message);
    return defaultInstructorGuide;
  }
}

export function parseUnarHireLanding(json) {
  if (!json) return defaultUnarHireLanding;
  try {
    const parsed = JSON.parse(json);
    return {
      ...defaultUnarHireLanding,
      ...parsed,
      trustMetrics:
        Array.isArray(parsed.trustMetrics) && parsed.trustMetrics.length > 0
          ? parsed.trustMetrics
          : defaultUnarHireLanding.trustMetrics,
      steps:
        Array.isArray(parsed.steps) && parsed.steps.length > 0
          ? parsed.steps
          : defaultUnarHireLanding.steps,
      features:
        Array.isArray(parsed.features) && parsed.features.length > 0
          ? parsed.features
          : defaultUnarHireLanding.features,
      candidatesCard: {
        ...defaultUnarHireLanding.candidatesCard,
        ...(parsed.candidatesCard || {}),
        bullets:
          Array.isArray(parsed.candidatesCard?.bullets) && parsed.candidatesCard.bullets.length > 0
            ? parsed.candidatesCard.bullets
            : defaultUnarHireLanding.candidatesCard.bullets,
      },
      companiesCard: {
        ...defaultUnarHireLanding.companiesCard,
        ...(parsed.companiesCard || {}),
        bullets:
          Array.isArray(parsed.companiesCard?.bullets) && parsed.companiesCard.bullets.length > 0
            ? parsed.companiesCard.bullets
            : defaultUnarHireLanding.companiesCard.bullets,
      },
      faqs:
        Array.isArray(parsed.faqs) && parsed.faqs.length > 0
          ? parsed.faqs
          : defaultUnarHireLanding.faqs,
    };
  } catch (e) {
    console.warn('Could not parse unarHireLandingJson:', e.message);
    return defaultUnarHireLanding;
  }
}

export function parseBusinessContent(json) {
  if (!json) return defaultBusinessContent;
  try {
    const parsed = JSON.parse(json);
    return {
      ...defaultBusinessContent,
      ...parsed,
      benefits:
        Array.isArray(parsed.benefits) && parsed.benefits.length > 0
          ? parsed.benefits
          : defaultBusinessContent.benefits,
      howItWorks:
        Array.isArray(parsed.howItWorks) && parsed.howItWorks.length > 0
          ? parsed.howItWorks
          : defaultBusinessContent.howItWorks,
      packages:
        Array.isArray(parsed.packages) && parsed.packages.length > 0
          ? parsed.packages
          : defaultBusinessContent.packages,
    };
  } catch (e) {
    console.warn('Could not parse businessContentJson:', e.message);
    return defaultBusinessContent;
  }
}

export function normalizeSettings(data) {
  return {
    logoUrl: data.logoUrl || '',
    darkLogoUrl: data.darkLogoUrl || '',
    faviconUrl: data.faviconUrl || '',
    videoWatermarkUrl: data.videoWatermarkUrl || '',
    mobileAppIconUrl: data.mobileAppIconUrl || '',
    windowsAppIconUrl: data.windowsAppIconUrl || '',
    siteName: data.siteName || 'UnarAi',
    heroTitle: data.heroTitle || defaultSettings.heroTitle,
    heroSubtitle: data.heroSubtitle || defaultSettings.heroSubtitle,
    contactEmail: data.contactEmail || defaultSettings.contactEmail,
    contactPhone: data.contactPhone || defaultSettings.contactPhone,
    footerText: data.footerText || defaultSettings.footerText,
    instructorReferralShare: data.instructorReferralShare ?? 80,
    platformReferralShare: data.platformReferralShare ?? 20,
    instructorOrganicShare: data.instructorOrganicShare ?? 60,
    platformOrganicShare: data.platformOrganicShare ?? 40,
    subscriptionPoolShare: data.subscriptionPoolShare ?? 80,
    platformSubscriptionShare: data.platformSubscriptionShare ?? 20,
    minimumPayoutThreshold: data.minimumPayoutThreshold ?? 50,
    payoutScheduleDays: data.payoutScheduleDays || '5-10',
    refundBufferDays: data.refundBufferDays ?? 14,
    unarHirePublicEnabled: Boolean(data.unarHirePublicEnabled),
    maintenanceModeEnabled: Boolean(data.maintenanceModeEnabled),
    maintenanceMessage:
      data.maintenanceMessage ||
      'პლატფორმაზე მიმდინარეობს გეგმიური ტექნიკური განახლება. მალე დავბრუნდებით!',
    registrationsEnabled: data.registrationsEnabled !== false,
    dailyAiRequestLimit: Number(data.dailyAiRequestLimit ?? 100),
    homeContent: parseHomeContent(data.homeContentJson),
    membershipContent: parseMembershipContent(data.membershipContentJson),
    achievementRewards: parseAchievementRewards(data.achievementRewardsJson),
    partners: parsePartners(data.partnersJson),
    blogPosts: parseBlogPosts(data.blogPostsJson),
    instructorGuide: parseInstructorGuide(data.instructorGuideJson),
    unarHireLanding: parseUnarHireLanding(data.unarHireLandingJson),
    businessContent: parseBusinessContent(data.businessContentJson),
  };
}

export function serializeSettingsPayload(newData) {
  const payload = { ...newData };
  const jsonFieldKeys = [
    'homeContent',
    'membershipContent',
    'achievementRewards',
    'partners',
    'blogPosts',
    'instructorGuide',
    'unarHireLanding',
    'businessContent',
  ];
  for (const key of jsonFieldKeys) {
    if (payload[key]) {
      payload[`${key}Json`] = JSON.stringify(payload[key]);
      delete payload[key];
    }
  }
  return payload;
}

/**
 * Resolves the active UnarAi Pro plan price from dynamic DB SiteSettings (with safe fallback).
 */
export function getProPlanPricing(settings) {
  const plans = settings?.membershipContent?.plans;
  const list = Array.isArray(plans) && plans.length > 0 ? plans : defaultMembershipContent.plans;
  const proPlan =
    list.find((p) => String(p.planId || p.id || '').toLowerCase() === 'pro') ||
    defaultMembershipContent.plans.find((p) => p.id === 'pro');
  const currency = proPlan?.currency || '₾';
  const rawPrice = proPlan?.annualMonthlyPrice ?? proPlan?.monthlyPrice ?? 49;
  const numeric = Number(rawPrice);
  const value = Number.isFinite(numeric) && numeric > 0 ? numeric : 49;
  const displayValue = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return {
    currency,
    price: value,
    displayValue,
    formattedPerMonth: `${currency}${displayValue} / თვე`,
    formattedStarting: `${displayValue} ${currency}`,
  };
}
