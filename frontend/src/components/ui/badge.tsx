import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight backdrop-blur-md',
  {
    variants: {
      variant: {
        neutral: 'border-slate-900/10 bg-white/60 text-slate-700',
        info: 'border-sky-500/25 bg-sky-500/12 text-sky-800',
        emerald: 'border-emerald-600/25 bg-emerald-500/12 text-emerald-800',
        amber: 'border-amber-600/30 bg-amber-500/15 text-amber-900',
        rose: 'border-rose-500/30 bg-rose-500/12 text-rose-800',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
