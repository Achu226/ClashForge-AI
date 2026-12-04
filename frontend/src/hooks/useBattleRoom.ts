import { useCallback, useEffect, useState } from 'react';
import { useWarRoomContext } from '../context/warRoomStore';
import {
  analyzeWarBase,
  fetchBattleRun,
  loadSampleWarBase,
  uploadBaseScreenshot,
} from '../services/battleApi';
import type { BaseScreenshotMeta, BattleAnalysisRequest } from '../types/contracts';
import { useAgentStream } from './useAgentStream';

const MAX_CLIENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function useBattleRoom() {
  const {
    battleHistory,
    latestBattle,
    setLatestBattle,
    refreshBattleHistory,
    villageProfile,
    recordError,
    notify,
  } = useWarRoomContext();

  const [screenshot, setScreenshot] = useState<BaseScreenshotMeta | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { events, startStream, stopStream } = useAgentStream();

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  const handleUpload = useCallback(
    async (file: File) => {
      setError(null);
      if (!ALLOWED_TYPES.has(file.type)) {
        const msg = 'Only PNG, JPEG, or WEBP base screenshots are supported.';
        setError(msg);
        recordError('Screenshot Upload', msg);
        return;
      }
      if (file.size > MAX_CLIENT_BYTES) {
        const msg = 'Screenshot exceeds 10 MB maximum file size.';
        setError(msg);
        recordError('Screenshot Upload', msg);
        return;
      }

      setUploading(true);
      try {
        const meta = await uploadBaseScreenshot(file);
        setScreenshot(meta);
        setLatestBattle(null);
        notify('emerald', 'Screenshot Validated', `${meta.filename} (${meta.width}×${meta.height}) ready.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Screenshot upload failed.';
        setError(msg);
        recordError('Screenshot Upload', msg);
      } finally {
        setUploading(false);
      }
    },
    [notify, recordError, setLatestBattle],
  );

  const handleLoadSample = useCallback(async () => {
    setError(null);
    setUploading(true);
    try {
      const meta = await loadSampleWarBase();
      setScreenshot(meta);
      setLatestBattle(null);
      notify('info', 'Sample Base Loaded', `${meta.filename} (${meta.width}×${meta.height}) staged for recon.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load sample base.';
      setError(msg);
      recordError('Sample Base', msg);
    } finally {
      setUploading(false);
    }
  }, [notify, recordError, setLatestBattle]);

  const runAnalysis = useCallback(
    async (request: BattleAnalysisRequest) => {
      setError(null);
      setAnalyzing(true);
      const clientRunId = `bat_${Date.now().toString(36)}`;
      startStream(clientRunId);
      try {
        const result = await analyzeWarBase(request, clientRunId);
        setLatestBattle(result);
        await refreshBattleHistory();
        notify(
          result.is_mock ? 'amber' : 'emerald',
          'Battle Blueprint Approved',
          `${result.final_blueprint.approved_strategy.strategy_name} (${Math.round(
            result.final_blueprint.confidence.score * 100,
          )}% confidence).`,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Battle analysis failed.';
        setError(msg);
        recordError('Battle Analysis', msg);
      } finally {
        setAnalyzing(false);
      }
    },
    [notify, recordError, refreshBattleHistory, setLatestBattle, startStream],
  );

  const loadRun = useCallback(
    async (runId: string) => {
      setError(null);
      setAnalyzing(true);
      try {
        const result = await fetchBattleRun(runId);
        setLatestBattle(result);
        notify('info', 'Briefing Restored', `Loaded run ${result.run_id}.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load battle run.';
        setError(msg);
        recordError('Battle History', msg);
      } finally {
        setAnalyzing(false);
      }
    },
    [notify, recordError, setLatestBattle],
  );

  return {
    screenshot,
    analysis: latestBattle,
    history: battleHistory,
    villageProfile,
    events,
    uploading,
    analyzing,
    error,
    handleUpload,
    handleLoadSample,
    runAnalysis,
    loadRun,
  };
}
