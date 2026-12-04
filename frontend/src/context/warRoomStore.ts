import { createContext, useContext } from 'react';
import type {
  AgentRole,
  AgentTraceEvent,
  AIProviderStatus,
  BattleAnalysisResponse,
  BattleHistoryItem,
  HealthResponse,
  VillagePlanResponse,
  VillageProfile,
} from '../types/contracts';

export type WsConnectionState = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

export interface SystemNotification {
  id: string;
  tone: 'info' | 'emerald' | 'amber' | 'rose';
  title: string;
  message: string;
  timestamp: string;
}

export interface RecordedError {
  id: string;
  source: string;
  message: string;
  timestamp: string;
}

export type AgentExecutionState = 'standby' | 'running' | 'completed' | 'failed';

export interface WarRoomContextValue {
  health: HealthResponse | null;
  aiStatus: AIProviderStatus | null;
  healthLoading: boolean;
  healthError: string | null;
  refreshSystemStatus: () => Promise<void>;

  battleHistory: BattleHistoryItem[];
  latestBattle: BattleAnalysisResponse | null;
  setLatestBattle: (run: BattleAnalysisResponse | null) => void;
  refreshBattleHistory: () => Promise<void>;

  villageProfile: VillageProfile | null;
  setVillageProfile: (profile: VillageProfile | null) => void;
  latestVillagePlan: VillagePlanResponse | null;
  setLatestVillagePlan: (plan: VillagePlanResponse | null) => void;
  villageHistory: VillagePlanResponse[];
  refreshVillageState: () => Promise<void>;

  wsState: WsConnectionState;
  setWsState: (state: WsConnectionState) => void;
  traceEvents: AgentTraceEvent[];
  pushTraceEvent: (ev: AgentTraceEvent) => void;
  clearTraceEvents: () => void;
  agentStates: Record<AgentRole, AgentExecutionState>;

  recentErrors: RecordedError[];
  recordError: (source: string, message: string) => void;
  clearErrors: () => void;

  notifications: SystemNotification[];
  notify: (tone: SystemNotification['tone'], title: string, message: string) => void;
  dismissNotification: (id: string) => void;
}

export const WarRoomContext = createContext<WarRoomContextValue | null>(null);

export function useWarRoomContext(): WarRoomContextValue {
  const ctx = useContext(WarRoomContext);
  if (!ctx) {
    throw new Error('useWarRoomContext must be used inside WarRoomProvider');
  }
  return ctx;
}
