import {
  Anvil,
  CalendarClock,
  Cpu,
  FlaskConical,
  Hammer,
  ListChecks,
  Save,
  Shield,
  Users,
} from 'lucide-react';
import { formatCompactNumber, formatHours } from '../../lib/utils';
import type { VillageProfile } from '../../types/contracts';
import {
  DarkElixirIcon,
  ElixirDropIcon,
  GoldCoinIcon,
} from '../environment/VillageArtwork';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Progress } from '../ui/progress';

interface VillageProfilePanelProps {
  profile: VillageProfile;
  saving: boolean;
  analyzing: boolean;
  onChange: (updated: VillageProfile) => void;
  onSave: (updated: VillageProfile) => Promise<void>;
  onAnalyze: (updated: VillageProfile) => Promise<void>;
}

export function VillageProfilePanel({
  profile,
  saving,
  analyzing,
  onChange,
  onSave,
  onAnalyze,
}: VillageProfilePanelProps) {
  const idleBuilders = profile.builders.filter((b) => b.status === 'idle').length;

  const updateResource = (key: 'gold' | 'elixir' | 'dark_elixir', val: number) => {
    onChange({
      ...profile,
      resources: {
        ...profile.resources,
        [key]: Math.max(0, Number.isNaN(val) ? 0 : val),
      },
    });
  };

  const toggleHeroUpgrading = (heroName: string) => {
    onChange({
      ...profile,
      heroes: profile.heroes.map((h) =>
        h.name === heroName
          ? {
              ...h,
              is_upgrading: !h.is_upgrading,
              remaining_hours: !h.is_upgrading ? 24 : 0,
            }
          : h,
      ),
    });
  };

  const toggleLabBusy = () => {
    onChange({
      ...profile,
      lab: {
        ...profile.lab,
        is_busy: !profile.lab.is_busy,
        remaining_hours: !profile.lab.is_busy ? 12 : 0,
      },
    });
  };

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-amber-400" />
          Builder&apos;s Forge · {profile.player_name} (TH{profile.town_hall_level})
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={saving || analyzing}
            onClick={() => void onSave(profile)}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Village'}
          </Button>
          <Button
            variant="emerald"
            size="sm"
            disabled={saving || analyzing}
            onClick={() => void onAnalyze(profile)}
          >
            <Cpu className="h-3.5 w-3.5" />
            {analyzing ? 'Scheduling...' : 'Run Village Intelligence'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="grid gap-5 lg:grid-cols-12">
        {/* Left: Identity, Resources, Builders, Lab */}
        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-bold text-slate-600">Chief Name</span>
              <input
                type="text"
                value={profile.player_name}
                onChange={(e) => onChange({ ...profile, player_name: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-900/12 bg-white/60 px-2.5 text-xs font-semibold text-slate-900 focus:border-amber-400 focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-bold text-slate-600">Town Hall Level</span>
              <select
                value={profile.town_hall_level}
                onChange={(e) =>
                  onChange({ ...profile, town_hall_level: Number(e.target.value) })
                }
                className="h-9 w-full rounded-lg border border-slate-900/12 bg-white/60 px-2.5 text-xs font-semibold text-slate-900 focus:border-amber-400 focus:outline-none"
              >
                {[11, 12, 13, 14, 15, 16, 17].map((th) => (
                  <option key={th} value={th}>
                    Town Hall {th}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Resource Stockpiles */}
          <div className="fantasy-parchment space-y-3 rounded-xl p-3">
            <p className="font-display text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Treasury &amp; Storage Vaults
            </p>
            {(
              [
                ['gold', 'Gold', profile.resources.gold_capacity, 'amber', GoldCoinIcon],
                ['elixir', 'Elixir', profile.resources.elixir_capacity, 'elixir', ElixirDropIcon],
                [
                  'dark_elixir',
                  'Dark Elixir',
                  profile.resources.dark_elixir_capacity,
                  'sky',
                  DarkElixirIcon,
                ],
              ] as const
            ).map(([key, label, cap, tone, Icon]) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-slate-800">
                    <Icon className="h-4 w-4" />
                    {label}
                  </span>
                  <div className="flex items-center gap-2 font-mono">
                    <input
                      type="number"
                      aria-label={`${label} amount`}
                      min={0}
                      max={cap}
                      value={profile.resources[key]}
                      onChange={(e) => updateResource(key, Number(e.target.value))}
                      className="h-7 w-28 rounded-lg border border-slate-900/12 bg-white/60 px-2 text-right text-xs font-bold text-slate-900"
                    />
                    <span className="text-[11px] text-slate-600">
                      / {formatCompactNumber(cap)}
                    </span>
                  </div>
                </div>
                <Progress value={profile.resources[key]} max={cap} tone={tone} />
              </div>
            ))}
          </div>

          {/* Builders + Lab */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="fantasy-parchment rounded-xl p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-display font-bold text-slate-800">
                  <Hammer className="h-3.5 w-3.5 text-amber-400" />
                  Builder Huts
                </span>
                <Badge variant={idleBuilders > 0 ? 'emerald' : 'amber'}>
                  {idleBuilders}/{profile.builders.length} IDLE
                </Badge>
              </div>
              <div className="mt-2.5 space-y-1.5">
                {profile.builders.map((b) => (
                  <div key={b.builder_id} className="flex justify-between gap-2 text-[11px]">
                    <span className="truncate text-slate-800">
                      #{b.builder_id} {b.current_task ?? 'Idle'}
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        b.status === 'idle' ? 'text-emerald-800' : 'text-slate-600'
                      }`}
                    >
                      {b.status === 'idle' ? 'FREE' : formatHours(b.remaining_hours)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="fantasy-parchment flex flex-col justify-between rounded-xl p-3 text-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-display font-bold text-slate-800">
                    <FlaskConical className="h-3.5 w-3.5 text-fuchsia-400" />
                    Laboratory
                  </span>
                  <Badge variant={profile.lab.is_busy ? 'amber' : 'emerald'}>
                    {profile.lab.is_busy ? 'BUSY' : 'IDLE'}
                  </Badge>
                </div>
                <p className="mt-2 text-[11px] text-slate-800">
                  {profile.lab.is_busy
                    ? `${profile.lab.current_research ?? 'Active research'} (${formatHours(
                        profile.lab.remaining_hours,
                      )})`
                    : 'Laboratory idle — ready for spell/troop research.'}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={toggleLabBusy} className="mt-2 w-full">
                Toggle Lab State
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Heroes, Blacksmith Disclosure, War Schedule, Upgrade Candidates */}
        <div className="space-y-4 lg:col-span-7">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="fantasy-parchment rounded-xl p-3">
              <p className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <Users className="h-3.5 w-3.5 text-amber-400" />
                Hero Altars (click to toggle)
              </p>
              <div className="space-y-1.5">
                {profile.heroes.map((h) => (
                  <button
                    key={h.name}
                    type="button"
                    onClick={() => toggleHeroUpgrading(h.name)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-900/12 bg-white/60 px-2.5 py-1.5 text-left text-xs transition hover:border-amber-400/70"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{h.name}</span>
                      <span className="ml-2 font-mono text-[11px] text-slate-600">
                        Lv.{h.current_level}/{h.max_level_for_th}
                      </span>
                    </div>
                    <Badge variant={h.is_upgrading ? 'amber' : 'emerald'}>
                      {h.is_upgrading ? `DOWN ${formatHours(h.remaining_hours)}` : 'AWAKE'}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="fantasy-parchment rounded-xl p-3">
                <p className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Upcoming War &amp; CWL Schedule
                </p>
                <div className="space-y-1.5">
                  {profile.war_schedule.map((w, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-900/12 bg-white/60 p-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{w.event_name}</span>
                        <Badge variant={w.priority === 'cwl' ? 'rose' : 'info'}>
                          {w.priority.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-slate-600">
                        Starts in {formatHours(w.starts_in_hours)} · Duration{' '}
                        {formatHours(w.duration_hours)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="fantasy-parchment rounded-xl p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-bold text-slate-800">
                    <Anvil className="h-3.5 w-3.5 text-amber-400/70" />
                    Blacksmith &amp; Ore Telemetry
                  </span>
                  <Badge variant="neutral">UNAVAILABLE</Badge>
                </div>
                <p className="mt-1 text-[11px] text-slate-800">
                  Hero equipment &amp; Shiny/Glowy/Starry Ore balances are not supplied in the current
                  VillageProfile contract.
                </p>
              </div>
            </div>
          </div>

          {/* Supplied Upgrade Candidates */}
          <div className="fantasy-parchment rounded-xl p-3">
            <p className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <ListChecks className="h-3.5 w-3.5 text-amber-400" />
              Queued Upgrade Candidates ({profile.upgrade_candidates.length})
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {profile.upgrade_candidates.map((c, idx) => (
                <div
                  key={`${c.item_name}-${idx}`}
                  className="rounded-xl border border-slate-900/12 bg-white/60 px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{c.item_name}</span>
                    <span className="font-mono text-[11px] font-bold text-amber-800">
                      Lv.{c.target_level}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-600">
                    {formatCompactNumber(c.cost)} {c.resource_type.replace('_', ' ')} ·{' '}
                    {formatHours(c.duration_hours)} {c.uses_lab ? '· LAB' : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
