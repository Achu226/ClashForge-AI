import { useMemo, useState } from 'react';
import {
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Info,
  Layers,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getUploadedImageUrl } from '../../services/battleApi';
import type {
  BaseScreenshotMeta,
  BattleAnalysisResponse,
  DefenseDetection,
  DeploymentPhase,
} from '../../types/contracts';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

interface TacticalBaseCanvasProps {
  screenshot: BaseScreenshotMeta | null;
  analysis: BattleAnalysisResponse | null;
  analyzing: boolean;
}

interface SectorAnchor {
  xPct: number;
  yPct: number;
  label: string;
}

function mapSectorToAnchor(sectorText: string): SectorAnchor {
  const s = sectorText.toLowerCase();
  if (s.includes('center') || s.includes('core')) {
    return { xPct: 50, yPct: 52, label: 'Core' };
  }
  if (s.includes('11') || s.includes('northwest')) {
    return { xPct: 28, yPct: 24, label: '11h NW' };
  }
  if (s.includes('10')) {
    return { xPct: 20, yPct: 32, label: '10h WNW' };
  }
  if (s.includes('12') || s.includes('north')) {
    return { xPct: 50, yPct: 16, label: '12h N' };
  }
  if (s.includes('1 ') || s.includes('1–') || s.includes('1-') || s.includes('moat')) {
    return { xPct: 68, yPct: 22, label: '1h NE' };
  }
  if (s.includes('2')) {
    return { xPct: 78, yPct: 34, label: '2h ENE' };
  }
  if (s.includes('3') || s.includes('east')) {
    return { xPct: 84, yPct: 50, label: '3h E' };
  }
  if (s.includes('5') || s.includes('4') || s.includes('southeast')) {
    return { xPct: 74, yPct: 76, label: '5h SE' };
  }
  if (s.includes('6') || s.includes('south')) {
    return { xPct: 50, yPct: 84, label: '6h S' };
  }
  if (s.includes('7') || s.includes('southwest')) {
    return { xPct: 28, yPct: 76, label: '7h SW' };
  }
  if (s.includes('9') || s.includes('west')) {
    return { xPct: 16, yPct: 50, label: '9h W' };
  }
  return { xPct: 50, yPct: 50, label: 'Sector' };
}

export function TacticalBaseCanvas({
  screenshot,
  analysis,
  analyzing,
}: TacticalBaseCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [showDefenses, setShowDefenses] = useState(true);
  const [showVectors, setShowVectors] = useState(true);
  const [showUncertainty, setShowUncertainty] = useState(true);
  const [selectedDefense, setSelectedDefense] = useState<DefenseDetection | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<DeploymentPhase | null>(null);

  const imageUploadId = screenshot?.upload_id ?? analysis?.upload_id ?? null;
  const imageUrl = imageUploadId ? getUploadedImageUrl(imageUploadId) : null;

  const defenses = analysis?.scout_report.defenses ?? [];
  const phases = analysis?.final_blueprint.approved_strategy.phases ?? [];
  const spells = analysis?.final_blueprint.approved_strategy.spells ?? [];

  const activeSelection = useMemo(() => {
    if (selectedDefense) {
      return {
        kind:
          selectedDefense.category === 'trap_zone' || selectedDefense.confidence < 0.65
            ? 'inferred'
            : 'observed',
        title: selectedDefense.name,
        sector: selectedDefense.sector,
        detail: selectedDefense.evidence_note,
        meta: `Confidence ${Math.round(selectedDefense.confidence * 100)}% · Threat ${selectedDefense.threat_level.toUpperCase()}${
          selectedDefense.estimated_level ? ` · Est. Lv.${selectedDefense.estimated_level}` : ''
        }`,
      };
    }
    if (selectedPhase) {
      return {
        kind: 'recommendation',
        title: `Phase ${selectedPhase.phase_number}: ${selectedPhase.title}`,
        sector: selectedPhase.entry_sector,
        detail: `${selectedPhase.objective} — Units: ${selectedPhase.units_used.join(', ')}`,
        meta: selectedPhase.timing_note ?? 'Tactical Phase',
      };
    }
    return null;
  }, [selectedDefense, selectedPhase]);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-wrap gap-2">
        <CardTitle className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-amber-400" />
          Spyglass War Map Canvas
        </CardTitle>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant={showDefenses ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowDefenses((v) => !v)}
          >
            <Eye className="h-3 w-3 text-sky-300" />
            Defenses
          </Button>
          <Button
            variant={showVectors ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowVectors((v) => !v)}
          >
            <Crosshair className="h-3 w-3 text-emerald-300" />
            Entry Vectors
          </Button>
          <Button
            variant={showUncertainty ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowUncertainty((v) => !v)}
          >
            <EyeOff className="h-3 w-3 text-amber-300" />
            Threat Zones
          </Button>
          <div className="ml-1 flex items-center rounded-lg border-2 border-[#594736] bg-[#1a140f]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              className="cursor-pointer p-1.5 text-amber-200/70 hover:text-white"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 font-mono text-[10px] font-bold text-amber-100">{zoom}x</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.25).toFixed(2))))}
              className="cursor-pointer p-1.5 text-amber-200/70 hover:text-white"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Main Recon Viewport */}
        <div className="relative flex min-h-[380px] items-center justify-center overflow-auto rounded-xl border-2 border-[#4d3f31] bg-[#15110d] shadow-inner">
          {imageUrl ? (
            <div
              className="relative inline-block transition-transform duration-200"
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            >
              <img
                src={imageUrl}
                alt={screenshot?.filename ?? 'Enemy War Base'}
                className="max-h-[440px] w-full rounded object-contain select-none"
              />

              {/* Subtle Sector Compass Crosshairs */}
              <div className="pointer-events-none absolute inset-0 rounded border border-amber-400/25">
                <span className="absolute left-1/2 top-1 -translate-x-1/2 rounded-full bg-[#1a140f]/90 px-2 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                  12H · N
                </span>
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-[#1a140f]/90 px-2 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                  6H · S
                </span>
                <span className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#1a140f]/90 px-2 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                  9H · W
                </span>
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#1a140f]/90 px-2 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                  3H · E
                </span>
              </div>

              {/* Sector-Mapped Defense Markers */}
              {defenses.map((def, idx) => {
                const isInferred = def.category === 'trap_zone' || def.confidence < 0.65;
                if (isInferred && !showUncertainty) return null;
                if (!isInferred && !showDefenses) return null;

                const anchor = mapSectorToAnchor(def.sector);
                const offset = (idx % 3) * 4 - 4;
                const isSelected = selectedDefense?.name === def.name;

                return (
                  <button
                    key={`${def.name}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedPhase(null);
                      setSelectedDefense(def);
                    }}
                    style={{
                      left: `${Math.min(90, Math.max(10, anchor.xPct + offset))}%`,
                      top: `${Math.min(88, Math.max(12, anchor.yPct + offset))}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-lg border-2 px-2 py-0.5 font-mono text-[10px] font-bold shadow-lg backdrop-blur-sm transition hover:scale-105 ${
                      isInferred
                        ? 'border-amber-400 bg-amber-950/90 text-amber-200'
                        : def.threat_level === 'high'
                          ? 'border-rose-400 bg-rose-950/90 text-rose-100'
                          : 'border-sky-400 bg-slate-950/90 text-sky-200'
                    } ${isSelected ? 'ring-2 ring-white' : ''}`}
                    title={`${def.name} (${def.sector})`}
                  >
                    {def.name}
                  </button>
                );
              })}

              {/* Sector-Mapped Attack Entry Vectors */}
              {showVectors &&
                phases.map((phase) => {
                  const anchor = mapSectorToAnchor(phase.entry_sector);
                  const isSelected = selectedPhase?.phase_number === phase.phase_number;
                  return (
                    <button
                      key={`phase-${phase.phase_number}`}
                      type="button"
                      onClick={() => {
                        setSelectedDefense(null);
                        setSelectedPhase(phase);
                      }}
                      style={{
                        left: `${anchor.xPct}%`,
                        top: `${Math.min(92, anchor.yPct + 8)}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 border-emerald-400 bg-emerald-950/95 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-200 shadow-lg transition hover:scale-105 ${
                        isSelected ? 'ring-2 ring-white' : ''
                      }`}
                    >
                      P{phase.phase_number} ENTRY · {anchor.label}
                    </button>
                  );
                })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 p-8 text-center">
              <Layers className="h-9 w-9 text-amber-400/50" />
              <p className="font-display text-base font-bold text-amber-100">No War Base Staged</p>
              <p className="max-w-sm text-xs text-amber-100/65">
                Upload an enemy base screenshot or load the TH15 sample base on the left to unlock
                Scout sector mapping and attack vector overlays.
              </p>
            </div>
          )}

          {analyzing && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#140f0a]/80 backdrop-blur-[2px]">
              <div className="fantasy-stone-panel rounded-2xl px-5 py-4 text-center">
                <p className="font-display text-sm font-bold uppercase tracking-wider text-amber-300">
                  Scouting Base Sectors...
                </p>
                <p className="mt-1 text-[11px] text-amber-100/75">
                  Awaiting Eagle Scout, Warlord, Iron Critic, and Grand Archmage
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Legend & Coordinate Honesty Notice */}
        <div className="fantasy-parchment flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-rose-200">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              High-Threat Defense
            </span>
            <span className="flex items-center gap-1.5 text-sky-200">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              Defense Detection
            </span>
            <span className="flex items-center gap-1.5 text-amber-200">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              Trap / Low-Conf Zone
            </span>
            <span className="flex items-center gap-1.5 text-emerald-200">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Attack Entry Vector
            </span>
          </div>
          <span className="flex items-center gap-1 font-mono text-[10px] text-amber-200/65">
            <Info className="h-3 w-3" />
            Sector-mapped overlay
          </span>
        </div>

        {/* Selected Node Inspector */}
        {activeSelection && (
          <div className="rounded-xl border-2 border-amber-400/50 bg-[#231b14] p-3 text-xs shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    activeSelection.kind === 'observed'
                      ? 'info'
                      : activeSelection.kind === 'inferred'
                        ? 'amber'
                        : 'emerald'
                  }
                >
                  {activeSelection.kind.toUpperCase()}
                </Badge>
                <span className="font-display font-bold text-amber-50">{activeSelection.title}</span>
              </div>
              <span className="font-mono text-[11px] font-bold text-amber-300">
                {activeSelection.sector}
              </span>
            </div>
            <p className="mt-1.5 text-amber-100/85">{activeSelection.detail}</p>
            <p className="mt-1 font-mono text-[10px] text-amber-200/65">{activeSelection.meta}</p>
          </div>
        )}

        {/* Funnel & Spell Recommendations Strip */}
        {analysis && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="fantasy-parchment rounded-xl p-3 text-xs">
              <p className="mb-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Scout Vulnerabilities &amp; Funnel Targets
              </p>
              <ul className="space-y-1 text-amber-100/85">
                {analysis.scout_report.key_vulnerabilities.map((v, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{v}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="fantasy-parchment rounded-xl p-3 text-xs">
              <p className="mb-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-fuchsia-300">
                Recommended Spell Placement
              </p>
              <div className="space-y-1">
                {spells.map((s, i) => (
                  <div key={i} className="flex items-start justify-between gap-2 text-amber-100/85">
                    <span>
                      <span className="font-bold text-amber-50">{s.name}:</span> {s.purpose}
                    </span>
                    <span className="font-mono font-bold text-fuchsia-300">×{s.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
