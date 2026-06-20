import { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUser({ id: payload.id, username: payload.username });
      } catch {
        setToken(null);
        localStorage.removeItem('token');
      }
    }
    setLoading(false);
  }, [token]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    localStorage.setItem('avatar', data.user.avatar);
    setToken(data.token);
    setUser(data.user);
  };

  const register = async (username, email, password) => {
    await api.post('/auth/register', { username, email, password });
    await login(email, password);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('avatar');
    setToken(null);
    setUser(null);
  };

  const updateAvatar = (newAvatar) => {
    setUser(prev => ({ ...prev, avatar: newAvatar }));
    localStorage.setItem('avatar', newAvatar);
  };

  // Recuperar avatar del localStorage si no está en el estado
  useEffect(() => {
    if (token && user) {
      const savedAvatar = localStorage.getItem('avatar');
      if (savedAvatar && !user.avatar) {
        setUser(prev => ({ ...prev, avatar: savedAvatar }));
      }
    }
  }, [token, user]);

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading, updateAvatar }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);