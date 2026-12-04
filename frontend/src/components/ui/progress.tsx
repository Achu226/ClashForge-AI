import { cn } from '../../lib/utils';

interface ProgressProps {
  value: number;
  max?: number;
  tone?: 'sky' | 'emerald' | 'amber' | 'rose';
  className?: string;
}

const toneClasses: Record<NonNullable<ProgressProps['tone']>, string> = {
  sky: 'bg-sky-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
};

export function Progress({ value, max = 100, tone = 'sky', className }: ProgressProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-slate-800', className)}>
      <div
        className={cn('h-full rounded-full transition-all duration-500', toneClasses[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
