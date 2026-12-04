import { useRef, useState, type ChangeEvent } from 'react';
import { Crosshair, History, ImagePlus, Sparkles, Swords, Upload } from 'lucide-react';
import type {
  BaseScreenshotMeta,
  BattleAnalysisRequest,
  BattleHistoryItem,
  VillageProfile,
} from '../../types/contracts';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const ALL_HEROES = ['Barbarian King', 'Archer Queen', 'Grand Warden', 'Royal Champion'];

interface BattleConfigPanelProps {
  screenshot: BaseScreenshotMeta | null;
  villageProfile: VillageProfile | null;
  history: BattleHistoryItem[];
  activeRunId?: string;
  uploading: boolean;
  analyzing: boolean;
  onUpload: (file: File) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onAnalyze: (request: BattleAnalysisRequest) => Promise<void>;
  onLoadRun: (runId: string) => Promise<void>;
}

export function BattleConfigPanel({
  screenshot,
  villageProfile,
  history,
  activeRunId,
  uploading,
  analyzing,
  onUpload,
  onLoadSample,
  onAnalyze,
  onLoadRun,
}: BattleConfigPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [attackerTh, setAttackerTh] = useState<number>(villageProfile?.town_hall_level ?? 15);
  const [heroes, setHeroes] = useState<string[]>(ALL_HEROES);
  const [playstyle, setPlaystyle] = useState('hybrid');
  const [notes, setNotes] = useState('');

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void onUpload(file);
    }
  };

  const toggleHero = (hero: string) => {
    setHeroes((prev) =>
      prev.includes(hero) ? prev.filter((item) => item !== hero) : [...prev, hero],
    );
  };

  const syncFromVillage = () => {
    if (!villageProfile) return;
    setAttackerTh(villageProfile.town_hall_level);
    const awakeHeroes = villageProfile.heroes
      .filter((h) => !h.is_upgrading)
      .map((h) => h.name);
    setHeroes(awakeHeroes);
  };

  const triggerAnalyze = () => {
    if (!screenshot) return;
    void onAnalyze({
      upload_id: screenshot.upload_id,
      attacker_town_hall: attackerTh,
      available_heroes: heroes,
      preferred_playstyle: playstyle,
      notes: notes.trim() || null,
    });
  };

  const coreTroops = villageProfile?.troops_and_spells.slice(0, 6) ?? [];

  return (
    <div className="space-y-4">
      <Card className="border-slate-800/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImagePlus className="h-4 w-4 text-cyan-400" />
            Battle Configuration
          </CardTitle>
          <Button
            variant="secondary"
            size="sm"
            disabled={uploading || analyzing}
            onClick={() => void onLoadSample()}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Sample TH15
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading || analyzing}
            className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-700 bg-[#060A12] px-4 py-4 text-center transition hover:border-cyan-400/60 hover:bg-slate-900/50"
          >
            <Upload className="h-5 w-5 text-cyan-400" />
            <span className="text-xs font-medium text-slate-200">
              {uploading
                ? 'Validating screenshot...'
                : screenshot
                  ? `Staged: ${screenshot.filename}`
                  : 'Upload Enemy War Base'}
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              {screenshot
                ? `${screenshot.width}×${screenshot.height}px · ${(
                    screenshot.size_bytes / 1024
                  ).toFixed(0)} KB · Click to replace`
                : 'PNG / JPEG / WEBP · Max 10 MB'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="block text-[11px] font-medium text-slate-400">Attacker TH</span>
              <select
                value={attackerTh}
                onChange={(e) => setAttackerTh(Number(e.target.value))}
                className="h-9 w-full rounded border border-slate-700 bg-[#06090F] px-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {[12, 13, 14, 15, 16, 17].map((th) => (
                  <option key={th} value={th}>
                    Town Hall {th}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="block text-[11px] font-medium text-slate-400">Playstyle</span>
              <select
                value={playstyle}
                onChange={(e) => setPlaystyle(e.target.value)}
                className="h-9 w-full rounded border border-slate-700 bg-[#06090F] px-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                <option value="hybrid">Balanced / Hybrid</option>
                <option value="ground">Ground Smash</option>
                <option value="air">Air / Blimp</option>
              </select>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">
                Available Heroes ({heroes.length}/4)
              </span>
              {villageProfile && (
                <button
                  type="button"
                  onClick={syncFromVillage}
                  className="cursor-pointer font-mono text-[10px] text-cyan-400 hover:underline"
                >
                  Sync from Village
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ALL_HEROES.map((hero) => {
                const active = heroes.includes(hero);
                return (
                  <button
                    key={hero}
                    type="button"
                    onClick={() => toggleHero(hero)}
                    className={`cursor-pointer rounded border px-2 py-1.5 text-left text-[11px] transition ${
                      active
                        ? 'border-cyan-500/55 bg-cyan-500/12 text-cyan-200'
                        : 'border-slate-800 bg-slate-900/50 text-slate-500 line-through'
                    }`}
                  >
                    {hero}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Village Army / Troop Levels (read-only context from SQLite) */}
          <div className="rounded-md border border-slate-800 bg-[#06090F] p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Swords className="h-3 w-3 text-cyan-400" />
                Roster Levels
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {villageProfile ? `TH${villageProfile.town_hall_level} Profile` : 'Unavailable'}
              </span>
            </div>
            {coreTroops.length > 0 ? (
              <div className="grid grid-cols-2 gap-1 text-[11px]">
                {coreTroops.map((u) => (
                  <div
                    key={u.name}
                    className="flex items-center justify-between rounded bg-slate-900/70 px-2 py-1"
                  >
                    <span className="truncate text-slate-300">{u.name}</span>
                    <span className="font-mono text-cyan-300">Lv.{u.current_level}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                No saved village troop profile loaded.
              </p>
            )}
          </div>

          <label className="block space-y-1 text-xs">
            <span className="block text-[11px] font-medium text-slate-400">Commander Notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Suspected Super Minion CC, protect Warden..."
              className="w-full rounded border border-slate-700 bg-[#06090F] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
            />
          </label>

          <Button
            size="lg"
            disabled={!screenshot || uploading || analyzing}
            onClick={triggerAnalyze}
            className="w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300"
          >
            <Crosshair className="h-4 w-4" />
            {analyzing ? 'Running War Room Pipeline...' : 'Start Battle Analysis'}
          </Button>
        </CardContent>
      </Card>

      {/* Recent Battle Runs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-cyan-400" />
            Saved Briefings ({history.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 max-h-60 overflow-y-auto">
          {history.length === 0 ? (
            <p className="text-xs text-slate-500">No archived battle briefings yet.</p>
          ) : (
            history.map((item) => {
              const selected = item.run_id === activeRunId;
              return (
                <button
                  key={item.run_id}
                  type="button"
                  onClick={() => void onLoadRun(item.run_id)}
                  className={`w-full cursor-pointer rounded border px-2.5 py-2 text-left text-xs transition ${
                    selected
                      ? 'border-cyan-400/60 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#06090F] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-slate-100">
                      {item.strategy_name}
                    </span>
                    <Badge variant={item.is_mock ? 'amber' : 'info'}>
                      {item.confidence_level.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {item.filename} · TH{item.estimated_town_hall ?? '?'}
                  </p>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
