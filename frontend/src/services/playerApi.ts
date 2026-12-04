import type { PlayerAccount, PlayerWar } from '../types/contracts';
import { apiClient, extractApiError } from './apiClient';

const path = (tag: string) => `/api/v1/player/${encodeURIComponent(tag)}`;

export async function fetchPlayer(tag: string): Promise<PlayerAccount> {
  try {
    const { data } = await apiClient.get<PlayerAccount>(path(tag));
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function fetchPlayerWar(tag: string): Promise<PlayerWar> {
  try {
    const { data } = await apiClient.get<PlayerWar>(`${path(tag)}/war`);
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

/** Accounts linked on the phone or the website (saved in the backend). */
export async function fetchLinkedAccounts(): Promise<PlayerAccount[]> {
  try {
    const { data } = await apiClient.get<PlayerAccount[]>('/api/v1/player');
    return data;
  } catch (err) {
    throw extractApiError(err);
  }
}

export async function unlinkAccount(tag: string): Promise<void> {
  try {
    await apiClient.delete(path(tag));
  } catch (err) {
    throw extractApiError(err);
  }
}
