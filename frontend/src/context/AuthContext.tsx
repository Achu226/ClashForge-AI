import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AuthContext } from './authStore';
import {
  clearStoredToken,
  demoLoginUser,
  fetchAuthProviders,
  fetchCurrentUser,
  getStoredToken,
  googleLoginUser,
  loginUser,
  logoutUser,
  setStoredToken,
  signupUser,
} from '../services/authApi';
import type { AuthProvidersStatus, LoginPayload, SignupPayload, UserPublic } from '../types/auth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [providers, setProviders] = useState<AuthProvidersStatus>({
    google_enabled: false,
    google_client_id: null,
    smtp_configured: false,
  });

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const prov = await fetchAuthProviders();
        if (active) setProviders(prov);
      } catch {
        // fallback defaults
      }

      const token = getStoredToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }

      try {
        const me = await fetchCurrentUser();
        if (active) setUser(me);
      } catch {
        clearStoredToken();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<UserPublic> => {
    const res = await loginUser(payload);
    setStoredToken(res.access_token, payload.remember_me);
    setUser(res.user);
    return res.user;
  }, []);

  const signup = useCallback(async (payload: SignupPayload): Promise<UserPublic> => {
    const res = await signupUser(payload);
    setStoredToken(res.access_token, true);
    setUser(res.user);
    return res.user;
  }, []);

  const loginDemo = useCallback(async (): Promise<UserPublic> => {
    const res = await demoLoginUser();
    setStoredToken(res.access_token, true);
    setUser(res.user);
    return res.user;
  }, []);

  const loginGoogle = useCallback(async (credential: string): Promise<UserPublic> => {
    const res = await googleLoginUser(credential);
    setStoredToken(res.access_token, true);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    await logoutUser();
    clearStoredToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        providers,
        isAuthenticated: user !== null,
        isDemo: Boolean(user?.is_demo),
        login,
        signup,
        loginDemo,
        loginGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
