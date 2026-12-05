import { apiClient, extractApiError } from './apiClient';
import type {
  AuthProvidersStatus,
  AuthResponse,
  LoginPayload,
  SignupPayload,
  UserPublic,
} from '../types/auth';

const TOKEN_STORAGE_KEY = 'clashforge_auth_token';

export function getStoredToken(): string | null {
  try {
    return (
      localStorage.getItem(TOKEN_STORAGE_KEY) ||
      sessionStorage.getItem(TOKEN_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

export function setStoredToken(token: string, persist = true): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    if (persist) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearStoredToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function fetchAuthProviders(): Promise<AuthProvidersStatus> {
  try {
    const { data } = await apiClient.get<AuthProvidersStatus>('/api/v1/auth/providers');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function signupUser(payload: SignupPayload): Promise<AuthResponse> {
  try {
    const { data } = await apiClient.post<AuthResponse>('/api/v1/auth/signup', payload);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  try {
    const { data } = await apiClient.post<AuthResponse>('/api/v1/auth/login', payload);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function demoLoginUser(): Promise<AuthResponse> {
  try {
    const { data } = await apiClient.post<AuthResponse>('/api/v1/auth/demo');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function googleLoginUser(credential: string): Promise<AuthResponse> {
  try {
    const { data } = await apiClient.post<AuthResponse>('/api/v1/auth/google', { credential });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function forgotPassword(email: string): Promise<{ message: string }> {
  try {
    const { data } = await apiClient.post<{ message: string }>('/api/v1/auth/forgot-password', {
      email,
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function resetPassword(token: string, new_password: string): Promise<{ message: string }> {
  try {
    const { data } = await apiClient.post<{ message: string }>('/api/v1/auth/reset-password', {
      token,
      new_password,
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchCurrentUser(): Promise<UserPublic> {
  try {
    const { data } = await apiClient.get<UserPublic>('/api/v1/auth/me');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await apiClient.post('/api/v1/auth/logout');
  } catch {
    // ignore network errors during logout
  }
}
