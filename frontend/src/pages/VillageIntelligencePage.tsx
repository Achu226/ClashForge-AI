import { AgentTraceFeed, ErrorAlert } from '../components/shared/StatusIndicators';
import { VillageHudPanel } from '../components/village/VillageHudPanel';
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
      <div className="fantasy-stone-panel rounded-2xl p-8 text-center font-display text-sm text-amber-200/80">
        Loading village treasury &amp; builder telemetry...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && <ErrorAlert message={error} />}

      <VillageHudPanel />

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
