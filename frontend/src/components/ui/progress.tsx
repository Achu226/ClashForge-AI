import { cn } from '../../lib/utils';

interface ProgressProps {
  value: number;
  max?: number;
  tone?: 'sky' | 'emerald' | 'amber' | 'rose' | 'elixir';
  className?: string;
}

const toneClasses: Record<NonNullable<ProgressProps['tone']>, string> = {
  sky: 'bg-gradient-to-r from-sky-500 to-cyan-300 shadow-[0_0_10px_rgba(56,189,248,0.45)]',
  emerald: 'bg-gradient-to-r from-emerald-500 to-lime-300 shadow-[0_0_10px_rgba(34,197,94,0.45)]',
  amber: 'bg-gradient-to-r from-amber-500 to-yellow-300 shadow-[0_0_10px_rgba(251,191,36,0.45)]',
  rose: 'bg-gradient-to-r from-rose-600 to-pink-400 shadow-[0_0_10px_rgba(244,63,94,0.45)]',
  elixir: 'bg-gradient-to-r from-fuchsia-600 to-pink-400 shadow-[0_0_10px_rgba(217,70,239,0.45)]',
};

export function Progress({ value, max = 100, tone = 'sky', className }: ProgressProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div
      className={cn(
        'relative h-2.5 w-full overflow-hidden rounded-full border border-slate-900/10 bg-slate-900/10 shadow-inner',
        className,
      )}
    >
      <div
        className={cn('relative h-full rounded-full transition-all duration-500', toneClasses[tone])}
        style={{ width: `${pct}%` }}
      >
        <span className="absolute inset-x-0 top-0 h-[40%] rounded-full bg-white/30" />
      </div>
    </div>
  );
}
