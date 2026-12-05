import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AuthContext } from './authStore';
import { auth } from '../services/firebase';
import {
  DEMO_USER,
  googleLoginUser,
  isDemoSession,
  loginEnabled,
  loginUser,
  logoutUser,
  setDemoSession,
  signupUser,
  toUserPublic,
} from '../services/authApi';
import type { AuthProvidersStatus, LoginPayload, SignupPayload, UserPublic } from '../types/auth';

// Firebase sends the reset emails itself, so no SMTP setup is needed.
const providers: AuthProvidersStatus = {
  google_enabled: loginEnabled,
  google_client_id: null,
  smtp_configured: loginEnabled,
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(isDemoSession() ? DEMO_USER : null);
  const [loading, setLoading] = useState<boolean>(auth !== null);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u ? toUserPublic(u) : isDemoSession() ? DEMO_USER : null);
      setLoading(false);
    });
  }, []);

  const signedIn = useCallback((u: UserPublic): UserPublic => {
    setDemoSession(false);
    setUser(u);
    return u;
  }, []);

  const login = useCallback(async (p: LoginPayload) => signedIn(await loginUser(p)), [signedIn]);
  const signup = useCallback(async (p: SignupPayload) => signedIn(await signupUser(p)), [signedIn]);
  const loginGoogle = useCallback(async () => signedIn(await googleLoginUser()), [signedIn]);

  // Demo: no account; the laptop's backend serves it as its local user.
  const loginDemo = useCallback(async (): Promise<UserPublic> => {
    setDemoSession(true);
    setUser(DEMO_USER);
    return DEMO_USER;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    await logoutUser();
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
