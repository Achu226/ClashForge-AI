import {
  Activity,
  Cpu,
  Database,
  Radio,
  RefreshCw,
  Server,
  Trash2,
  XCircle,
} from 'lucide-react';
import { DemoModeBanner } from '../components/shared/StatusIndicators';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { useWarRoomContext } from '../context/warRoomStore';
import { API_BASE_URL } from '../services/apiClient';

export function SystemMonitorPage() {
  const {
    health,
    aiStatus,
    healthLoading,
    healthError,
    refreshSystemStatus,
    wsState,
    agentStates,
    recentErrors,
    clearErrors,
  } = useWarRoomContext();

  return (
    <div className="space-y-5">
      {health?.ai_mode === 'mock' && <DemoModeBanner message={health.ai_provider_detail} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-white">System & Infrastructure Monitor</h1>
          <p className="font-mono text-xs text-slate-400">Target API: {API_BASE_URL}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={healthLoading}
          onClick={() => void refreshSystemStatus()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Probe Endpoints
        </Button>
      </div>

      {/* Infrastructure Telemetry Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-4 w-4 text-cyan-400" />
              FastAPI Health
            </CardTitle>
            <Badge variant={health?.status === 'ok' && !healthError ? 'emerald' : 'rose'}>
              {healthError ? 'UNREACHABLE' : health?.status.toUpperCase() ?? 'CHECKING'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-slate-300">
            <p>Service: {health?.service ?? 'Unavailable'}</p>
            <p className="font-mono text-[11px] text-slate-400">
              {health?.timestamp ? new Date(health.timestamp).toLocaleTimeString() : 'No heartbeat'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              AI Provider / Ollama
            </CardTitle>
            <Badge
              variant={
                aiStatus?.mode === 'mock'
                  ? 'amber'
                  : aiStatus?.available
                    ? 'emerald'
                    : 'rose'
              }
            >
              {aiStatus ? `${aiStatus.mode.toUpperCase()}` : 'UNKNOWN'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <p className="text-slate-300">{aiStatus?.message ?? 'Probing...'}</p>
            <div className="rounded border border-slate-800 bg-[#06090F] p-2 font-mono text-[10px] text-slate-400">
              <p>Vision: {aiStatus?.configured_vision_model ?? 'Not configured'}</p>
              <p>Reasoning: {aiStatus?.configured_reasoning_model ?? 'Not configured'}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-emerald-400" />
              SQLite Persistence
            </CardTitle>
            <Badge variant={health?.db_ready ? 'emerald' : 'rose'}>
              {health?.db_ready ? 'CONNECTED' : 'UNAVAILABLE'}
            </Badge>
          </CardHeader>
          <CardContent className="text-xs text-slate-300">
            <p>Local database tracks validated uploads, Battle runs, Village profiles, and upgrade plans.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-cyan-400" />
              WebSocket Trace Link
            </CardTitle>
            <Badge
              variant={
                wsState === 'connected'
                  ? 'emerald'
                  : wsState === 'error'
                    ? 'rose'
                    : 'neutral'
              }
            >
              {wsState.toUpperCase()}
            </Badge>
          </CardHeader>
          <CardContent className="text-xs text-slate-300">
            <p>Endpoint: /ws/runs/&#123;run_id&#125;. Connects automatically when a pipeline run starts.</p>
          </CardContent>
        </Card>
      </div>

      {/* Agent Execution Matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            Agent Execution Matrix
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(agentStates).map(([role, state]) => (
            <div
              key={role}
              className="flex items-center justify-between rounded border border-slate-800 bg-[#06090F] px-3 py-2 text-xs"
            >
              <span className="font-mono uppercase text-slate-200">{role.replace('_', ' ')}</span>
              <Badge
                variant={
                  state === 'completed'
                    ? 'emerald'
                    : state === 'running'
                      ? 'info'
                      : state === 'failed'
                        ? 'rose'
                        : 'neutral'
                }
              >
                {state.toUpperCase()}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Recent Errors Log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <XCircle className="h-4 w-4 text-rose-400" />
            Recent Client & API Errors ({recentErrors.length})
          </CardTitle>
          {recentErrors.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearErrors}>
              <Trash2 className="h-3.5 w-3.5" />
              Clear Log
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {recentErrors.length === 0 ? (
            <p className="text-xs text-slate-500">No errors recorded in this session.</p>
          ) : (
            <div className="space-y-2 font-mono text-xs">
              {recentErrors.map((err) => (
                <div
                  key={err.id}
                  className="rounded border border-rose-500/35 bg-rose-950/15 p-2.5 text-rose-200"
                >
                  <div className="flex items-center justify-between text-[10px] text-rose-300">
                    <span>{err.source}</span>
                    <span>{new Date(err.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="mt-1">{err.message}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
