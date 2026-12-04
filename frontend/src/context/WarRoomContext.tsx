import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { fetchAIStatus, fetchHealth } from '../services/apiClient';
import { fetchBattleHistory } from '../services/battleApi';
import { fetchVillageHistory, fetchVillageProfile } from '../services/villageApi';
import { useLiveChange } from '../hooks/useLiveChange';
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
import {
  WarRoomContext,
  type AgentExecutionState,
  type RecordedError,
  type SystemNotification,
  type WsConnectionState,
} from './warRoomStore';

const DEFAULT_AGENT_STATES: Record<AgentRole, AgentExecutionState> = {
  scout: 'standby',
  battle_tactician: 'standby',
  critic: 'standby',
  economy: 'standby',
  war_scheduler: 'standby',
  chief_reviewer: 'standby',
};

export function WarRoomProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [aiStatus, setAiStatus] = useState<AIProviderStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [battleHistory, setBattleHistory] = useState<BattleHistoryItem[]>([]);
  const [latestBattle, setLatestBattle] = useState<BattleAnalysisResponse | null>(null);

  const [villageProfile, setVillageProfile] = useState<VillageProfile | null>(null);
  const [latestVillagePlan, setLatestVillagePlan] = useState<VillagePlanResponse | null>(null);
  const [villageHistory, setVillageHistory] = useState<VillagePlanResponse[]>([]);

  const [wsState, setWsState] = useState<WsConnectionState>('idle');
  const [traceEvents, setTraceEvents] = useState<AgentTraceEvent[]>([]);
  const [agentStates, setAgentStates] = useState<Record<AgentRole, AgentExecutionState>>(
    DEFAULT_AGENT_STATES,
  );

  const [recentErrors, setRecentErrors] = useState<RecordedError[]>([]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const mountedRef = useRef(true);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (tone: SystemNotification['tone'], title: string, message: string) => {
      const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: SystemNotification = {
        id,
        tone,
        title,
        message,
        timestamp: new Date().toISOString(),
      };
      setNotifications((prev) => [entry, ...prev].slice(0, 4));
      window.setTimeout(() => {
        if (mountedRef.current) {
          setNotifications((prev) => prev.filter((item) => item.id !== id));
        }
      }, 4500);
    },
    [],
  );

  const recordError = useCallback((source: string, message: string) => {
    const entry: RecordedError = {
      id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source,
      message,
      timestamp: new Date().toISOString(),
    };
    setRecentErrors((prev) => [entry, ...prev].slice(0, 15));
  }, []);

  const clearErrors = useCallback(() => setRecentErrors([]), []);

  const pushTraceEvent = useCallback((ev: AgentTraceEvent) => {
    setTraceEvents((prev) => [...prev, ev]);
    setAgentStates((prev) => ({
      ...prev,
      [ev.agent]:
        ev.stage === 'started' ? 'running' : ev.stage === 'completed' ? 'completed' : 'failed',
    }));
  }, []);

  const clearTraceEvents = useCallback(() => {
    setTraceEvents([]);
  }, []);

  const refreshSystemStatus = useCallback(async () => {
    try {
      const [h, ai] = await Promise.all([fetchHealth(), fetchAIStatus()]);
      if (!mountedRef.current) return;
      setHealth(h);
      setAiStatus(ai);
      setHealthError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      const msg = err instanceof Error ? err.message : 'Backend unavailable';
      setHealthError(msg);
      recordError('System Health', msg);
    } finally {
      if (mountedRef.current) setHealthLoading(false);
    }
  }, [recordError]);

  const refreshBattleHistory = useCallback(async () => {
    try {
      const items = await fetchBattleHistory(20);
      if (mountedRef.current) setBattleHistory(items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load battle history';
      recordError('Battle History', msg);
    }
  }, [recordError]);

  useLiveChange('battle', () => void refreshBattleHistory()); // a plan from the phone bubble shows at once

  const refreshVillageState = useCallback(async () => {
    try {
      const [prof, hist] = await Promise.all([
        fetchVillageProfile('default'),
        fetchVillageHistory('default', 10),
      ]);
      if (!mountedRef.current) return;
      setVillageProfile(prof);
      setVillageHistory(hist);
      if (hist.length > 0) {
        setLatestVillagePlan(hist[0]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load village state';
      recordError('Village State', msg);
    }
  }, [recordError]);

  useEffect(() => {
    mountedRef.current = true;
    const syncAll = async () => {
      try {
        const [h, ai] = await Promise.all([fetchHealth(), fetchAIStatus()]);
        if (mountedRef.current) {
          setHealth(h);
          setAiStatus(ai);
          setHealthError(null);
        }
      } catch (err) {
        if (mountedRef.current) {
          const msg = err instanceof Error ? err.message : 'Backend unavailable';
          setHealthError(msg);
        }
      } finally {
        if (mountedRef.current) setHealthLoading(false);
      }

      fetchBattleHistory(20)
        .then((items) => {
          if (mountedRef.current) setBattleHistory(items);
        })
        .catch(() => {
          // Recorded via manual refresh or health state
        });

      Promise.all([fetchVillageProfile('default'), fetchVillageHistory('default', 10)])
        .then(([prof, hist]) => {
          if (!mountedRef.current) return;
          setVillageProfile(prof);
          setVillageHistory(hist);
          if (hist.length > 0) setLatestVillagePlan(hist[0]);
        })
        .catch(() => {
          // Recorded via manual refresh
        });
    };

    void syncAll();
    const timer = window.setInterval(() => {
      void fetchHealth()
        .then((h) => {
          if (mountedRef.current) {
            setHealth(h);
            setHealthError(null);
          }
        })
        .catch((err) => {
          if (mountedRef.current) {
            setHealthError(err instanceof Error ? err.message : 'Backend unavailable');
          }
        });
    }, 30000);

    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <WarRoomContext.Provider
      value={{
        health,
        aiStatus,
        healthLoading,
        healthError,
        refreshSystemStatus,
        battleHistory,
        latestBattle,
        setLatestBattle,
        refreshBattleHistory,
        villageProfile,
        setVillageProfile,
        latestVillagePlan,
        setLatestVillagePlan,
        villageHistory,
        refreshVillageState,
        wsState,
        setWsState,
        traceEvents,
        pushTraceEvent,
        clearTraceEvents,
        agentStates,
        recentErrors,
        recordError,
        clearErrors,
        notifications,
        notify,
        dismissNotification,
      }}
    >
      {children}
    </WarRoomContext.Provider>
  );
}
