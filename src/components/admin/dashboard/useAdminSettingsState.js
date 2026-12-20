import { useState, useEffect } from 'react';
import { api } from '../../../services/api';
import { defaultHomeContent } from '../../../context/SettingsContext';
import { confirmDialog } from '../../common/dialogService';

const INITIAL_SETTINGS_FORM = {
  logoUrl: '',
  darkLogoUrl: '',
  faviconUrl: '',
  videoWatermarkUrl: '',
  mobileAppIconUrl: '',
  windowsAppIconUrl: '',
  siteName: 'UnarAi',
  heroTitle: 'ისწავლეთ ონლაინ შეუზღუდავად',
  heroSubtitle: '',
  contactEmail: 'support@unarai.ge',
  contactPhone: '+995 32 200 00 00',
  footerText: '',
  instructorReferralShare: 80,
  platformReferralShare: 20,
  instructorOrganicShare: 60,
  platformOrganicShare: 40,
  subscriptionPoolShare: 80,
  platformSubscriptionShare: 20,
  minimumPayoutThreshold: 50,
  payoutScheduleDays: '5-10',
  refundBufferDays: 14,
  socialLinks: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    linkedin: 'https://linkedin.com',
    youtube: 'https://youtube.com',
    discord: 'https://discord.com',
  },
};

export function useAdminSettingsState({
  globalSettings,
  updateGlobalSettings,
  updateGlobalHomeContent,
  setActionMessage,
}) {
  // Home CMS Form State
  const [homeCmsForm, setHomeCmsForm] = useState(globalSettings?.homeContent || defaultHomeContent);
  const [savingHomeCms, setSavingHomeCms] = useState(false);
  const [cmsSection, setCmsSection] = useState('hero');

  // Site Settings & Logo form state
  const [settingsForm, setSettingsForm] = useState(INITIAL_SETTINGS_FORM);
  const [savingSettings, setSavingSettings] = useState(false);

  // Bunny Stream CDN settings
  const [bunnyConfig, setBunnyConfig] = useState({
    libraryId: '',
    apiKey: '',
    cdnHostname: '',
    pullZone: '',
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingBunny, setTestingBunny] = useState(false);
  const [savingBunny, setSavingBunny] = useState(false);
  const [bunnyTestResult, setBunnyTestResult] = useState(null);

  // Sync settings when loaded
  useEffect(() => {
    if (globalSettings) {
      setSettingsForm({
        logoUrl: globalSettings.logoUrl || '',
        darkLogoUrl: globalSettings.darkLogoUrl || '',
        faviconUrl: globalSettings.faviconUrl || '',
        videoWatermarkUrl: globalSettings.videoWatermarkUrl || '',
        mobileAppIconUrl: globalSettings.mobileAppIconUrl || '',
        windowsAppIconUrl: globalSettings.windowsAppIconUrl || '',
        siteName: globalSettings.siteName || 'UnarAi',
        heroTitle: globalSettings.heroTitle || 'ისწავლეთ ონლაინ შეუზღუდავად',
        heroSubtitle: globalSettings.heroSubtitle || 'UnarAi არის თანამედროვე საგანმანათლებლო პლატფორმა, რომელიც აერთიანებს ონლაინ და ფიზიკურ სწავლებას.',
        contactEmail: globalSettings.contactEmail || 'support@unarai.ge',
        contactPhone: globalSettings.contactPhone || '+995 32 200 00 00',
        footerText: globalSettings.footerText || 'ვირტუალური საკლასო ოთახი და ონლაინ განათლების სისტემა',
        instructorReferralShare: globalSettings.instructorReferralShare ?? 80,
        platformReferralShare: globalSettings.platformReferralShare ?? 20,
        instructorOrganicShare: globalSettings.instructorOrganicShare ?? 60,
        platformOrganicShare: globalSettings.platformOrganicShare ?? 40,
        subscriptionPoolShare: globalSettings.subscriptionPoolShare ?? 80,
        platformSubscriptionShare: globalSettings.platformSubscriptionShare ?? 20,
        minimumPayoutThreshold: globalSettings.minimumPayoutThreshold ?? 50,
        payoutScheduleDays: globalSettings.payoutScheduleDays || '5-10',
        refundBufferDays: globalSettings.refundBufferDays ?? 14,
        socialLinks: {
          facebook: 'https://facebook.com',
          instagram: 'https://instagram.com',
          linkedin: 'https://linkedin.com',
          youtube: 'https://youtube.com',
          discord: 'https://discord.com',
          ...(globalSettings.homeContent?.socialLinks || {}),
        },
      });
      if (globalSettings.homeContent) {
        setHomeCmsForm(globalSettings.homeContent);
      }
    }
  }, [globalSettings]);

  // Load Bunny Stream config
  useEffect(() => {
    api.admin.getBunnyConfig()
      .then(cfg => {
        if (cfg) setBunnyConfig(prev => ({ ...prev, ...cfg }));
      })
      .catch(err => console.warn('Could not load Bunny config:', err));
  }, []);

  const handleTestBunnyConnection = async () => {
    setTestingBunny(true);
    setBunnyTestResult(null);
    try {
      const res = await api.admin.testBunnyConnection();
      setBunnyTestResult(res);
      if (res.success) {
        setActionMessage({
          type: 'success',
          text: `✓ Bunny Stream CDN წარმატებით დაკავშირდა! (HTTP ${res.statusCode} OK - ბიბლიოთეკა: ${res.libraryId || bunnyConfig.libraryId})`,
        });
      } else {
        setActionMessage({
          type: 'error',
          text: `Bunny Stream ავტორიზაცია: ${res.message}. გთხოვთ გადაამოწმოთ API გასაღები dash.bunny.net-დან.`,
        });
      }
    } catch (err) {
      setBunnyTestResult({ success: false, message: err.message });
      setActionMessage({ type: 'error', text: `Bunny Stream ტესტი ვერ მოხერხდა: ${err.message}` });
    } finally {
      setTestingBunny(false);
    }
  };

  const handleSaveBunnyConfig = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setSavingBunny(true);
    try {
      await api.admin.updateBunnyConfig(bunnyConfig);
      setActionMessage({
        type: 'success',
        text: '✓ Bunny Stream CDN კონფიგურაცია განახლდა და გააქტიურდა სერვერზე!',
      });
    } catch (err) {
      setActionMessage({ type: 'error', text: 'Bunny პარამეტრების განახლება ვერ მოხერხდა: ' + err.message });
    } finally {
      setSavingBunny(false);
    }
  };

  // Site Settings & Logo Save Handler
  const handleSaveSettings = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setSavingSettings(true);
    try {
      const { socialLinks, ...restSettings } = settingsForm;
      await updateGlobalSettings({
        ...restSettings,
        homeContent: {
          ...(globalSettings?.homeContent || {}),
          socialLinks,
        },
      });
      setActionMessage({
        type: 'success',
        text: '✓ საიტის პარამეტრები და ლოგო წარმატებით განახლდა! ცვლილებები მყისიერად აისახა ნავბარში, ფუტერსა და სისტემაში.',
      });
    } catch (err) {
      setActionMessage({ type: 'error', text: 'პარამეტრების განახლება ვერ მოხერხდა: ' + err.message });
    } finally {
      setSavingSettings(false);
    }
  };

  // Home CMS Save & Reset Handlers
  const handleSaveHomeCms = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setSavingHomeCms(true);
    try {
      const res = await updateGlobalHomeContent(homeCmsForm);
      if (res) {
        setActionMessage({
          type: 'success',
          text: '✓ მთავარი გვერდის შიგთავსი წარმატებით განახლდა და მომენტალურად აისახა!',
        });
        setTimeout(() => setActionMessage(null), 5000);
      } else {
        setActionMessage({
          type: 'error',
          text: 'მთავარი გვერდის შენახვა ვერ მოხერხდა.',
        });
      }
    } catch (err) {
      console.error('Home CMS save error:', err);
      setActionMessage({
        type: 'error',
        text: 'შეცდომა მთავარი გვერდის შენახვისას: ' + (err.message || 'დაფიქსირდა შეფერხება'),
      });
    } finally {
      setSavingHomeCms(false);
    }
  };

  const handleResetHomeCms = async () => {
    if (await confirmDialog('ნამდვილად გსურთ მთავარი გვერდის შიგთავსის საწყის (სტანდარტულ) მნიშვნელობებზე დაბრუნება?', { danger: true, confirmLabel: 'დაბრუნება' })) {
      setHomeCmsForm(defaultHomeContent);
      setActionMessage({
        type: 'success',
        text: 'საწყისი მნიშვნელობები აღდგენილია. დააჭირეთ „შენახვას“ გასააქტიურებლად.',
      });
    }
  };

  const updateNestedCms = (section, field, value) => {
    setHomeCmsForm(prev => {
      const baseSection = prev?.[section] || defaultHomeContent[section] || {};
      return {
        ...prev,
        [section]: {
          ...baseSection,
          [field]: value,
        },
      };
    });
  };

  const updateDeepCms = (section, subSection, field, value) => {
    setHomeCmsForm(prev => {
      const baseSection = prev?.[section] || defaultHomeContent[section] || {};
      const baseSubSection = baseSection[subSection] || defaultHomeContent[section]?.[subSection] || {};
      return {
        ...prev,
        [section]: {
          ...baseSection,
          [subSection]: {
            ...baseSubSection,
            [field]: value,
          },
        },
      };
    });
  };

  const updateArrayCms = (section, arrayName, index, field, value) => {
    setHomeCmsForm(prev => {
      const baseSection = prev?.[section] || defaultHomeContent[section] || {};
      const currentList = [...(baseSection[arrayName] || defaultHomeContent[section]?.[arrayName] || [])];
      currentList[index] = {
        ...currentList[index],
        [field]: value,
      };
      return {
        ...prev,
        [section]: {
          ...baseSection,
          [arrayName]: currentList,
        },
      };
    });
  };

  const updateBulletCms = (section, bulletsField, index, value) => {
    setHomeCmsForm(prev => {
      const baseSection = prev?.[section] || defaultHomeContent[section] || {};
      const currentBullets = [...(baseSection[bulletsField] || defaultHomeContent[section]?.[bulletsField] || [])];
      currentBullets[index] = value;
      return {
        ...prev,
        [section]: {
          ...baseSection,
          [bulletsField]: currentBullets,
        },
      };
    });
  };

  return {
    homeCmsForm,
    savingHomeCms,
    cmsSection,
    setCmsSection,
    handleSaveHomeCms,
    handleResetHomeCms,
    updateNestedCms,
    updateDeepCms,
    updateArrayCms,
    updateBulletCms,
    settingsForm,
    setSettingsForm,
    savingSettings,
    handleSaveSettings,
    bunnyState: {
      bunnyConfig,
      setBunnyConfig,
      testingBunny,
      handleTestBunnyConnection,
      bunnyTestResult,
      setBunnyTestResult,
      savingBunny,
      handleSaveBunnyConfig,
      showApiKey,
      setShowApiKey,
    },
  };
}
