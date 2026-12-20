const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

let memoryCsrfToken = null;

function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return memoryCsrfToken || '';
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : memoryCsrfToken || '';
}

async function safeJsonParse(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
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

  async login(email, password, keepSignedIn = false) {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, keepSignedIn }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error(data.error || 'Invalid email address or password. Please check your credentials and try again.');
      }
      if (response.status === 403) {
        throw new Error(data.error || 'Account is unverified or restricted. Please verify your account using the email code.');
      }
      throw new Error(data.error || data.message || 'Sign in failed. Please check your credentials.');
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
    if (role !== 'client') throw new Error('Professional accounts are created by an authorized administrator.');
    const registrationPath = '/auth/register/customer';
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${registrationPath}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ name, email, phone, password, role }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);

    if (!response.ok) {
      throw new Error(data.error || 'Failed to create account.');
    }

    return data;
  },

  async getVerificationRequirements(email) {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/verification-requirements`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);
    if (!response.ok) throw new Error(data.error || 'Unable to check account requirements.');
    return data;
  },

  async verifyAccount(email, otpCode, newPassword) {
    const csrfToken = getCsrfTokenFromCookie();
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/verify-account`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ email, otpCode, ...(newPassword ? { newPassword } : {}) }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);

    if (!response.ok) {
      throw new Error(data.error || 'Failed to verify account.');
    }

    if (data.token && typeof window !== 'undefined') {
      localStorage.setItem('auth_token', data.token);
    }

    if (data.csrfToken) {
      this.setCsrfToken(data.csrfToken);
    }

    return data;
  },

  async resendOtp(email) {
    const csrfToken = getCsrfTokenFromCookie();
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/resend-otp`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ email }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);

    if (!response.ok) {
      throw new Error(data.error || 'Failed to resend code.');
    }

    return data;
  },

  async forgotPassword(email) {
    const csrfToken = getCsrfTokenFromCookie();
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ email }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);

    if (!response.ok) {
      throw new Error(data.error || 'Failed to request password reset.');
    }

    return data;
  },

  async resetPassword(email, otpCode, newPassword) {
    const csrfToken = getCsrfTokenFromCookie();
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ email, otpCode, newPassword }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);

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

    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch {
      return null;
    }

    const data = await safeJsonParse(response);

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
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ name, phone }),
      });
    } catch (err) {
      if (err.name === 'TypeError' || err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to the authentication server. Please check your network connection.');
      }
      throw err;
    }

    const data = await safeJsonParse(response);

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
