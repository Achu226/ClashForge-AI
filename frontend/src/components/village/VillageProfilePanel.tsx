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
    <Card className="border-slate-800/90">
      <CardHeader className="flex-wrap">
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-cyan-400" />
          Village Operations Profile · {profile.player_name} (TH{profile.town_hall_level})
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={saving || analyzing}
            onClick={() => void onSave(profile)}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Profile'}
          </Button>
          <Button
            size="sm"
            disabled={saving || analyzing}
            onClick={() => void onAnalyze(profile)}
            className="bg-cyan-400 text-slate-950 hover:bg-cyan-300"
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
              <span className="text-[11px] text-slate-400">Commander Name</span>
              <input
                type="text"
                value={profile.player_name}
                onChange={(e) => onChange({ ...profile, player_name: e.target.value })}
                className="h-9 w-full rounded border border-slate-700 bg-[#06090F] px-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[11px] text-slate-400">Town Hall Level</span>
              <select
                value={profile.town_hall_level}
                onChange={(e) =>
                  onChange({ ...profile, town_hall_level: Number(e.target.value) })
                }
                className="h-9 w-full rounded border border-slate-700 bg-[#06090F] px-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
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
          <div className="space-y-2.5 rounded-md border border-slate-800 bg-[#06090F] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Resource Stockpiles & Storage Capacities
            </p>
            {(
              [
                ['gold', 'Gold', profile.resources.gold_capacity, 'amber'],
                ['elixir', 'Elixir', profile.resources.elixir_capacity, 'sky'],
                ['dark_elixir', 'Dark Elixir', profile.resources.dark_elixir_capacity, 'emerald'],
              ] as const
            ).map(([key, label, cap, tone]) => (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{label}</span>
                  <div className="flex items-center gap-2 font-mono">
                    <input
                      type="number"
                      min={0}
                      max={cap}
                      value={profile.resources[key]}
                      onChange={(e) => updateResource(key, Number(e.target.value))}
                      className="h-7 w-28 rounded border border-slate-700 bg-slate-950 px-2 text-right text-xs text-slate-100"
                    />
                    <span className="text-[11px] text-slate-500">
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
            <div className="rounded-md border border-slate-800 bg-[#06090F] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Hammer className="h-3.5 w-3.5 text-cyan-400" />
                  Builders
                </span>
                <Badge variant={idleBuilders > 0 ? 'emerald' : 'amber'}>
                  {idleBuilders}/{profile.builders.length} IDLE
                </Badge>
              </div>
              <div className="mt-2 space-y-1">
                {profile.builders.map((b) => (
                  <div key={b.builder_id} className="flex justify-between gap-2 text-[11px]">
                    <span className="truncate text-slate-400">
                      #{b.builder_id} {b.current_task ?? 'Idle'}
                    </span>
                    <span
                      className={`font-mono ${
                        b.status === 'idle' ? 'text-emerald-400' : 'text-slate-300'
                      }`}
                    >
                      {b.status === 'idle' ? 'FREE' : formatHours(b.remaining_hours)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-md border border-slate-800 bg-[#06090F] p-3 text-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                    <FlaskConical className="h-3.5 w-3.5 text-cyan-400" />
                    Laboratory
                  </span>
                  <Badge variant={profile.lab.is_busy ? 'amber' : 'emerald'}>
                    {profile.lab.is_busy ? 'BUSY' : 'IDLE'}
                  </Badge>
                </div>
                <p className="mt-2 text-[11px] text-slate-300">
                  {profile.lab.is_busy
                    ? `${profile.lab.current_research ?? 'Active research'} (${formatHours(
                        profile.lab.remaining_hours,
                      )})`
                    : 'Laboratory idle — ready for spell/troop research.'}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={toggleLabBusy} className="mt-2 w-full">
                Toggle Lab State
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Heroes, Blacksmith Disclosure, War Schedule, Upgrade Candidates */}
        <div className="space-y-4 lg:col-span-7">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-slate-800 bg-[#06090F] p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Users className="h-3.5 w-3.5 text-cyan-400" />
                Hero Readiness (click to toggle upgrade)
              </p>
              <div className="space-y-1.5">
                {profile.heroes.map((h) => (
                  <button
                    key={h.name}
                    type="button"
                    onClick={() => toggleHeroUpgrading(h.name)}
                    className="flex w-full cursor-pointer items-center justify-between rounded border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-left text-xs hover:border-cyan-400/50"
                  >
                    <div>
                      <span className="font-medium text-slate-100">{h.name}</span>
                      <span className="ml-2 font-mono text-[11px] text-slate-400">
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
              <div className="rounded-md border border-slate-800 bg-[#06090F] p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Upcoming War & CWL Schedule
                </p>
                <div className="space-y-1.5">
                  {profile.war_schedule.map((w, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-slate-800/80 bg-slate-900/50 p-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-100">{w.event_name}</span>
                        <Badge variant={w.priority === 'cwl' ? 'rose' : 'info'}>
                          {w.priority.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-slate-400">
                        Starts in {formatHours(w.starts_in_hours)} · Duration{' '}
                        {formatHours(w.duration_hours)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Explicit Honest Disclosure for Blacksmith / Hero Equipment */}
              <div className="rounded-md border border-slate-800/80 bg-[#06090F]/80 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                    <Anvil className="h-3.5 w-3.5 text-slate-400" />
                    Blacksmith & Ore Telemetry
                  </span>
                  <Badge variant="neutral">UNAVAILABLE</Badge>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Hero equipment & Shiny/Glowy/Starry Ore balances are not supplied in the current
                  VillageProfile contract.
                </p>
              </div>
            </div>
          </div>

          {/* Supplied Upgrade Candidates */}
          <div className="rounded-md border border-slate-800 bg-[#06090F] p-3">
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <ListChecks className="h-3.5 w-3.5 text-cyan-400" />
              Queued Upgrade Candidates ({profile.upgrade_candidates.length})
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {profile.upgrade_candidates.map((c, idx) => (
                <div
                  key={`${c.item_name}-${idx}`}
                  className="rounded border border-slate-800/80 bg-slate-900/40 px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-100">{c.item_name}</span>
                    <span className="font-mono text-[11px] text-cyan-300">Lv.{c.target_level}</span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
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
