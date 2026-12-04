import { useCallback, useEffect, useState } from 'react';
import { useWarRoomContext } from '../context/warRoomStore';
import { analyzeVillagePlan, saveVillageProfile } from '../services/villageApi';
import type { VillageProfile } from '../types/contracts';
import { useAgentStream } from './useAgentStream';

export function useVillageRoom() {
  const {
    villageProfile,
    setVillageProfile,
    latestVillagePlan,
    setLatestVillagePlan,
    villageHistory,
    refreshVillageState,
    recordError,
    notify,
  } = useWarRoomContext();

  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { events, startStream, stopStream } = useAgentStream();

  useEffect(() => {
    if (!villageProfile) {
      void refreshVillageState();
    }
    return () => {
      stopStream();
    };
  }, [refreshVillageState, stopStream, villageProfile]);

  const updateAndSaveProfile = useCallback(
    async (updated: VillageProfile) => {
      setError(null);
      setSaving(true);
      try {
        const saved = await saveVillageProfile(updated);
        setVillageProfile(saved);
        notify('emerald', 'Village Saved', `${saved.player_name} (TH${saved.town_hall_level}) persisted to SQLite.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save village profile.';
        setError(msg);
        recordError('Village Profile', msg);
      } finally {
        setSaving(false);
      }
    },
    [notify, recordError, setVillageProfile],
  );

  const runAnalysis = useCallback(
    async (profileOverride?: VillageProfile) => {
      setError(null);
      setAnalyzing(true);
      const clientRunId = `vil_${Date.now().toString(36)}`;
      startStream(clientRunId);
      try {
        if (profileOverride) {
          const saved = await saveVillageProfile(profileOverride);
          setVillageProfile(saved);
        }
        const result = await analyzeVillagePlan('default', clientRunId);
        setLatestVillagePlan(result);
        await refreshVillageState();
        notify(
          result.is_mock ? 'amber' : 'emerald',
          'Upgrade Schedule Ready',
          `War readiness ${result.scheduler_report.war_readiness_score}/100 · ${result.warnings.length} conflict(s).`,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Village analysis failed.';
        setError(msg);
        recordError('Village Analysis', msg);
      } finally {
        setAnalyzing(false);
      }
    },
    [notify, recordError, refreshVillageState, setLatestVillagePlan, setVillageProfile, startStream],
  );

  return {
    profile: villageProfile,
    plan: latestVillagePlan,
    history: villageHistory,
    events,
    loading: villageProfile === null,
    saving,
    analyzing,
    error,
    setProfile: setVillageProfile,
    updateAndSaveProfile,
    runAnalysis,
  };
}
