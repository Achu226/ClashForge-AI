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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImagePlus className="h-4 w-4 text-amber-400" />
            War Camp Briefing
          </CardTitle>
          <Button
            variant="secondary"
            size="sm"
            disabled={uploading || analyzing}
            onClick={() => void onLoadSample()}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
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
            className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#6b533b] bg-[#1a140f]/90 px-4 py-4 text-center transition hover:border-amber-400/80 hover:bg-[#261d15]"
          >
            <Upload className="h-5 w-5 text-amber-400" />
            <span className="font-display text-xs font-bold text-amber-100">
              {uploading
                ? 'Inspecting war map...'
                : screenshot
                  ? `Staged: ${screenshot.filename}`
                  : 'Upload Enemy War Base'}
            </span>
            <span className="font-mono text-[10px] text-amber-200/60">
              {screenshot
                ? `${screenshot.width}×${screenshot.height}px · ${(
                    screenshot.size_bytes / 1024
                  ).toFixed(0)} KB · Click to replace`
                : 'PNG / JPEG / WEBP · Max 10 MB'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="block text-[11px] font-bold text-amber-200/80">Attacker TH</span>
              <select
                value={attackerTh}
                onChange={(e) => setAttackerTh(Number(e.target.value))}
                className="h-9 w-full rounded-lg border-2 border-[#594736] bg-[#1a140f] px-2.5 text-xs font-semibold text-amber-50 focus:border-amber-400 focus:outline-none"
              >
                {[12, 13, 14, 15, 16, 17].map((th) => (
                  <option key={th} value={th}>
                    Town Hall {th}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="block text-[11px] font-bold text-amber-200/80">Playstyle</span>
              <select
                value={playstyle}
                onChange={(e) => setPlaystyle(e.target.value)}
                className="h-9 w-full rounded-lg border-2 border-[#594736] bg-[#1a140f] px-2.5 text-xs font-semibold text-amber-50 focus:border-amber-400 focus:outline-none"
              >
                <option value="hybrid">Balanced / Hybrid</option>
                <option value="ground">Ground Smash</option>
                <option value="air">Air / Blimp</option>
              </select>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-200/80">
                Available Heroes ({heroes.length}/4)
              </span>
              {villageProfile && (
                <button
                  type="button"
                  onClick={syncFromVillage}
                  className="cursor-pointer font-mono text-[10px] font-bold text-amber-300 hover:underline"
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
                    className={`cursor-pointer rounded-lg border-2 px-2.5 py-1.5 text-left text-[11px] font-bold transition ${
                      active
                        ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
                        : 'border-[#3d3126] bg-[#18130e] text-amber-100/35 line-through'
                    }`}
                  >
                    {hero}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Village Army / Troop Levels */}
          <div className="fantasy-parchment rounded-xl p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
                <Swords className="h-3 w-3 text-amber-400" />
                Barracks Roster Levels
              </span>
              <span className="font-mono text-[10px] text-amber-200/60">
                {villageProfile ? `TH${villageProfile.town_hall_level} Profile` : 'Unavailable'}
              </span>
            </div>
            {coreTroops.length > 0 ? (
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {coreTroops.map((u) => (
                  <div
                    key={u.name}
                    className="flex items-center justify-between rounded-lg border border-[#4b3c2e] bg-[#18120d] px-2 py-1"
                  >
                    <span className="truncate text-amber-100/85">{u.name}</span>
                    <span className="font-mono font-bold text-amber-300">Lv.{u.current_level}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-amber-100/55">
                No saved village troop profile loaded.
              </p>
            )}
          </div>

          <label className="block space-y-1 text-xs">
            <span className="block text-[11px] font-bold text-amber-200/80">Commander Notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Suspected Super Minion CC, protect Warden..."
              className="w-full rounded-lg border-2 border-[#594736] bg-[#1a140f] px-2.5 py-2 text-xs text-amber-50 placeholder:text-amber-200/35 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <Button
            size="lg"
            disabled={!screenshot || uploading || analyzing}
            onClick={triggerAnalyze}
            className="w-full"
          >
            <Crosshair className="h-4 w-4" />
            {analyzing ? 'Council Planning Raid...' : 'Start Battle Analysis'}
          </Button>
        </CardContent>
      </Card>

      {/* Recent Battle Runs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-amber-400" />
            Saved Raid Scrolls ({history.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="max-h-60 space-y-1.5 overflow-y-auto">
          {history.length === 0 ? (
            <p className="text-xs text-amber-100/55">No archived battle briefings yet.</p>
          ) : (
            history.map((item) => {
              const selected = item.run_id === activeRunId;
              return (
                <button
                  key={item.run_id}
                  type="button"
                  onClick={() => void onLoadRun(item.run_id)}
                  className={`w-full cursor-pointer rounded-xl border-2 px-3 py-2 text-left text-xs transition ${
                    selected
                      ? 'border-amber-400/80 bg-amber-500/15'
                      : 'border-[#4a3c2f] bg-[#1b1510] hover:border-amber-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-display font-bold text-amber-50">
                      {item.strategy_name}
                    </span>
                    <Badge variant={item.is_mock ? 'amber' : 'info'}>
                      {item.confidence_level.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-amber-200/65">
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
