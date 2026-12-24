import { request } from './httpClient';

const notifyAuthChanged = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('unarai-auth-changed'));
  }
};

export const authApi = {
  async login(email, password, extra = {}) {
    const inviteToken = extra?.inviteToken?.trim() || undefined;
    const result = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        ...(inviteToken ? { inviteToken } : {}),
      }),
    });
    if (result.token) {
      localStorage.setItem('unarai_token', result.token);
      localStorage.setItem('unarai_user', JSON.stringify(result.user));
      notifyAuthChanged();
    }
    return result;
  },

  async register(fullName, email, password, role = 'Student', extra = {}) {
    const roleEnum = role === 'Instructor' || role === 1 ? 1 : 0;
    const inviteToken = extra?.inviteToken?.trim() || undefined;
    const referralCode = extra?.referralCode?.trim() || undefined;
    const result = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName,
        email,
        password,
        role: roleEnum,
        headline: extra?.headline,
        bio: extra?.bio,
        education: extra?.education,
        experience: extra?.experience,
        website: extra?.website,
        avatarUrl: extra?.avatarUrl,
        ...(inviteToken ? { inviteToken } : {}),
        ...(referralCode ? { referralCode } : {}),
      }),
    });
    if (result.token) {
      localStorage.setItem('unarai_token', result.token);
      localStorage.setItem('unarai_user', JSON.stringify(result.user));
      notifyAuthChanged();
    }
    return result;
  },

  async googleLogin({ idToken, role = 'Student', headline, education, experience, inviteToken, referralCode } = {}) {
    const roleEnum = role === 'Instructor' || role === 1 ? 1 : 0;
    const cleanInviteToken = inviteToken?.trim() || undefined;
    const cleanReferralCode = referralCode?.trim() || undefined;
    const result = await request('/auth/google', {
      method: 'POST',
      body: JSON.stringify({
        idToken,
        role: roleEnum,
        headline,
        education,
        experience,
        ...(cleanInviteToken ? { inviteToken: cleanInviteToken } : {}),
        ...(cleanReferralCode ? { referralCode: cleanReferralCode } : {}),
      }),
    });
    if (result.token) {
      localStorage.setItem('unarai_token', result.token);
      localStorage.setItem('unarai_user', JSON.stringify(result.user));
      notifyAuthChanged();
    }
    return result;
  },

  async verifyTwoFactorLogin({ twoFactorToken, code, inviteToken } = {}) {
    const cleanInvite = inviteToken?.trim() || undefined;
    const result = await request('/auth/2fa/verify-login', {
      method: 'POST',
      body: JSON.stringify({
        twoFactorToken,
        code,
        ...(cleanInvite ? { inviteToken: cleanInvite } : {}),
      }),
    });
    if (result.token) {
      localStorage.setItem('unarai_token', result.token);
      localStorage.setItem('unarai_user', JSON.stringify(result.user));
      notifyAuthChanged();
    }
    return result;
  },

  async restoreAccount({ restoreToken, inviteToken } = {}) {
    const cleanInvite = inviteToken?.trim() || undefined;
    const result = await request('/auth/restore-account', {
      method: 'POST',
      body: JSON.stringify({
        restoreToken,
        ...(cleanInvite ? { inviteToken: cleanInvite } : {}),
      }),
    });
    if (result.token) {
      localStorage.setItem('unarai_token', result.token);
      localStorage.setItem('unarai_user', JSON.stringify(result.user));
      notifyAuthChanged();
    }
    return result;
  },

  async setupTwoFactor() {
    return await request('/auth/2fa/setup', { method: 'POST' });
  },

  async confirmTwoFactor(code) {
    return await request('/auth/2fa/confirm', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  async disableTwoFactor({ password, code }) {
    return await request('/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({
        ...(password ? { password } : {}),
        code,
      }),
    });
  },

  async regenerateRecoveryCodes(code) {
    return await request('/auth/2fa/recovery-codes', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  async getAuthConfig() {
    try {
      const config = await request('/auth/config');
      const localOverride = localStorage.getItem('unarai_google_client_id');
      if (localOverride) {
        config.googleClientId = localOverride;
        config.isGoogleAuthEnabled = true;
      }
      return config;
    } catch (e) {
      const localOverride = localStorage.getItem('unarai_google_client_id');
      return {
        googleClientId: localOverride || '',
        isGoogleAuthEnabled: Boolean(localOverride)
      };
    }
  },

  setLocalGoogleClientId(clientId) {
    if (clientId) {
      localStorage.setItem('unarai_google_client_id', clientId.trim());
    } else {
      localStorage.removeItem('unarai_google_client_id');
    }
  },

  logout() {
    localStorage.removeItem('unarai_token');
    localStorage.removeItem('unarai_user');
    notifyAuthChanged();
    request('/auth/logout', { method: 'POST' }).catch(() => {});
  },

  getCurrentUser() {
    const userStr = localStorage.getItem('unarai_user');
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  getToken() {
    return localStorage.getItem('unarai_token');
  },

  async forgotPassword(email) {
    return request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(token, newPassword) {
    return request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  },

  async verifyEmail(token) {
    const result = await request('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
    if (result?.token) {
      localStorage.setItem('unarai_token', result.token);
      localStorage.setItem('unarai_user', JSON.stringify(result.user));
      notifyAuthChanged();
    }
    return result;
  },

  async resendVerification(email) {
    return request('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async validateReferralCode(code) {
    if (!code || !String(code).trim()) return { valid: false, code: '' };
    return request(`/auth/referral/${encodeURIComponent(String(code).trim())}`);
  },
};

export const usersApi = {
  async getProfile() {
    return request('/users/profile');
  },
  async updateProfile(profileData) {
    const data = await request('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
    if (data?.newToken) {
      localStorage.setItem('unarai_token', data.newToken);
    }
    if (data && data.id) {
      const { newToken, ...cleanProfile } = data;
      localStorage.setItem('unarai_user', JSON.stringify(cleanProfile));
      notifyAuthChanged();
    }
    return data;
  },
  async saveOnboarding(onboardingData) {
    const data = await request('/users/me/onboarding', {
      method: 'PUT',
      body: JSON.stringify(onboardingData),
    });
    if (data && data.id) {
      localStorage.setItem('unarai_user', JSON.stringify(data));
      notifyAuthChanged();
    }
    return data;
  },
  async uploadAvatar(file) {
    const formData = new FormData();
    formData.append('file', file);
    const data = await request('/users/avatar', {
      method: 'POST',
      body: formData,
    });
    if (data && data.id) {
      localStorage.setItem('unarai_user', JSON.stringify(data));
      notifyAuthChanged();
    }
    return data;
  },
  async getInstructorProfile(idOrName) {
    return request(`/users/instructors/${encodeURIComponent(idOrName)}`);
  },
  async getDevices() {
    return request('/users/devices');
  },
  async revokeDevice(deviceRecordId) {
    return request(`/users/devices/${encodeURIComponent(deviceRecordId)}`, {
      method: 'DELETE',
    });
  },
  async logoutAll() {
    const res = await request('/users/logout-all', {
      method: 'POST',
    });
    if (res?.newToken) {
      localStorage.setItem('unarai_token', res.newToken);
    }
    return res;
  },
  async exportData() {
    return request('/users/export-data');
  },
  async deleteAccount({ confirmEmail, currentPassword, reason } = {}) {
    return request('/users/account', {
      method: 'DELETE',
      body: JSON.stringify({ confirmEmail, currentPassword, reason }),
    });
  },
};
