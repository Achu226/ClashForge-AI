import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Bot,
  Castle,
  Crosshair,
  LayoutDashboard,
  Radio,
  RefreshCw,
  Shield,
  Terminal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useWarRoomContext } from '../../context/warRoomStore';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

const NAV_ITEMS = [
  { to: '/', label: 'Command Overview', short: 'Overview', icon: LayoutDashboard },
  { to: '/battle', label: 'Battle Intelligence', short: 'Battle', icon: Crosshair },
  { to: '/village', label: 'Village Intelligence', short: 'Village', icon: Castle },
  { to: '/war-room', label: 'Agent War Room', short: 'Agents', icon: Bot },
  { to: '/monitor', label: 'System Monitor', short: 'Monitor', icon: Terminal },
];

export function CommandShell({ children }: { children: ReactNode }) {
  const {
    health,
    healthError,
    refreshSystemStatus,
    wsState,
    notifications,
    dismissNotification,
  } = useWarRoomContext();

  const isMock = health?.ai_mode === 'mock';
  const backendOk = health?.status === 'ok' && !healthError;

  return (
    <div className="flex min-h-screen bg-[#06090F] text-slate-100 tactical-grid">
      {/* Compact Military Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-800/90 bg-[#080D16]/95 md:flex">
        <div className="flex items-center gap-3 border-b border-slate-800/90 px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-cyan-400/40 bg-cyan-500/10 text-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.14)]">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white">
              CoC War Room
            </p>
            <p className="font-mono text-[10px] text-cyan-400/80">TACTICAL OPS CENTER</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md border px-3 py-2.5 text-xs font-medium transition-all',
                    isActive
                      ? 'border-cyan-400/45 bg-cyan-500/10 text-cyan-200 shadow-[inset_0_0_16px_rgba(34,211,238,0.08)]'
                      : 'border-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/70 hover:text-slate-100',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-800/90 p-3.5 text-[11px]">
          <div className="flex items-center justify-between text-slate-400">
            <span>FastAPI Core</span>
            <Badge variant={backendOk ? 'emerald' : 'rose'}>
              <Activity className="h-3 w-3" />
              {backendOk ? 'ONLINE' : 'OFFLINE'}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>SQLite Store</span>
            <Badge variant={health?.db_ready ? 'emerald' : 'amber'}>
              {health?.db_ready ? 'READY' : 'WAIT'}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>AI Mode</span>
            <Badge variant={isMock ? 'amber' : 'info'}>
              {health ? (isMock ? 'DEMO MOCK' : 'OLLAMA') : 'CHECK'}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Trace WS</span>
            <Badge
              variant={
                wsState === 'connected'
                  ? 'emerald'
                  : wsState === 'error'
                    ? 'rose'
                    : 'neutral'
              }
            >
              <Radio className="h-3 w-3" />
              {wsState.toUpperCase()}
            </Badge>
          </div>
        </div>
      </aside>

      {/* Primary Operational Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-[#080D16]/90 px-4 py-2.5 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5 md:hidden">
            <Shield className="h-4 w-4 text-cyan-400" />
            <span className="text-xs font-bold uppercase tracking-widest">CoC War Room</span>
          </div>

          <nav className="flex flex-wrap items-center gap-1 md:hidden">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded px-2 py-1 text-[11px] font-medium',
                    isActive ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-400',
                  )
                }
              >
                {item.short}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 font-mono text-[11px] text-slate-400 md:flex">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                backendOk
                  ? 'bg-cyan-400 shadow-[0_0_8px_#22D3EE]'
                  : 'bg-rose-500 shadow-[0_0_8px_#F43F5E]',
              )}
            />
            <span>AUTONOMOUS MULTI-AGENT COMMAND SYSTEM · 127.0.0.1</span>
          </div>

          <div className="flex items-center gap-2">
            {health?.ai_mode === 'mock' && (
              <Badge variant="amber">DEMO MODE · SIMULATED INFERENCE</Badge>
            )}
            {health?.ai_mode === 'ollama' && (
              <Badge variant={health.ai_provider_ready ? 'emerald' : 'rose'}>
                OLLAMA {health.ai_provider_ready ? 'CONNECTED' : 'UNAVAILABLE'}
              </Badge>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void refreshSystemStatus()}
              title="Refresh system telemetry"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {/* Live Toast Notification Rail */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        <AnimatePresence>
          {notifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'pointer-events-auto flex items-start justify-between gap-2 rounded-md border bg-[#0B111B]/95 p-3 text-xs shadow-xl backdrop-blur-md',
                n.tone === 'emerald'
                  ? 'border-emerald-500/45 text-emerald-100'
                  : n.tone === 'amber'
                    ? 'border-amber-500/45 text-amber-100'
                    : n.tone === 'rose'
                      ? 'border-rose-500/45 text-rose-100'
                      : 'border-cyan-500/45 text-cyan-100',
              )}
            >
              <div>
                <p className="font-semibold tracking-wide">{n.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-300">{n.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(n.id)}
                className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
