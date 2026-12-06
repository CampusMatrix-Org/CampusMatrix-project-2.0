/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (!token) return null;
    try {
      const cached = localStorage.getItem('cm_user_cache') || sessionStorage.getItem('cm_user_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const cacheUser = (userData) => {
    try {
      const serialized = JSON.stringify(userData);
      if (localStorage.getItem('token')) {
        localStorage.setItem('cm_user_cache', serialized);
      } else if (sessionStorage.getItem('token')) {
        sessionStorage.setItem('cm_user_cache', serialized);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const clearAuthStorage = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('cm_user_cache');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('role');
    sessionStorage.removeItem('cm_user_cache');
  };

  const fetchUser = async () => {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (!token) {
      clearAuthStorage();
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const response = await api.get('/auth/me');
      if (response.data.success) {
        setUser(response.data.data);
        cacheUser(response.data.data);
      }
    } catch (err) {
      const status = err.response?.status;
      console.warn('Could not fetch logged in user.', err);
      // Log out on explicit invalid/expired token (401) or a revoked account
      // (403 from /auth/me means suspended or admin approval revoked). Preserve
      // the session on transient 429/5xx/network errors.
      if (status === 401 || status === 403) {
        clearAuthStorage();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The API layer clears storage when a token is rejected or the account is
  // revoked. Mirror that in React state so ProtectedRoute redirects promptly.
  useEffect(() => {
    const handleAuthExpired = () => {
      clearAuthStorage();
      setUser(null);
    };
    window.addEventListener('cm:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('cm:auth-expired', handleAuthExpired);
  }, []);

  const login = async (token, role, rememberMe) => {
    clearAuthStorage();

    if (rememberMe) {
      localStorage.setItem('token', token);
      if (role) localStorage.setItem('role', role);
    } else {
      sessionStorage.setItem('token', token);
      if (role) sessionStorage.setItem('role', role);
    }
    await fetchUser();
  };

  const logout = () => {
    clearAuthStorage();
    setUser(null);
  };

  const updateUser = (data) => {
    setUser(prev => {
      const updated = { ...prev, ...data };
      cacheUser(updated);
      return updated;
    });
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, logout, login, refreshUser: fetchUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};
