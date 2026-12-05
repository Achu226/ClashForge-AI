import { createContext, useContext } from 'react';
import type { AuthProvidersStatus, LoginPayload, SignupPayload, UserPublic } from '../types/auth';

export interface AuthContextValue {
  user: UserPublic | null;
  loading: boolean;
  providers: AuthProvidersStatus;
  isAuthenticated: boolean;
  isDemo: boolean;
  login: (payload: LoginPayload) => Promise<UserPublic>;
  signup: (payload: SignupPayload) => Promise<UserPublic>;
  loginDemo: () => Promise<UserPublic>;
  loginGoogle: (credential: string) => Promise<UserPublic>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
