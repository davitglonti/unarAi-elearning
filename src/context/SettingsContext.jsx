import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, resolveBackendUrl } from '../services/api';
import { defaultHomeContent } from './settings/defaultHomeContent';
import { defaultMembershipContent } from './settings/defaultMembershipContent';
import {
  defaultSettings,
  defaultAchievementRewards,
  defaultPartners,
} from './settings/defaultSettings';
import {
  normalizeSettings,
  serializeSettingsPayload,
  getProPlanPricing,
} from './settings/settingsHelpers';

export {
  defaultHomeContent,
  defaultMembershipContent,
  defaultAchievementRewards,
  defaultPartners,
  getProPlanPricing,
};

const SettingsContext = createContext({
  settings: defaultSettings,
  loading: true,
  refreshSettings: async () => {},
  updateSettings: async () => {},
  updateHomeContent: async () => {},
  updateMembershipContent: async () => {},
  updateAchievementRewards: async () => {},
  updatePartners: async () => {},
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaultSettings);
  const [loading, setLoading] = useState(true);

  const fetchSettings = useCallback(async () => {
    try {
      const data = await api.settings.get();
      if (data) {
        setSettings(normalizeSettings(data));
      }
    } catch (err) {
      console.warn('Could not load site settings from API, using defaults:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Apply dynamic favicon from Admin branding settings whenever updated
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rawFavicon = (settings?.faviconUrl || '').trim();
    const resolvedFavicon = rawFavicon ? resolveBackendUrl(rawFavicon) : '/favicon.png';
    const resolvedApple = rawFavicon ? resolveBackendUrl(rawFavicon) : '/apple-touch-icon.png';

    const iconLink = document.head.querySelector('link[rel="icon"]');
    if (iconLink) {
      iconLink.setAttribute('href', resolvedFavicon);
    }
    const appleLink = document.head.querySelector('link[rel="apple-touch-icon"]');
    if (appleLink) {
      appleLink.setAttribute('href', resolvedApple);
    }
  }, [settings?.faviconUrl]);

  const updateSettings = async (newData) => {
    const payload = serializeSettingsPayload(newData);
    const updated = await api.settings.update(payload);
    await fetchSettings();
    return updated;
  };

  const updateHomeContent = async (newHomeContent) => {
    const updated = await api.settings.update({
      homeContentJson: JSON.stringify(newHomeContent),
    });
    await fetchSettings();
    return updated;
  };

  const updateMembershipContent = async (newMembershipContent) => {
    const updated = await api.settings.update({
      membershipContentJson: JSON.stringify(newMembershipContent),
    });
    await fetchSettings();
    return updated;
  };

  const updateAchievementRewards = async (newRewards) => {
    const updated = await api.settings.update({
      achievementRewardsJson: JSON.stringify(newRewards),
    });
    await fetchSettings();
    return updated;
  };

  const updatePartners = async (newPartners) => {
    const updated = await api.settings.update({
      partnersJson: JSON.stringify(newPartners),
    });
    await fetchSettings();
    return updated;
  };

  const updateBlogPosts = async (newBlogPosts) => {
    const updated = await api.settings.update({
      blogPostsJson: JSON.stringify(newBlogPosts),
    });
    await fetchSettings();
    return updated;
  };

  const updateInstructorGuide = async (newGuide) => {
    const updated = await api.settings.update({
      instructorGuideJson: JSON.stringify(newGuide),
    });
    await fetchSettings();
    return updated;
  };

  const updateUnarHireLanding = async (newContent) => {
    const updated = await api.settings.update({
      unarHireLandingJson: JSON.stringify(newContent),
    });
    await fetchSettings();
    return updated;
  };

  const updateBusinessContent = async (newContent) => {
    const updated = await api.settings.update({
      businessContentJson: JSON.stringify(newContent),
    });
    await fetchSettings();
    return updated;
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        refreshSettings: fetchSettings,
        updateSettings,
        updateHomeContent,
        updateMembershipContent,
        updateAchievementRewards,
        updatePartners,
        updateBlogPosts,
        updateInstructorGuide,
        updateUnarHireLanding,
        updateBusinessContent,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
