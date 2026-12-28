import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, LoginCredentials } from '../domain/entities/Auth';
import { ApiAuthRepository } from '../infrastructure/repositories/ApiAuthRepository';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const authRepo = new ApiAuthRepository();
const ADMIN_USER_ID = 'user-admin-hhh';
const ADMIN_TOKEN_KEY = 'mindphoenix_admin_token';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem(ADMIN_TOKEN_KEY));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      const savedToken = localStorage.getItem(ADMIN_TOKEN_KEY);
      if (!savedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const me = await authRepo.getMe();
        setUser(me);
      } catch {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        setToken(null);
      } finally {
        setIsLoading(false);
      }
    }

    loadUser();
  }, []);

  const login = async (credentials: LoginCredentials) => {
    const res = await authRepo.login(credentials);
    // Student accounts share this login API but must not enter the dashboard.
    if (res.user.id !== ADMIN_USER_ID) {
      throw new Error('Invalid email or password.');
    }
    localStorage.setItem(ADMIN_TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      await authRepo.logout();
    } finally {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      setToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
