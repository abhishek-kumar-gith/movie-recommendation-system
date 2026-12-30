import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [personalizationVersion, setPersonalizationVersion] = useState(0);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getCurrentUser(controller.signal)
      .then((currentUser) => {
        if (!controller.signal.aborted) {
          setUser(currentUser);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.cause?.response?.status !== 401) {
          setAuthError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  const refreshUser = useCallback(async () => {
    const currentUser = await getCurrentUser();
    setUser(currentUser);
    setAuthError('');
    return currentUser;
  }, []);

  const login = useCallback(async (credentials) => {
    const authenticatedUser = await loginUser(credentials);
    setUser(authenticatedUser);
    setAuthError('');
    setPersonalizationVersion((version) => version + 1);
    return authenticatedUser;
  }, []);

  const register = useCallback(async (details) => {
    const authenticatedUser = await registerUser(details);
    setUser(authenticatedUser);
    setAuthError('');
    setPersonalizationVersion((version) => version + 1);
    return authenticatedUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setAuthError('');
      setPersonalizationVersion((version) => version + 1);
    }
  }, []);

  const invalidatePersonalization = useCallback(() => {
    setPersonalizationVersion((version) => version + 1);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      personalizationVersion,
      login,
      register,
      logout,
      refreshUser,
      invalidatePersonalization,
    }),
    [
      user,
      loading,
      authError,
      personalizationVersion,
      login,
      register,
      logout,
      refreshUser,
      invalidatePersonalization,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
