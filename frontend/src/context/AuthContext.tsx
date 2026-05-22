import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';
import API from '../services/api';

interface AuthContextType {
  isAuthenticated: boolean;
  login: (accessToken: string, refreshToken?: string) => void;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (token) {
      setIsAuthenticated(true);
    }
    setLoading(false);
  }, []);

  const login = (accessToken: string, refreshToken?: string) => {
    localStorage.setItem('admin_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('refresh_token', refreshToken);
    }
    setIsAuthenticated(true);
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    try {
      await API.post('/auth/logout');
    } catch (_error) {
      // ignore errors during logout, clear tokens anyway
    }

    if (refreshToken) {
      try {
        await axios.post(
          `${API.defaults.baseURL}/auth/logout-refresh`,
          null,
          {
            headers: {
              Authorization: `Bearer ${refreshToken}`,
            },
            timeout: 10000,
          }
        );
      } catch (_error) {
        // ignore refresh token revocation errors
      }
    }

    localStorage.removeItem('admin_token');
    localStorage.removeItem('refresh_token');
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return context;
};