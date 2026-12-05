import axios, { AxiosError } from 'axios';
import { auth } from './firebase';
import type { AIProviderStatus, ApiError, HealthResponse } from '../types/contracts';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'
).replace(/\/$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  // Live Ollama battle runs call 4 local models in sequence (~75 s measured on a 6 GB GPU).
  timeout: 300000,
});

// Firebase ID token of the signed-in user: the backend checks it and keeps this user's data in Supabase.
apiClient.interceptors.request.use(async (config) => {
  const token = await auth?.currentUser?.getIdToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export class ApiRequestError extends Error {
  readonly code: string;
  readonly details?: Record<string, unknown> | null;

  constructor(code: string, message: string, details?: Record<string, unknown> | null) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export function extractApiError(err: unknown): ApiRequestError {
  if (err instanceof ApiRequestError) return err;
  if (err instanceof AxiosError) {
    const payload = err.response?.data as ApiError | undefined;
    if (payload?.code && payload?.message) {
      return new ApiRequestError(payload.code, payload.message, payload.details);
    }
    return new ApiRequestError(
      'NETWORK_ERROR',
      err.message || 'Unable to reach War Room API server.',
    );
  }
  if (err instanceof Error) {
    return new ApiRequestError('UNKNOWN_ERROR', err.message);
  }
  return new ApiRequestError('UNKNOWN_ERROR', 'Unexpected error occurred.');
}

export async function fetchHealth(): Promise<HealthResponse> {
  try {
    const { data } = await apiClient.get<HealthResponse>('/health');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchAIStatus(): Promise<AIProviderStatus> {
  try {
    const { data } = await apiClient.get<AIProviderStatus>('/api/v1/ai/status');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}
