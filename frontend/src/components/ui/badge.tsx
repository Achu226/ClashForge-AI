import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium tracking-wide',
  {
    variants: {
      variant: {
        neutral: 'border-slate-700 bg-slate-900/90 text-slate-300',
        info: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
        emerald: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
        amber: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
        rose: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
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
