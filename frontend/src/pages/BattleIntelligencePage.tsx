import { AttackReviewsPanel } from '../components/battle/AttackReviewsPanel';
import { BattleConfigPanel } from '../components/battle/BattleConfigPanel';
import { FinalBlueprintSection } from '../components/battle/FinalBlueprintSection';
import { MultiAgentWarRoomRail } from '../components/battle/MultiAgentWarRoomRail';
import { TacticalBaseCanvas } from '../components/battle/TacticalBaseCanvas';
import { ErrorAlert } from '../components/shared/StatusIndicators';
import { useBattleRoom } from '../hooks/useBattleRoom';

export function BattleIntelligencePage() {
  const {
    screenshot,
    analysis,
    history,
    villageProfile,
    events,
    uploading,
    analyzing,
    error,
    handleUpload,
    handleLoadSample,
    runAnalysis,
    loadRun,
  } = useBattleRoom();

  return (
    <div className="space-y-5">
      <h1 className="sr-only">War Camp: battle plans</h1>
      {error && <ErrorAlert message={error} />}

      {/* 3-Column Tactical Workspace */}
      <div className="grid gap-5 xl:grid-cols-12 xl:items-start">
        <div className="xl:col-span-3">
          <BattleConfigPanel
            screenshot={screenshot}
            villageProfile={villageProfile}
            history={history}
            activeRunId={analysis?.run_id}
            uploading={uploading}
            analyzing={analyzing}
            onUpload={handleUpload}
            onLoadSample={handleLoadSample}
            onAnalyze={runAnalysis}
            onLoadRun={loadRun}
          />
        </div>

        <div className="xl:col-span-5">
          <TacticalBaseCanvas
            screenshot={screenshot}
            analysis={analysis}
            analyzing={analyzing}
          />
        </div>

        <div className="xl:col-span-4">
          <MultiAgentWarRoomRail
            events={events}
            analyzing={analyzing}
            analysis={analysis}
          />
        </div>
      </div>

      {/* Dedicated Final Attack Blueprint Section */}
      {analysis && <FinalBlueprintSection analysis={analysis} />}

      <AttackReviewsPanel />
    </div>
  );
}
