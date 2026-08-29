import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, setAccessToken } from './api';
import { getSocket, disconnectSocket } from './socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
    } catch {
      // No valid access token — if this device was remembered, the
      // refresh cookie can silently mint a new one without a password.
      try {
        const data = await apiRequest('/auth/refresh', { method: 'POST' });
        setAccessToken(data.accessToken);
        setUser(data.user);
      } catch {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshUser();
  }, []);

  // Connect the real-time socket whenever someone's logged in, and tear
  // it down as soon as they're not — so no socket is ever open for a
  // signed-out visitor.
  useEffect(() => {
    if (user) {
      getSocket().connect();
    } else {
      disconnectSocket();
    }
  }, [user]);

  async function logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
