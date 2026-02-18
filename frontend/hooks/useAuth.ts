'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';

interface User {
  userId: number;
  username: string;
  role: string;
}

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('bridge_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api.getMe()
      .then((data) => {
        setUser(data as User);
      })
      .catch(() => {
        localStorage.removeItem('bridge_token');
        localStorage.removeItem('bridge_user');
      })
      .finally(() => setLoading(false));
  }, []);

  const login = (token: string, userData: User) => {
    localStorage.setItem('bridge_token', token);
    localStorage.setItem('bridge_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('bridge_token');
    localStorage.removeItem('bridge_user');
    setUser(null);
    window.location.href = '/auth/login';
  };

  return { user, loading, login, logout };
};
