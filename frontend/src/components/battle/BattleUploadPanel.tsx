import { useRef, useState, type ChangeEvent } from 'react';
import { Crosshair, ImagePlus, Sparkles, Upload } from 'lucide-react';
import { getUploadedImageUrl } from '../../services/battleApi';
import type { BaseScreenshotMeta, BattleAnalysisRequest } from '../../types/contracts';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const ALL_HEROES = ['Barbarian King', 'Archer Queen', 'Grand Warden', 'Royal Champion'];

interface BattleUploadPanelProps {
  screenshot: BaseScreenshotMeta | null;
  uploading: boolean;
  analyzing: boolean;
  onUpload: (file: File) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onAnalyze: (request: BattleAnalysisRequest) => Promise<void>;
}

export function BattleUploadPanel({
  screenshot,
  uploading,
  analyzing,
  onUpload,
  onLoadSample,
  onAnalyze,
}: BattleUploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [attackerTh, setAttackerTh] = useState(15);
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImagePlus className="h-4 w-4 text-sky-400" />
          Enemy War Base Recon Input
        </CardTitle>
        <Button
          variant="secondary"
          size="sm"
          disabled={uploading || analyzing}
          onClick={() => void onLoadSample()}
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          Load Sample TH15 Base
        </Button>
      </CardHeader>
      <CardContent className="grid gap-5 lg:grid-cols-12">
        {/* Upload / Preview */}
        <div className="space-y-3 lg:col-span-6">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
          {screenshot ? (
            <div className="overflow-hidden rounded-md border border-slate-900/12 bg-white/60">
              <img
                src={getUploadedImageUrl(screenshot.upload_id)}
                alt={screenshot.filename}
                className="h-56 w-full object-contain bg-white/60"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/12 px-3 py-2 text-xs">
                <span className="font-mono text-slate-800 truncate">{screenshot.filename}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="info">
                    {screenshot.width}×{screenshot.height}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => inputRef.current?.click()}
                    disabled={uploading || analyzing}
                  >
                    Replace
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="flex h-60 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-slate-900/12 bg-white/60 p-6 text-center transition hover:border-sky-500/60 hover:bg-white/60"
            >
              <Upload className="h-7 w-7 text-sky-400" />
              <p className="text-sm font-medium text-slate-800">
                {uploading ? 'Validating image...' : 'Upload Enemy Base Screenshot'}
              </p>
              <p className="text-xs text-slate-400">
                PNG, JPEG, or WEBP · Max 10 MB · Min 64×64 px
              </p>
            </button>
          )}
        </div>

        {/* Attacker Parameters */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs">
                <span className="block font-medium text-slate-400">Attacker Town Hall</span>
                <select
                  value={attackerTh}
                  onChange={(e) => setAttackerTh(Number(e.target.value))}
                  className="h-9 w-full rounded-md border border-slate-900/12 bg-white/60 px-3 text-xs text-slate-800 focus:border-sky-400 focus:outline-none"
                >
                  {[12, 13, 14, 15, 16, 17].map((th) => (
                    <option key={th} value={th}>
                      Town Hall {th}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-xs">
                <span className="block font-medium text-slate-400">Preferred Playstyle</span>
                <select
                  value={playstyle}
                  onChange={(e) => setPlaystyle(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-900/12 bg-white/60 px-3 text-xs text-slate-800 focus:border-sky-400 focus:outline-none"
                >
                  <option value="hybrid">Balanced / Smash</option>
                  <option value="ground">Ground Smash</option>
                  <option value="air">Air / Blimp</option>
                </select>
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-400">
                Available War Heroes ({heroes.length}/4)
              </span>
              <div className="flex flex-wrap gap-2">
                {ALL_HEROES.map((hero) => {
                  const active = heroes.includes(hero);
                  return (
                    <button
                      key={hero}
                      type="button"
                      onClick={() => toggleHero(hero)}
                      className={`cursor-pointer rounded border px-2.5 py-1 text-xs transition ${
                        active
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-800'
                          : 'border-slate-900/12 bg-white/60 text-slate-500 line-through'
                      }`}
                    >
                      {hero}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="block font-medium text-slate-400">Commander Notes (optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Suspected Super Minion CC, avoid south wall..."
                className="h-9 w-full rounded-md border border-slate-900/12 bg-white/60 px-3 text-xs text-slate-800 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
              />
            </label>
          </div>

          <Button
            size="lg"
            disabled={!screenshot || uploading || analyzing}
            onClick={triggerAnalyze}
            className="w-full"
          >
            <Crosshair className="h-4 w-4" />
            {analyzing ? 'Agents Analyzing Base...' : 'Execute Multi-Agent War Analysis'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
