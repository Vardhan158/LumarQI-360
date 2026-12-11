const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

const TOKEN_KEY = 'build360_auth_token';

async function parseResponse(response, fallbackMessage) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || fallbackMessage);
    err.code = data.code;
    err.status = response.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

function authHeaders() {
  const token = localStorage.getItem(TOKEN_KEY);
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const authService = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  setToken(token) {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  },

  removeToken() {
    localStorage.removeItem(TOKEN_KEY);
  },

  async registerArchitect(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/architect/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Failed to register architect account.');
  },

  async authenticateIdpArchitect(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/idp/architect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseResponse(response, 'Identity provider authentication failed.');
    if (data.token) {
      this.setToken(data.token);
    }
    return data;
  },

  async verifyOtp(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseResponse(response, 'OTP verification failed.');
    if (data.token) {
      this.setToken(data.token);
    }
    return data;
  },

  async resendOtp(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/resend-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Failed to resend OTP.');
  },

  async login(identifier, password) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await parseResponse(
      response,
      'Failed to sign in. Please check your credentials.'
    );
    if (data.token) {
      this.setToken(data.token);
    }
    return data;
  },

  async logout() {
    const token = this.getToken();
    try {
      if (token) {
        await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: authHeaders(),
        });
      }
    } finally {
      this.removeToken();
    }
  },

  async logoutAll() {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/logout-all`, {
        method: 'POST',
        headers: authHeaders(),
      });
      await parseResponse(response, 'Failed to revoke all sessions.');
    } finally {
      this.removeToken();
    }
  },

  async forgotPassword(identifier, channel) {
    const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, channel }),
    });
    return parseResponse(response, 'Failed to request password recovery.');
  },

  async resetPassword(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Failed to reset password.');
  },

  async changePassword(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Failed to change password.');
  },

  async getCurrentUser() {
    const token = this.getToken();
    if (!token) return null;

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      headers: authHeaders(),
    });

    try {
      const data = await parseResponse(response, 'Session expired. Please sign in again.');
      return data.user;
    } catch (err) {
      this.removeToken();
      throw err;
    }
  },

  async updateProfile(payload) {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Failed to update profile.');
  },

  async getSessions() {
    const response = await fetch(`${API_BASE_URL}/auth/sessions`, {
      method: 'GET',
      headers: authHeaders(),
    });
    return parseResponse(response, 'Failed to fetch active sessions.');
  },

  async adminListUsers(filters = {}) {
    const params = new URLSearchParams();
    if (filters.role) params.set('role', filters.role);
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${API_BASE_URL}/auth/admin/users${qs}`, {
      method: 'GET',
      headers: authHeaders(),
    });
    return parseResponse(response, 'Failed to load accounts.');
  },

  async adminUpdateUserStatus(userId, status, reason) {
    const response = await fetch(`${API_BASE_URL}/auth/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status, reason }),
    });
    return parseResponse(response, 'Failed to update account status.');
  },

  async adminAssignRole(userId, role) {
    const response = await fetch(`${API_BASE_URL}/auth/admin/users/${userId}/role`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ role }),
    });
    return parseResponse(response, 'Failed to assign role.');
  },

  async checkApiHealth() {
    try {
      const response = await fetch(`${API_BASE_URL.replace('/api/v1', '')}/health/live`);
      return response.ok;
    } catch {
      return false;
    }
  },
};
