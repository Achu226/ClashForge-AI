import { AgentTraceFeed, ErrorAlert } from '../components/shared/StatusIndicators';
import { VillagePlanView } from '../components/village/VillagePlanView';
import { VillageProfilePanel } from '../components/village/VillageProfilePanel';
import { useVillageRoom } from '../hooks/useVillageRoom';

export function VillageIntelligencePage() {
  const {
    profile,
    plan,
    events,
    loading,
    saving,
    analyzing,
    error,
    setProfile,
    updateAndSaveProfile,
    runAnalysis,
  } = useVillageRoom();

  if (loading) {
    return (
      <div className="rounded-lg border border-slate-800 bg-[#0B111B] p-8 text-center text-xs text-slate-400">
        Loading player village telemetry...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && <ErrorAlert message={error} />}

      {profile && (
        <VillageProfilePanel
          profile={profile}
          saving={saving}
          analyzing={analyzing}
          onChange={setProfile}
          onSave={updateAndSaveProfile}
          onAnalyze={runAnalysis}
        />
      )}

      <AgentTraceFeed events={events} active={analyzing} />

      {profile && plan && <VillagePlanView profile={profile} plan={plan} />}
    </div>
  );
}
