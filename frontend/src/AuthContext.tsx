import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';

export type UserRole = 'DONOR' | 'NGO' | 'PICKER' | 'ADMIN';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobile?: string | null;
  role: UserRole;
  profile?: {
    city?: string;
    village?: string;
    pincode?: string;
    latitude?: number | null;
    longitude?: number | null;
    profileImage?: string | null;
    [key: string]: any;
  };
  addresses?: any[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    fullName: string;
    email: string;
    mobile?: string;
    password: string;
    role: UserRole;
    city?: string;
    latitude?: number;
    longitude?: number;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = localStorage.getItem('arpiva_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (identifier: string, password: string) => {
    const res = await api.post('/auth/login', { identifier, password });
    localStorage.setItem('arpiva_access_token', res.data.accessToken);
    localStorage.setItem('arpiva_refresh_token', res.data.refreshToken);
    setUser(res.data.user);
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    mobile?: string;
    password: string;
    role: UserRole;
    city?: string;
    latitude?: number;
    longitude?: number;
  }) => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('arpiva_access_token', res.data.accessToken);
    localStorage.setItem('arpiva_refresh_token', res.data.refreshToken);
    setUser(res.data.user);
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('arpiva_refresh_token');
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // ignore
    }
    localStorage.removeItem('arpiva_access_token');
    localStorage.removeItem('arpiva_refresh_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
