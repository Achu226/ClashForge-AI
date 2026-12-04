import { useCallback, useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useWarRoomContext } from '../../context/warRoomStore';
import { useLiveChange } from '../../hooks/useLiveChange';
import { formatCompactNumber } from '../../lib/utils';
import { fetchVillageHud, fetchVillageHudHistory } from '../../services/villageApi';
import type { VillageHudRecord } from '../../types/contracts';
import { DarkElixirIcon, ElixirDropIcon, GoldCoinIcon } from '../environment/VillageArtwork';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const FULL_AT = 0.9; // warn from 90% full

// One small chart per resource: gold/elixir (millions) and dark elixir (thousands) never share an axis.
const SERIES = [
  { key: 'gold', label: 'Gold', color: '#f5c542' },
  { key: 'elixir', label: 'Elixir', color: '#d946ef' },
  { key: 'dark_elixir', label: 'Dark Elixir', color: '#8b5cf6' },
] as const;

/** Builders and resources the phone bubble read from the home village screen, live, with their history. */
export function VillageHudPanel() {
  const { villageProfile } = useWarRoomContext();
  const [hud, setHud] = useState<VillageHudRecord | null | undefined>(undefined); // undefined = loading
  const [history, setHistory] = useState<VillageHudRecord[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    Promise.all([fetchVillageHud(), fetchVillageHudHistory(100)])
      .then(([latest, all]) => {
        setHud(latest);
        setHistory(all);
        setError('');
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useLiveChange('hud', load); // the phone just read the village: show it without a refresh

  // Storage size is not on the screen or in the API: it comes from the capacities typed into the Forge profile.
  const res = villageProfile?.resources;
  const full = hud && res
    ? SERIES.flatMap(({ key, label }) => {
        const cap = res[`${key}_capacity`];
        return cap > 1 && hud[key] >= FULL_AT * cap ? [`${label} ${Math.min(100, Math.round((100 * hud[key]) / cap))}% full`] : [];
      })
    : [];
  const capsKnown = !!res && SERIES.some(({ key }) => res[`${key}_capacity`] > 1);

  const stats = hud && [
    { label: 'Gold', value: formatCompactNumber(hud.gold), Icon: GoldCoinIcon },
    { label: 'Elixir', value: formatCompactNumber(hud.elixir), Icon: ElixirDropIcon },
    { label: 'Dark Elixir', value: formatCompactNumber(hud.dark_elixir), Icon: DarkElixirIcon },
    { label: 'Gems', value: formatCompactNumber(hud.gems), Icon: null },
    { label: 'Builders free', value: `${hud.builders_free} / ${hud.builders_total}`, Icon: null },
  ];
  const points = history.map((h) => ({ ...h, when: new Date(h.created_at).toLocaleString() }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Builders &amp; resources · from the phone</CardTitle>
        {hud && (
          <span className="text-[11px] text-amber-200/60">Read {new Date(hud.created_at).toLocaleString()}</span>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <p className="text-xs text-rose-300">Could not load: {error}</p>}
        {!error && hud === undefined && <p className="text-xs text-amber-200/60">Loading…</p>}
        {hud === null && (
          <p className="text-xs text-amber-200/60">
            Nothing read yet. In the phone app, tap the ⚔ bubble on your home village screen.
          </p>
        )}
        {full.length > 0 && (
          <p role="alert" className="rounded-xl border border-rose-400/60 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200">
            ⚠ Storage almost full: {full.join(' · ')}. Spend it before you lose loot.
          </p>
        )}
        {stats && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {stats.map(({ label, value, Icon }) => (
              <div key={label} className="rounded-xl border border-[#5a4c3e] bg-[#1b1510]/80 p-3">
                <p className="flex items-center gap-1.5 text-[11px] text-amber-200/70">
                  {Icon && <Icon className="h-4 w-4" />}
                  {label}
                </p>
                <p className="font-display text-lg font-bold text-amber-100">{value}</p>
              </div>
            ))}
          </div>
        )}
        {hud && !capsKnown && (
          <p className="text-[11px] text-amber-200/50">
            For "storage almost full" warnings, type your storage capacities in the Builder&apos;s Forge profile
            below: the game screen does not show them.
          </p>
        )}
        {points.length >= 2 && (
          <div className="grid gap-3 md:grid-cols-3">
            {SERIES.map(({ key, label, color }) => (
              <figure key={key} className="rounded-xl border border-[#5a4c3e] bg-[#1b1510]/80 p-3">
                <figcaption className="mb-1 text-[11px] font-bold text-amber-200/80">{label} over time</figcaption>
                <div className="h-28">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={points} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                      <CartesianGrid stroke="#3e332a" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="when" hide />
                      <YAxis width={44} tickFormatter={formatCompactNumber} stroke="#8a7a66" fontSize={10} />
                      <Tooltip
                        formatter={(v) => [Number(v).toLocaleString(), label]}
                        contentStyle={{ backgroundColor: '#1b1510', borderColor: '#5a4c3e', fontSize: '12px' }}
                        labelStyle={{ color: '#fde68a' }}
                        itemStyle={{ color: '#fef3c7' }}
                      />
                      <Line type="monotone" dataKey={key} stroke={color} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </figure>
            ))}
          </div>
        )}
        {history.length > 0 && (
          <details className="text-xs text-amber-100/80">
            <summary className="cursor-pointer text-amber-200/70">All {history.length} readings (table)</summary>
            <table className="mt-2 w-full text-left font-mono text-[11px]">
              <thead className="text-amber-200/60">
                <tr>
                  <th className="py-1">When</th>
                  <th>Gold</th>
                  <th>Elixir</th>
                  <th>Dark</th>
                  <th>Builders</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((h) => (
                  <tr key={h.upload_id} className="border-t border-[#3e332a]">
                    <td className="py-1">{new Date(h.created_at).toLocaleString()}</td>
                    <td>{h.gold.toLocaleString()}</td>
                    <td>{h.elixir.toLocaleString()}</td>
                    <td>{h.dark_elixir.toLocaleString()}</td>
                    <td>
                      {h.builders_free}/{h.builders_total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
