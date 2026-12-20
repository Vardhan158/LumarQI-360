import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState(null);
  const [errorSource, setErrorSource] = useState(null);
  const [apiConnected, setApiConnected] = useState(false);

  // Check backend server connection and existing session cookie on mount
  useEffect(() => {
    let isMounted = true;

    async function initializeAuth() {
      setError(null);
      setErrorSource(null);

      try {
        const [healthResult, userResult] = await Promise.allSettled([
          authService.checkApiHealth(),
          authService.getCurrentUser(),
        ]);

        if (isMounted) {
          const isHealthy = healthResult.status === 'fulfilled' ? healthResult.value : false;
          setApiConnected(isHealthy);

          if (userResult.status === 'fulfilled' && userResult.value) {
            setUser(userResult.value);
          } else {
            setUser(null);
            authService.clearCsrfToken();
          }
        }
      } catch {
        if (isMounted) {
          setUser(null);
          authService.clearCsrfToken();
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    }

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (email, password, keepSignedIn = false) => {
    setIsLoading(true);
    setError(null);
    setErrorSource(null);
    try {
      const data = await authService.login(email, password, keepSignedIn);
      setUser(data.user);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Login failed');
      setErrorSource('login');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const register = useCallback(async (name, email, phone, password, role) => {
    setIsLoading(true);
    setError(null);
    setErrorSource(null);
    try {
      const data = await authService.register(name, email, phone, password, role);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Registration failed');
      setErrorSource('register');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const verifyAccount = useCallback(async (email, otpCode, newPassword) => {
    setIsLoading(true);
    setError(null);
    setErrorSource(null);
    try {
      const data = await authService.verifyAccount(email, otpCode, newPassword);
      if (data.user) {
        setUser(data.user);
      }
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Verification failed');
      setErrorSource('verifyAccount');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const resendOtp = useCallback(async (email) => {
    setIsLoading(true);
    setError(null);
    setErrorSource(null);
    try {
      const data = await authService.resendOtp(email);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Resend OTP failed');
      setErrorSource('resendOtp');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const forgotPassword = useCallback(async (email) => {
    setIsLoading(true);
    setError(null);
    setErrorSource(null);
    try {
      const data = await authService.forgotPassword(email);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Forgot password request failed');
      setErrorSource('forgotPassword');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const resetPassword = useCallback(async (email, otpCode, newPassword) => {
    setIsLoading(true);
    setError(null);
    setErrorSource(null);
    try {
      const data = await authService.resetPassword(email, otpCode, newPassword);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Password reset failed');
      setErrorSource('resetPassword');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setError(null);
    setErrorSource(null);
  }, []);

  const updateProfile = useCallback(async (name, phone) => {
    setIsLoading(true);
    setError(null);
    setErrorSource(null);
    try {
      const data = await authService.updateProfile(name, phone);
      setUser(data.user);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Profile update failed');
      setErrorSource('updateProfile');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    setErrorSource(null);
  }, []);

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    isInitializing,
    error,
    errorSource,
    apiConnected,
    login,
    register,
    verifyAccount,
    resendOtp,
    forgotPassword,
    resetPassword,
    updateProfile,
    logout,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
