import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(authService.getToken());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [apiConnected, setApiConnected] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function initializeAuth() {
      setIsLoading(true);
      setError(null);

      const isHealthy = await authService.checkApiHealth();
      if (isMounted) {
        setApiConnected(isHealthy);
      }

      const existingToken = authService.getToken();
      if (existingToken) {
        try {
          const currentUser = await authService.getCurrentUser();
          if (isMounted && currentUser) {
            setUser(currentUser);
            setToken(existingToken);
          }
        } catch {
          if (isMounted) {
            setUser(null);
            setToken(null);
            authService.removeToken();
          }
        }
      }

      if (isMounted) {
        setIsLoading(false);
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
      setToken(data.token);
      setPendingVerification(null);
      setIsLoading(false);
      return data;
    } catch (err) {
      if (err.code === 'ACCOUNT_PENDING_VERIFICATION') {
        setPendingVerification({
          email: err.details?.email || (identifier.includes('@') ? identifier : undefined),
          mobileNumber: !identifier.includes('@') ? identifier : undefined,
          channel: identifier.includes('@') ? 'email' : 'mobile',
        });
      }
      setError(err.message || 'Login failed');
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
        setToken(data.token);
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
      setToken(data.token);
      setPendingVerification(null);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'OTP verification failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const resendOtp = useCallback(async (payload) => {
    setError(null);
    const data = await authService.resendOtp(payload);
    setPendingVerification((prev) => ({
      ...(prev || {}),
      channel: data.verification.channel,
      maskedTarget: data.verification.maskedTarget,
      expiresAt: data.verification.expiresAt,
      devOtp: data.verification.devOtp,
    }));
    return data;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setToken(null);
    setError(null);
  }, []);

  const logoutAll = useCallback(async () => {
    await authService.logoutAll();
    setUser(null);
    setToken(null);
    setError(null);
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await authService.updateProfile(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const value = {
    user,
    token,
    isAuthenticated: !!user,
    isLoading,
    error,
    apiConnected,
    pendingVerification,
    setPendingVerification,
    login,
    registerArchitect,
    authenticateIdpArchitect,
    verifyOtp,
    resendOtp,
    logout,
    logoutAll,
    updateProfile,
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
