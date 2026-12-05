import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorAlert } from '../components/shared/StatusIndicators';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { useLiveChange } from '../hooks/useLiveChange';
import { fetchLinkedAccounts, fetchPlayer, fetchPlayerWar, unlinkAccount } from '../services/playerApi';
import { fetchVillageHud } from '../services/villageApi';
import type { PlayerAccount, PlayerWar, VillageHudRecord } from '../types/contracts';

// Linked accounts live in the backend, shared with the phone app; this browser only remembers which one is shown.
const CURRENT_KEY = 'clashforge.currentTag';

const GROUPS = ['heroes', 'equipment', 'pets', 'troops', 'spells', 'sieges'] as const;

function warText(w: PlayerWar | null): string {
  if (!w) return 'Clan war: unknown.';
  const hours = w.hours_left == null ? '' : ` · ${Math.round(w.hours_left)} h left`;
  switch (w.state) {
    case 'noClan':
      return 'Join a clan: your war shows here.';
    case 'private':
      return "Your clan's war log is private, so the war can't be read.";
    case 'preparation':
      return `Preparation day vs ${w.opponent}${hours}.`;
    case 'inWar':
      return w.in_war
        ? `Battle day vs ${w.opponent}: ${w.attacks_left} attack(s) left${hours}.`
        : `Battle day vs ${w.opponent} (you are not in the lineup).`;
    case 'warEnded':
      return `War vs ${w.opponent} has ended.`;
    default:
      return 'Your clan is not in a war.';
  }
}

export function AccountPage() {
  const [accounts, setAccounts] = useState<Record<string, PlayerAccount>>({});
  const [tag, setTag] = useState(() => localStorage.getItem(CURRENT_KEY));
  const [war, setWar] = useState<PlayerWar | null>(null);
  const [hud, setHud] = useState<VillageHudRecord | null>(null);
  const [input, setInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The shown account: the remembered one if still linked, else the most recently refreshed.
  const current = tag && accounts[tag] ? tag : (Object.keys(accounts)[0] ?? null);
  const acc = current ? accounts[current] : undefined;
  const loaded = useRef<string | null>(null); // the account whose fresh data was last fetched

  useEffect(() => {
    if (current) localStorage.setItem(CURRENT_KEY, current);
  }, [current]);

  const loadList = useCallback(() => {
    fetchLinkedAccounts()
      .then((list) => setAccounts(Object.fromEntries(list.map((a) => [a.tag, a]))))
      .catch((e: Error) => setError(e.message));
  }, []);
  const loadHud = useCallback(() => {
    fetchVillageHud().then(setHud).catch(() => setHud(null));
  }, []);
  useEffect(loadList, [loadList]);
  useEffect(loadHud, [loadHud]);
  useLiveChange('accounts', loadList); // linked or unlinked on the phone
  useLiveChange('hud', loadHud);

  function refresh(t: string) {
    setBusy(true);
    setError('');
    void load(t);
  }

  async function load(t: string) {
    try {
      const fresh = await fetchPlayer(t); // the backend saves it as linked, for the phone too
      loaded.current = fresh.tag;
      // newest first, like the backend's list
      setAccounts((a) => ({ [fresh.tag]: fresh, ...Object.fromEntries(Object.entries(a).filter(([k]) => k !== fresh.tag)) }));
      setTag(fresh.tag);
      setAdding(false);
      setInput('');
      setWar(await fetchPlayerWar(fresh.tag).catch(() => null)); // war is a bonus; the profile still counts
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Fresh data (and the war) once for the shown account; load() itself sets no state before its first await.
  useEffect(() => {
    if (current && current !== loaded.current) {
      loaded.current = current;
      void load(current);
    }
     
  }, [current]);

  async function unlink() {
    if (!acc) return;
    try {
      await unlinkAccount(acc.tag); // on every device
      const rest = { ...accounts };
      delete rest[acc.tag];
      setAccounts(rest);
      setTag(null);
      setWar(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const others = Object.values(accounts).filter((a) => a.tag !== current);

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Chief's Hall: your account</h1>
      {error && <ErrorAlert message={error} />}

      <Card>
        <CardHeader>
          <CardTitle>{acc && !adding ? 'My Account' : 'Link your account'}</CardTitle>
          {acc && !adding && (
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => refresh(acc.tag)}>
                {busy ? 'Refreshing…' : 'Refresh'}
              </Button>
              <Button size="sm" variant="ghost" onClick={unlink}>
                Unlink
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {(!acc || adding) && (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (input.trim()) void refresh(input.trim());
              }}
            >
              <label htmlFor="player-tag" className="w-full text-xs text-slate-600">
                Any Clash of Clans account works: the player tag is under the name in the in-game profile.
              </label>
              <input
                id="player-tag"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="#ABC123XYZ"
                className="h-9 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 font-mono text-sm text-slate-700 outline-none transition-colors focus:border-amber-400/70"
              />
              <Button type="submit" disabled={busy || !input.trim()}>
                {busy ? 'Linking…' : 'Link account'}
              </Button>
              {adding && (
                <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                  Cancel
                </Button>
              )}
            </form>
          )}

          {acc && !adding && (
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-4 border-amber-700 bg-gradient-to-b from-amber-300 to-amber-600 text-amber-950">
                <span className="text-[10px] font-bold">TH</span>
                <span className="font-display text-2xl font-bold leading-none">{acc.town_hall}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-bold text-slate-800">{acc.name}</p>
                <p className="font-mono text-xs text-slate-600">{acc.tag}</p>
                {acc.clan && (
                  <p className="text-xs text-slate-800">
                    {acc.clan}
                    {acc.role ? ` · ${acc.role}` : ''}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="amber">🏆 {acc.trophies} (best {acc.best_trophies})</Badge>
                <Badge variant="amber">⭐ {acc.war_stars} war stars</Badge>
                <Badge>XP {acc.exp_level}</Badge>
                {acc.league && <Badge variant="info">{acc.league}</Badge>}
              </div>
            </div>
          )}

          {(others.length > 0 || (acc && !adding)) && (
            <div className="flex flex-wrap gap-2">
              {others.map((a) => (
                <Button key={a.tag} size="sm" variant="secondary" disabled={busy} onClick={() => refresh(a.tag)}>
                  {a.name} · TH{a.town_hall}
                </Button>
              ))}
              {acc && !adding && (
                <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
                  + Add account
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {acc && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Town Hall {acc.town_hall} progress</CardTitle>
              <Badge variant={acc.progress.pct === 100 ? 'emerald' : 'neutral'}>
                {acc.progress.pct === 100 ? 'Maxed!' : `${acc.progress.pct}%`}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-slate-600">
                {acc.progress.level} / {acc.progress.max} levels, compared with the highest level in the game.
              </p>
              {GROUPS.filter((g) => acc.groups[g].max > 0).map((g) => (
                <div key={g}>
                  <div className="mb-1 flex justify-between text-xs capitalize text-slate-800">
                    <span>{g}</span>
                    <span className="font-mono">{acc.groups[g].pct}%</span>
                  </div>
                  <Progress value={acc.groups[g].pct} tone="amber" />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-5">
            <StartNowCard account={acc} hud={hud} />

            <Card>
              <CardHeader>
                <CardTitle>Main upgrades</CardTitle>
              </CardHeader>
              <CardContent>
                {acc.tasks.length ? (
                  <ul className="list-disc space-y-1 pl-4 text-sm text-slate-900">
                    {acc.tasks.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-800">Everything the API shows is maxed.</p>
                )}
                <p className="mt-3 text-[11px] text-slate-600">
                  Buildings and walls are not in the official API, so they are not listed.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Clan war</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-slate-900">{warText(war)}</p>
                {war?.my_attacks?.map((a, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    <span className="text-amber-800" aria-label={`${a.stars} stars`}>
                      {'★'.repeat(a.stars) + '☆'.repeat(3 - a.stars)}
                    </span>
                    <span className="text-slate-900">
                      {a.destruction}% on {a.defender}
                    </span>
                    {a.defender_th != null && <span className="text-xs text-slate-600">TH{a.defender_th}</span>}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

/** What to start right now: free builders (read by the phone bubble) matched with the account's next upgrades. */
function StartNowCard({ account, hud }: { account: PlayerAccount; hud: VillageHudRecord | null }) {
  const builderTasks = account.tasks.filter((t) => t.startsWith('Builder:'));
  const otherTasks = account.tasks.filter((t) => !t.startsWith('Builder:'));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Start now</CardTitle>
        {hud && <span className="text-[11px] text-slate-600">village read {new Date(hud.created_at).toLocaleString()}</span>}
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-900">
        {!hud ? (
          <p className="text-slate-800">
            Tap the ⚔ bubble on your home village in the phone app: then this shows which upgrades you can start.
          </p>
        ) : (
          <>
            <p>
              {hud.builders_free > 0
                ? `${hud.builders_free} of ${hud.builders_total} builders free.`
                : `All ${hud.builders_total} builders are busy.`}{' '}
              You have {hud.gold.toLocaleString()} gold, {hud.elixir.toLocaleString()} elixir and{' '}
              {hud.dark_elixir.toLocaleString()} dark elixir.
            </p>
            {hud.builders_free > 0 && builderTasks.length > 0 && (
              <ul className="list-disc pl-4">
                {builderTasks.slice(0, hud.builders_free).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            {otherTasks.length > 0 && (
              <p className="text-slate-800">
                When the lab, pet house or blacksmith is free: {otherTasks.map((t) => t.split(': ')[1]).join(' · ')}.
              </p>
            )}
          </>
        )}
        <p className="text-[11px] text-slate-600">
          Upgrade costs are not in the official API, so check the price in game before you start. The village
          reading is from the last village the bubble saw.
        </p>
      </CardContent>
    </Card>
  );
}
