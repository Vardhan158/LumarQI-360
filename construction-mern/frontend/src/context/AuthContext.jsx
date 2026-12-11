import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(authService.getToken());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [apiConnected, setApiConnected] = useState(false);

  // Check backend server connection and existing token on mount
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
        } catch (err) {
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

  const login = useCallback(async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.login(email, password);
      setUser(data.user);
      setToken(data.token);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Login failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const register = useCallback(async (name, email, password, role) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await authService.register(name, email, password, role);
      setUser(data.user);
      setToken(data.token);
      setIsLoading(false);
      return data;
    } catch (err) {
      setError(err.message || 'Registration failed');
      setIsLoading(false);
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    authService.removeToken();
    setUser(null);
    setToken(null);
    setError(null);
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
    login,
    register,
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
