import {
  API_BASE_URL,
  apiFetch,
  clearCsrfToken,
  parseApiResponse,
} from './httpClient';

export const authService = {
  getToken() {
    return null;
  },

  clearCsrfToken() {
    clearCsrfToken();
  },

  async registerArchitect(payload) {
    const response = await apiFetch('/auth/architect/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to register architect account.');
  },

  async register(name, email, phone, password, role = 'client') {
    const registrationPath = role === 'client' ? '/auth/register/customer' : '/auth/register';
    const response = await apiFetch(registrationPath, {
      method: 'POST',
      body: JSON.stringify({ name, email, phone, mobileNumber: phone, password, role }),
    });
    return parseApiResponse(response, 'Failed to create account.');
  },

  async authenticateIdpArchitect(payload) {
    const response = await apiFetch('/auth/idp/architect', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Identity provider authentication failed.');
  },

  async verifyOtp(payload) {
    const response = await apiFetch('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'OTP verification failed.');
  },

  async verifyAccount(email, otpCode) {
    const response = await apiFetch('/auth/verify-account', {
      method: 'POST',
      body: JSON.stringify({ email, otpCode, channel: 'email' }),
    });
    return parseApiResponse(response, 'Failed to verify account.');
  },

  async resendOtp(payloadOrEmail) {
    const body =
      typeof payloadOrEmail === 'string'
        ? { email: payloadOrEmail, channel: 'email' }
        : payloadOrEmail;
    const response = await apiFetch('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return parseApiResponse(response, 'Failed to resend OTP.');
  },

  async login(identifier, password) {
    const response = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    return parseApiResponse(
      response,
      'Failed to sign in. Please check your credentials.'
    );
  },

  async logout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      clearCsrfToken();
    }
  },

  async logoutAll() {
    try {
      const response = await apiFetch('/auth/logout-all', { method: 'POST' });
      await parseApiResponse(response, 'Failed to revoke all sessions.');
    } finally {
      clearCsrfToken();
    }
  },

  async forgotPassword(identifier, channel) {
    const payload =
      channel !== undefined
        ? { identifier, channel }
        : { identifier, email: identifier, channel: 'email' };
    const response = await apiFetch('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to request password recovery.');
  },

  async resetPassword(payloadOrEmail, otpCode, newPassword) {
    const payload =
      typeof payloadOrEmail === 'object' && payloadOrEmail !== null
        ? payloadOrEmail
        : {
            identifier: payloadOrEmail,
            email: payloadOrEmail,
            channel: 'email',
            otpCode,
            newPassword,
            confirmPassword: newPassword,
          };
    const response = await apiFetch('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to reset password.');
  },

  async changePassword(payload) {
    const response = await apiFetch('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await parseApiResponse(response, 'Failed to change password.');
    clearCsrfToken();
    return data;
  },

  async getCurrentUser() {
    const response = await apiFetch('/auth/me', { method: 'GET' });
    if (response.status === 401) {
      clearCsrfToken();
      return null;
    }
    const data = await parseApiResponse(response, 'Session expired. Please sign in again.');
    return data.user;
  },

  async updateProfile(payloadOrName, phone) {
    if (typeof payloadOrName === 'object' && payloadOrName !== null) {
      const response = await apiFetch('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(payloadOrName),
      });
      return parseApiResponse(response, 'Failed to update profile.');
    }
    const response = await apiFetch('/auth/me', {
      method: 'PUT',
      body: JSON.stringify({ name: payloadOrName, phone }),
    });
    return parseApiResponse(response, 'Failed to update profile.');
  },

  async verifyPhoneUpdate(otp) {
    const response = await apiFetch('/auth/verify-phone-update', {
      method: 'POST',
      body: JSON.stringify({ otp }),
    });
    return parseApiResponse(response, 'Failed to verify mobile number.');
  },

  async getSessions() {
    const response = await apiFetch('/auth/sessions', { method: 'GET' });
    return parseApiResponse(response, 'Failed to fetch active sessions.');
  },

  async adminListUsers(filters = {}) {
    const params = new URLSearchParams();
    if (filters.role) params.set('role', filters.role);
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/auth/admin/users${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load accounts.');
  },

  async adminUpdateUserStatus(userId, status, reason) {
    const response = await apiFetch(`/auth/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    return parseApiResponse(response, 'Failed to update account status.');
  },

  async adminAssignRole(userId, role) {
    const response = await apiFetch(`/auth/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    return parseApiResponse(response, 'Failed to assign role.');
  },

  async checkApiHealth() {
    try {
      const response = await fetch(`${API_BASE_URL.replace('/api/v1', '')}/health/live`, {
        credentials: 'include',
      });
      return response.ok;
    } catch {
      return false;
    }
  },
};
