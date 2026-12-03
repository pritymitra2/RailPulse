import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [language, setLanguage] = useState(() => localStorage.getItem('railpulse_lang') || 'en');
  const [largeText, setLargeText] = useState(() => localStorage.getItem('railpulse_large_text') === 'true');

  useEffect(() => {
    document.documentElement.classList.toggle('large-text-mode', largeText);
    localStorage.setItem('railpulse_large_text', String(largeText));
  }, [largeText]);

  useEffect(() => {
    localStorage.setItem('railpulse_lang', language);
  }, [language]);

  const refreshUnreadCount = useCallback(async () => {
    if (!getStoredToken()) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await apiRequest('/notifications');
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore background poll errors
    }
  }, []);

  const loadUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
      if (data.user?.preferred_language) {
        setLanguage(data.user.preferred_language);
      }
      await refreshUnreadCount();
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setStoredToken(data.token);
    setUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setStoredToken(data.token);
    setUser(data.user);
    setUnreadCount(0);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // stateless fallback
    }
    setStoredToken(null);
    setUser(null);
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        refreshUnreadCount,
        login,
        register,
        logout,
        language,
        setLanguage,
        largeText,
        setLargeText
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
