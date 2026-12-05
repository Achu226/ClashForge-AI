import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, RefreshCw, ShieldCheck, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../context/authStore';
import { useWarRoomContext } from '../../context/warRoomStore';
import { cn, formatCompactNumber } from '../../lib/utils';
import { DarkElixirIcon, ElixirDropIcon, GoldCoinIcon } from '../environment/VillageArtwork';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { GlassDropdown } from '../ui/glass';
import { NAV_ITEMS } from './navConfig';

interface ResourceChipProps {
  icon: React.ReactNode;
  value: number;
  max: number;
  label: string;
  accentClass: string;
}

function ResourceChip({ icon, value, max, label, accentClass }: ResourceChipProps) {
  const pct = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  return (
    <div
      title={`${label}: ${value.toLocaleString()} / ${max.toLocaleString()}`}
      className="flex items-center gap-1.5 rounded-full border border-white/75 bg-white/55 px-2 py-0.5 shadow-xs"
    >
      <span className="shrink-0">{icon}</span>
      <div className="w-10">
        <div className="flex items-baseline justify-between font-mono text-[10px] font-semibold text-slate-800">
          <span>{formatCompactNumber(value)}</span>
          <span className="text-slate-400">/{formatCompactNumber(max)}</span>
        </div>
        <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-slate-900/10">
          <div
            className={cn('h-full rounded-full transition-all duration-300', accentClass)}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function TopNavBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isDemo, logout } = useAuth();
  const { health, refreshSystemStatus, villageProfile } = useWarRoomContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const gold = villageProfile?.resources.gold ?? 0;
  const goldCap = villageProfile?.resources.gold_capacity ?? 1;
  const elixir = villageProfile?.resources.elixir ?? 0;
  const elixirCap = villageProfile?.resources.elixir_capacity ?? 1;
  const darkElixir = villageProfile?.resources.dark_elixir ?? 0;
  const darkCap = villageProfile?.resources.dark_elixir_capacity ?? 1;

  const isMock = health?.ai_mode === 'mock';
  const ollamaReady = health?.ai_mode === 'ollama' && health.ai_provider_ready;

  return (
    <header className="fixed top-3 left-0 right-0 z-40 px-4 lg:px-6">
      <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-3">
        {/* Top-Left Corner: Brand Logo Pill */}
        <div className="flex shrink-0 items-center justify-start">
          <div className="glass-nav flex items-center gap-2 rounded-full px-3 py-1">
            <NavLink to="/" className="group flex shrink-0 items-center">
              <img
                src="/assets/brand/clashforge-logo.png"
                alt="ClashForge AI"
                className="h-7 w-auto object-contain drop-shadow-[0_2px_6px_rgba(20,42,34,0.12)] transition-transform duration-200 group-hover:scale-[1.03] sm:h-8"
              />
            </NavLink>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/75 bg-white/60 text-slate-700 transition hover:bg-white/85 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Top-Center: Floating Glass Navigation Pill */}
        <nav
          aria-label="Primary Navigation"
          className="glass-nav hidden shrink-0 items-center justify-center gap-1 rounded-full px-2 py-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.Icon;
            const isActive =
              item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={cn(
                  'relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150',
                  isActive ? 'text-slate-950' : 'text-slate-600 hover:text-slate-950',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="top-nav-active-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full border border-amber-500/30 bg-gradient-to-b from-amber-300/45 to-amber-400/20 shadow-[0_2px_10px_rgba(217,155,38,0.14)]"
                  />
                )}
                <Icon
                  className={cn(
                    'relative z-10 h-3.5 w-3.5 transition-colors',
                    isActive ? 'text-amber-800' : 'text-slate-500',
                  )}
                />
                <span className="relative z-10 whitespace-nowrap">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Top-Right Corner: Compact Glass Container (Resources, Ollama Status, Sync, Profile) */}
        <div className="flex shrink-0 items-center justify-end">
          <div className="glass-nav hidden shrink-0 items-center gap-1.5 rounded-full px-2 py-1 sm:flex">
          <div className="hidden items-center gap-1 2xl:flex">
            <ResourceChip
              icon={<GoldCoinIcon className="h-3.5 w-3.5" />}
              value={gold}
              max={goldCap}
              label="Gold"
              accentClass="bg-amber-500"
            />
            <ResourceChip
              icon={<ElixirDropIcon className="h-3.5 w-3.5" />}
              value={elixir}
              max={elixirCap}
              label="Elixir"
              accentClass="bg-fuchsia-500"
            />
            <ResourceChip
              icon={<DarkElixirIcon className="h-3.5 w-3.5" />}
              value={darkElixir}
              max={darkCap}
              label="Dark Elixir"
              accentClass="bg-indigo-500"
            />
          </div>

          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
              isMock
                ? 'border-amber-500/30 bg-amber-500/15 text-amber-900'
                : ollamaReady
                  ? 'border-emerald-600/25 bg-emerald-500/15 text-emerald-900'
                  : 'border-rose-500/25 bg-rose-500/12 text-rose-800',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isMock ? 'bg-amber-500' : ollamaReady ? 'bg-emerald-500' : 'bg-rose-500',
              )}
            />
            <span className="whitespace-nowrap">
              {isMock
                ? 'Mock AI'
                : health?.ai_mode === 'ollama'
                  ? ollamaReady
                    ? 'Ollama Connected'
                    : 'Ollama Offline'
                  : 'Checking AI'}
            </span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshSystemStatus()}
            title="Refresh realm telemetry"
            className="h-7 rounded-full px-2.5 text-[11px]"
          >
            <RefreshCw className="h-3 w-3 text-amber-700" />
            <span>Sync</span>
          </Button>

          {/* Profile Menu & Demo Mode Indicator */}
          {user && (
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-2.5 text-[11px] font-semibold text-slate-800 transition hover:bg-white/90"
              >
                <User className="h-3 w-3 text-amber-700" />
                <span className="max-w-20 truncate">{user.full_name}</span>
                {isDemo && (
                  <Badge variant="amber" className="px-1.5 py-0 text-[9px] font-bold">
                    DEMO MODE
                  </Badge>
                )}
                <ChevronDown className="h-3 w-3 text-slate-500" />
              </button>

              <GlassDropdown
                open={profileOpen}
                className="absolute right-0 top-10 z-50 w-64 text-xs"
              >
                <div className="border-b border-slate-900/10 px-2.5 pb-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-display text-sm font-semibold text-slate-900">
                      {user.full_name}
                    </p>
                    <Badge variant={isDemo ? 'amber' : 'emerald'} className="text-[10px]">
                      {isDemo ? 'DEMO' : user.account_type.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                    @{user.username}
                  </p>
                  <p className="truncate text-[11px] text-slate-600">{user.email}</p>
                </div>

                {isDemo && (
                  <div className="mx-1 mt-2 flex items-start gap-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-2 text-[11px] text-amber-900">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                    <span>Demo guest access is read-only for system settings.</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="mt-2 flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-rose-700 transition hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isDemo ? 'Exit Demo & Sign In' : 'Sign Out'}</span>
                </button>
              </GlassDropdown>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Mobile / Tablet Glass Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="glass-panel-elevated mx-auto mt-2 max-w-[1480px] overflow-hidden rounded-3xl p-4 lg:hidden"
          >
            <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.Icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                        isActive
                          ? 'border-amber-500/35 bg-amber-400/20 text-slate-950'
                          : 'border-white/60 bg-white/40 text-slate-700 hover:bg-white/75 hover:text-slate-950',
                      )
                    }
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/10 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <ResourceChip
                  icon={<GoldCoinIcon className="h-3.5 w-3.5" />}
                  value={gold}
                  max={goldCap}
                  label="Gold"
                  accentClass="bg-amber-500"
                />
                <ResourceChip
                  icon={<ElixirDropIcon className="h-3.5 w-3.5" />}
                  value={elixir}
                  max={elixirCap}
                  label="Elixir"
                  accentClass="bg-fuchsia-500"
                />
                <ResourceChip
                  icon={<DarkElixirIcon className="h-3.5 w-3.5" />}
                  value={darkElixir}
                  max={darkCap}
                  label="Dark Elixir"
                  accentClass="bg-indigo-500"
                />
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => void refreshSystemStatus()}
                className="h-7 rounded-full px-3 text-[11px] sm:hidden"
              >
                <RefreshCw className="h-3 w-3 text-amber-700" />
                <span>Sync</span>
              </Button>
            </div>

            {user && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-900/10 pt-3 sm:hidden">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {user.full_name} {isDemo ? '· DEMO MODE' : ''}
                  </p>
                  <p className="truncate font-mono text-[10px] text-slate-500">@{user.username}</p>
                </div>
                <Button
                  variant="warning"
                  size="sm"
                  onClick={() => void handleLogout()}
                  className="h-7 rounded-full px-3 text-[11px]"
                >
                  <LogOut className="h-3 w-3" />
                  {isDemo ? 'Login' : 'Logout'}
                </Button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
