import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Activity, Radio, RefreshCw, Shield, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useWarRoomContext } from '../../context/warRoomStore';
import { cn, formatCompactNumber } from '../../lib/utils';
import { FantasyWorldBackdrop } from '../environment/FantasyWorldBackdrop';
import {
  ArcaneCouncilTowerSvg,
  BuildersForgeBuildingSvg,
  DarkElixirIcon,
  ElixirDropIcon,
  GoldCoinIcon,
  TownHallBuildingSvg,
  WarCampBuildingSvg,
  WatchtowerBuildingSvg,
} from '../environment/VillageArtwork';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

const BUILDING_NAV = [
  {
    to: '/',
    label: 'Town Hall',
    subtitle: 'Village Hub',
    short: 'Village',
    Building: TownHallBuildingSvg,
    accent: 'from-amber-500/25 to-red-900/25 border-amber-400/60',
  },
  {
    to: '/battle',
    label: 'War Camp',
    subtitle: 'Battle Recon',
    short: 'Battle',
    Building: WarCampBuildingSvg,
    accent: 'from-orange-500/25 to-rose-900/25 border-orange-400/60',
  },
  {
    to: '/village',
    label: "Builder's Forge",
    subtitle: 'Upgrades & Lab',
    short: 'Forge',
    Building: BuildersForgeBuildingSvg,
    accent: 'from-emerald-500/25 to-teal-900/25 border-emerald-400/60',
  },
  {
    to: '/war-room',
    label: 'Arcane Council',
    subtitle: '6-Agent Graph',
    short: 'Council',
    Building: ArcaneCouncilTowerSvg,
    accent: 'from-fuchsia-500/25 to-purple-900/25 border-fuchsia-400/60',
  },
  {
    to: '/account',
    label: "Chief's Hall",
    subtitle: 'Account & Clan War',
    short: 'Account',
    Building: TownHallBuildingSvg,
    accent: 'from-yellow-500/25 to-amber-900/25 border-yellow-400/60',
  },
  {
    to: '/monitor',
    label: 'Watchtower',
    subtitle: 'Realm Telemetry',
    short: 'Tower',
    Building: WatchtowerBuildingSvg,
    accent: 'from-sky-500/25 to-indigo-900/25 border-sky-400/60',
  },
];

export function CommandShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const {
    health,
    healthError,
    refreshSystemStatus,
    wsState,
    notifications,
    dismissNotification,
    villageProfile,
  } = useWarRoomContext();

  const isMock = health?.ai_mode === 'mock';
  const backendOk = health?.status === 'ok' && !healthError;

  const gold = villageProfile?.resources.gold ?? 0;
  const goldCap = villageProfile?.resources.gold_capacity ?? 1;
  const elixir = villageProfile?.resources.elixir ?? 0;
  const elixirCap = villageProfile?.resources.elixir_capacity ?? 1;
  const darkElixir = villageProfile?.resources.dark_elixir ?? 0;
  const darkCap = villageProfile?.resources.dark_elixir_capacity ?? 1;

  return (
    <div className="relative flex min-h-screen text-amber-50">
      {/* Layered Fantasy Village Environment */}
      <FantasyWorldBackdrop />

      {/* Carved Timber & Stone Village Sidebar (Desktop) */}
      <aside className="fantasy-wood-panel relative z-20 hidden w-68 shrink-0 flex-col rounded-none border-y-0 border-l-0 lg:flex">
        {/* Realm Crest Header */}
        <div className="flex items-center gap-3 border-b-2 border-[#6b4223] bg-[#2a170b]/80 px-4 py-4">
          <motion.div
            whileHover={{ rotate: [-3, 3, 0], scale: 1.06 }}
            transition={{ duration: 0.35 }}
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-amber-400/80 bg-gradient-to-b from-amber-400/25 to-amber-800/40 shadow-[0_4px_14px_rgba(245,158,11,0.3)]"
          >
            <Shield className="h-5 w-5 text-amber-300" />
          </motion.div>
          <div>
            <p className="font-display text-base font-bold tracking-wide text-amber-100 text-game-shadow">
              ClashForge AI
            </p>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-300/85">
              {villageProfile ? `${villageProfile.player_name} · TH${villageProfile.town_hall_level}` : 'Village War Room'}
            </p>
          </div>
        </div>

        {/* Interactive Building Navigation */}
        <nav className="flex-1 space-y-2 p-3">
          <p className="px-2 pb-1 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-amber-200/60">
            Village Districts
          </p>
          {BUILDING_NAV.map((item) => {
            const Building = item.Building;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 transition-all duration-200',
                    isActive
                      ? `bg-gradient-to-r ${item.accent} shadow-[0_6px_16px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)]`
                      : 'border-[#5a371d]/70 bg-[#26150a]/65 hover:-translate-y-0.5 hover:border-amber-400/60 hover:bg-[#3a2110]/85',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-[#1b1008]/90 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3',
                        isActive ? 'border-amber-300/80 shadow-[0_0_12px_rgba(251,191,36,0.35)]' : 'border-[#633d20]',
                      )}
                    >
                      <Building className="h-8 w-8" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'font-display text-sm font-bold leading-tight',
                          isActive ? 'text-amber-100' : 'text-amber-100/85 group-hover:text-white',
                        )}
                      >
                        {item.label}
                      </p>
                      <p className="text-[11px] font-semibold text-amber-200/65">
                        {item.subtitle}
                      </p>
                    </div>
                    {isActive && (
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-300 shadow-[0_0_10px_#fcd34d]" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Crystal Telemetry Footer */}
        <div className="space-y-2 border-t-2 border-[#6b4223] bg-[#24140a]/85 p-3.5 text-[11px]">
          <div className="flex items-center justify-between text-amber-100/80">
            <span className="font-semibold">Realm API</span>
            <Badge variant={backendOk ? 'emerald' : 'rose'}>
              <Activity className="h-3 w-3" />
              {backendOk ? 'ONLINE' : 'OFFLINE'}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-amber-100/80">
            <span className="font-semibold">Vault DB</span>
            <Badge variant={health?.db_ready ? 'emerald' : 'amber'}>
              {health?.db_ready ? 'READY' : 'WAIT'}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-amber-100/80">
            <span className="font-semibold">Oracle Mode</span>
            <Badge variant={isMock ? 'amber' : 'info'}>
              {health ? (isMock ? 'DEMO MOCK' : 'OLLAMA') : 'CHECK'}
            </Badge>
          </div>
          <div className="flex items-center justify-between text-amber-100/80">
            <span className="font-semibold">Leyline WS</span>
            <Badge
              variant={
                wsState === 'connected' ? 'emerald' : wsState === 'error' ? 'rose' : 'neutral'
              }
            >
              <Radio className="h-3 w-3" />
              {wsState.toUpperCase()}
            </Badge>
          </div>
        </div>
      </aside>

      {/* Main Village Viewport */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Game HUD Header */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#5c432b] bg-[#211812]/90 px-4 py-2.5 shadow-[0_6px_24px_rgba(0,0,0,0.45)] backdrop-blur-md lg:px-6">
          {/* Mobile Brand + Building Strip */}
          <div className="flex items-center gap-2 lg:hidden">
            <Shield className="h-5 w-5 text-amber-400" />
            <span className="font-display text-sm font-bold text-amber-100">ClashForge AI</span>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5 lg:hidden">
            {BUILDING_NAV.map((item) => {
              const Building = item.Building;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold transition',
                      isActive
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                        : 'border-transparent text-amber-200/70 hover:bg-amber-950/50',
                    )
                  }
                >
                  <Building className="h-4 w-4" />
                  <span>{item.short}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Resource HUD (Gold, Elixir, Dark Elixir) */}
          <div className="hidden items-center gap-2.5 xl:flex">
            <div className="flex items-center gap-2 rounded-full border-2 border-amber-600/60 bg-[#1a130e] px-3 py-1 shadow-inner">
              <GoldCoinIcon className="h-4 w-4" />
              <div className="w-20">
                <div className="flex justify-between font-mono text-[10px] font-bold text-amber-200">
                  <span>{formatCompactNumber(gold)}</span>
                  <span className="text-amber-500/80">/{formatCompactNumber(goldCap)}</span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-amber-950">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                    style={{ width: `${Math.min(100, (gold / goldCap) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border-2 border-fuchsia-600/60 bg-[#1a111d] px-3 py-1 shadow-inner">
              <ElixirDropIcon className="h-4 w-4" />
              <div className="w-20">
                <div className="flex justify-between font-mono text-[10px] font-bold text-fuchsia-200">
                  <span>{formatCompactNumber(elixir)}</span>
                  <span className="text-fuchsia-400/80">/{formatCompactNumber(elixirCap)}</span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-fuchsia-950">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-400"
                    style={{ width: `${Math.min(100, (elixir / elixirCap) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border-2 border-indigo-500/60 bg-[#121322] px-3 py-1 shadow-inner">
              <DarkElixirIcon className="h-4 w-4" />
              <div className="w-20">
                <div className="flex justify-between font-mono text-[10px] font-bold text-indigo-200">
                  <span>{formatCompactNumber(darkElixir)}</span>
                  <span className="text-indigo-400/80">/{formatCompactNumber(darkCap)}</span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-indigo-950">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-300"
                    style={{ width: `${Math.min(100, (darkElixir / darkCap) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Status + Sync */}
          <div className="flex items-center gap-2">
            {health?.ai_mode === 'mock' && (
              <Badge variant="amber">TRAINING GROUNDS · MOCK AI</Badge>
            )}
            {health?.ai_mode === 'ollama' && (
              <Badge variant={health.ai_provider_ready ? 'emerald' : 'rose'}>
                OLLAMA {health.ai_provider_ready ? 'CONNECTED' : 'UNAVAILABLE'}
              </Badge>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshSystemStatus()}
              title="Refresh realm telemetry"
            >
              <RefreshCw className="h-3.5 w-3.5 text-amber-300" />
              Sync
            </Button>
          </div>
        </header>

        {/* Fluid Page Transitions */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 lg:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Live Toast Notification Scrolls */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-84 max-w-[calc(100vw-2rem)] flex-col gap-2">
        <AnimatePresence>
          {notifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className={cn(
                'pointer-events-auto flex items-start justify-between gap-2 rounded-xl border-2 bg-[#231b15]/95 p-3 text-xs shadow-2xl backdrop-blur-md',
                n.tone === 'emerald'
                  ? 'border-emerald-400/70 text-emerald-100'
                  : n.tone === 'amber'
                    ? 'border-amber-400/70 text-amber-100'
                    : n.tone === 'rose'
                      ? 'border-rose-400/70 text-rose-100'
                      : 'border-sky-400/70 text-sky-100',
              )}
            >
              <div>
                <p className="font-display text-xs font-bold tracking-wide">{n.title}</p>
                <p className="mt-0.5 text-[11px] text-amber-100/80">{n.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(n.id)}
                className="cursor-pointer rounded-md p-0.5 text-amber-200/70 hover:text-white"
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
