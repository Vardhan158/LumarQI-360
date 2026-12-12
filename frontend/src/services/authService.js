const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

let memoryCsrfToken = null;

function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return memoryCsrfToken || '';
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : memoryCsrfToken || '';
}

export const authService = {
  getToken() {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('auth_token');
  },

  setCsrfToken(token) {
    memoryCsrfToken = token;
  },

  clearCsrfToken() {
    memoryCsrfToken = null;
  },

  async login(email, password) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to sign in. Please check your credentials.');
    }

    if (data.token && typeof window !== 'undefined') {
      localStorage.setItem('auth_token', data.token);
    }

    if (data.csrfToken) {
      this.setCsrfToken(data.csrfToken);
    }

    return data;
  },

  async logout() {
    const token = this.getToken();
    const csrfToken = getCsrfTokenFromCookie();
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
      });
    } catch {
      // Ignore network errors during sign out
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
      }
      this.clearCsrfToken();
    }
  },

  async register(name, email, phone, password, role = 'client') {
    const csrfToken = getCsrfTokenFromCookie();
    const registrationPath = role === 'client' ? '/auth/register/customer' : '/auth/register';
    const response = await fetch(`${API_BASE_URL}${registrationPath}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: JSON.stringify({ name, email, phone, password, role }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to create account.');
    }

    return data;
  },

  async verifyAccount(email, otpCode) {
    const csrfToken = getCsrfTokenFromCookie();
    const response = await fetch(`${API_BASE_URL}/auth/verify-account`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: JSON.stringify({ email, otpCode }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to verify account.');
    }

    return data;
  },

  async resendOtp(email) {
    const csrfToken = getCsrfTokenFromCookie();
    const response = await fetch(`${API_BASE_URL}/auth/resend-otp`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: JSON.stringify({ email }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to resend OTP.');
    }

    return data;
  },

  async forgotPassword(email) {
    const csrfToken = getCsrfTokenFromCookie();
    const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: JSON.stringify({ email }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to request password reset.');
    }

    return data;
  },

  async resetPassword(email, otpCode, newPassword) {
    const csrfToken = getCsrfTokenFromCookie();
    const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: JSON.stringify({ email, otpCode, newPassword }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to reset password.');
    }

    return data;
  },

  async getCurrentUser() {
    const token = this.getToken();
    const hasCookie = typeof document !== 'undefined' && document.cookie.includes('auth_token');
    if (!token && !hasCookie) {
      return null;
    }

    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    const data = await response.json();

    if (!response.ok) {
      this.clearCsrfToken();
      if (typeof window !== 'undefined') localStorage.removeItem('auth_token');
      throw new Error(data.error || 'Session expired. Please sign in again.');
    }

    return data.user;
  },

  async updateProfile(name, phone) {
    const token = this.getToken();
    const csrfToken = getCsrfTokenFromCookie();
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: JSON.stringify({ name, phone }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to update profile.');
    }

    return data;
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
