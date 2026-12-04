import type { VillagePlanResponse, VillageProfile } from '../types/contracts';
import { apiClient, extractApiError } from './apiClient';

export async function fetchVillageProfile(profileId = 'default'): Promise<VillageProfile> {
  try {
    const { data } = await apiClient.get<VillageProfile>('/api/v1/village/profile', {
      params: { profile_id: profileId },
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function saveVillageProfile(profile: VillageProfile): Promise<VillageProfile> {
  try {
    const { data } = await apiClient.put<VillageProfile>('/api/v1/village/profile', profile);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function analyzeVillagePlan(
  profileId = 'default',
  runId?: string,
): Promise<VillagePlanResponse> {
  try {
    const { data } = await apiClient.post<VillagePlanResponse>(
      '/api/v1/village/analyze',
      null,
      {
        params: runId ? { profile_id: profileId, run_id: runId } : { profile_id: profileId },
      },
    );
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchVillageHistory(
  profileId = 'default',
  limit = 10,
): Promise<VillagePlanResponse[]> {
  try {
    const { data } = await apiClient.get<VillagePlanResponse[]>('/api/v1/village/history', {
      params: { profile_id: profileId, limit },
    });
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}
