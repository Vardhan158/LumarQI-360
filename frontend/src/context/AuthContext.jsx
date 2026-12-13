import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [apiConnected, setApiConnected] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function initializeAuth() {
      setIsLoading(true);
      setError(null);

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
          setIsLoading(false);
        }
      }
    }

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (identifier, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.login(identifier, password);
      setUser(data.user);
      setPendingVerification(null);
      setIsLoading(false);
      return data;
    } catch (err) {
      if (err.code === 'ACCOUNT_PENDING_VERIFICATION') {
        const isEmail = typeof identifier === 'string' && identifier.includes('@');
        setPendingVerification({
          email: err.details?.email || (isEmail ? identifier : undefined),
          mobileNumber: !isEmail ? identifier : undefined,
          channel: isEmail ? 'email' : 'mobile',
        });
      }
      setError(err.message || 'Login failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const register = useCallback(async (name, email, phone, password, role = 'client') => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.register(name, email, phone, password, role);
      if (data.verification) {
        setPendingVerification({
          email: data.user?.email || email,
          mobileNumber: data.user?.mobileNumber || phone,
          channel: data.verification.channel,
          maskedTarget: data.verification.maskedTarget,
          expiresAt: data.verification.expiresAt,
          devOtp: data.verification.devOtp,
        });
      }
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Registration failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const registerArchitect = useCallback(async (payload) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.registerArchitect(payload);
      setPendingVerification({
        email: data.user.email,
        mobileNumber: data.user.mobileNumber,
        channel: data.verification.channel,
        maskedTarget: data.verification.maskedTarget,
        expiresAt: data.verification.expiresAt,
        devOtp: data.verification.devOtp,
      });
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Registration failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const authenticateIdpArchitect = useCallback(async (payload) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.authenticateIdpArchitect(payload);
      if (data.requiresVerification) {
        setPendingVerification({
          email: data.user.email,
          mobileNumber: data.user.mobileNumber,
          channel: data.verification.channel,
          maskedTarget: data.verification.maskedTarget,
          expiresAt: data.verification.expiresAt,
          devOtp: data.verification.devOtp,
        });
      } else {
        setUser(data.user);
        setPendingVerification(null);
      }
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Identity provider sign-in failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const verifyOtp = useCallback(async (payload) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.verifyOtp(payload);
      setUser(data.user);
      setPendingVerification(null);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'OTP verification failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const verifyAccount = useCallback(async (email, otpCode) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.verifyAccount(email, otpCode);
      if (data.user) {
        setUser(data.user);
      }
      setPendingVerification(null);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Verification failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const resendOtp = useCallback(async (payloadOrEmail) => {
    setError(null);
    const data = await authService.resendOtp(payloadOrEmail);
    if (data.verification) {
      setPendingVerification((prev) => ({
        ...(prev || {}),
        channel: data.verification.channel,
        maskedTarget: data.verification.maskedTarget,
        expiresAt: data.verification.expiresAt,
        devOtp: data.verification.devOtp,
      }));
    }
    return data;
  }, []);

  const forgotPassword = useCallback(async (identifier, channel) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.forgotPassword(identifier, channel);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Forgot password request failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const resetPassword = useCallback(async (payloadOrEmail, otpCode, newPassword) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.resetPassword(payloadOrEmail, otpCode, newPassword);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Password reset failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setError(null);
  }, []);

  const logoutAll = useCallback(async () => {
    await authService.logoutAll();
    setUser(null);
    setError(null);
  }, []);

  const updateProfile = useCallback(async (payloadOrName, phone) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.updateProfile(payloadOrName, phone);
      setUser(data.user);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Profile update failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    error,
    apiConnected,
    pendingVerification,
    setPendingVerification,
    login,
    register,
    registerArchitect,
    authenticateIdpArchitect,
    verifyOtp,
    verifyAccount,
    resendOtp,
    forgotPassword,
    resetPassword,
    updateProfile,
    logout,
    logoutAll,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
