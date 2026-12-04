import type {
  AttackReviewRecord,
  BaseScreenshotMeta,
  BattleAnalysisRequest,
  BattleAnalysisResponse,
  BattleHistoryItem,
} from '../types/contracts';
import { API_BASE_URL, apiClient, extractApiError } from './apiClient';

export function getUploadedImageUrl(uploadId: string): string {
  return `${API_BASE_URL}/api/v1/battle/uploads/${encodeURIComponent(uploadId)}/image`;
}

export async function uploadBaseScreenshot(file: File): Promise<BaseScreenshotMeta> {
  const formData = new FormData();
  formData.append('file', file);
  try {
    const { data } = await apiClient.post<BaseScreenshotMeta>('/api/v1/battle/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function loadSampleWarBase(): Promise<BaseScreenshotMeta> {
  try {
    const { data } = await apiClient.post<BaseScreenshotMeta>('/api/v1/battle/sample');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function analyzeWarBase(
  payload: BattleAnalysisRequest,
  runId?: string,
): Promise<BattleAnalysisResponse> {
  try {
    const { data } = await apiClient.post<BattleAnalysisResponse>(
      '/api/v1/battle/analyze',
      payload,
      { params: runId ? { run_id: runId } : undefined },
    );
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchBattleHistory(limit = 20): Promise<BattleHistoryItem[]> {
  try {
    const { data } = await apiClient.get<BattleHistoryItem[]>('/api/v1/battle/history', {
      params: { limit },
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchBattleRun(runId: string): Promise<BattleAnalysisResponse> {
  try {
    const { data } = await apiClient.get<BattleAnalysisResponse>(
      `/api/v1/battle/runs/${encodeURIComponent(runId)}`,
    );
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchAttackReviews(limit = 20): Promise<AttackReviewRecord[]> {
  try {
    const { data } = await apiClient.get<AttackReviewRecord[]>('/api/v1/battle/reviews', {
      params: { limit },
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}
