import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border-2 px-2.5 py-0.5 text-[11px] font-bold tracking-wide shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]',
  {
    variants: {
      variant: {
        neutral: 'border-[#5a4c3e] bg-[#2a221b] text-amber-100/90',
        info: 'border-sky-400/60 bg-sky-950/80 text-sky-200',
        emerald: 'border-emerald-400/65 bg-emerald-950/80 text-emerald-200',
        amber: 'border-amber-400/70 bg-amber-950/80 text-amber-200',
        rose: 'border-rose-400/70 bg-rose-950/80 text-rose-200',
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
