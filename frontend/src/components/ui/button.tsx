import type { ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-xs font-extrabold tracking-wide transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none active:translate-y-[2px]',
  {
    variants: {
      variant: {
        primary:
          'border-2 border-amber-700 border-b-4 bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 text-amber-950 shadow-[0_6px_16px_rgba(245,158,11,0.32),inset_0_1px_0_rgba(255,255,255,0.6)] hover:brightness-105 hover:-translate-y-0.5 active:border-b-2',
        secondary:
          'border-2 border-[#5b4d3f] border-b-4 bg-gradient-to-b from-[#3d332a] to-[#29221c] text-amber-100 shadow-[0_4px_12px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,236,179,0.18)] hover:border-amber-500/70 hover:text-white hover:-translate-y-0.5 active:border-b-2',
        emerald:
          'border-2 border-emerald-800 border-b-4 bg-gradient-to-b from-emerald-400 to-emerald-600 text-emerald-950 shadow-[0_6px_16px_rgba(16,185,129,0.3),inset_0_1px_0_rgba(255,255,255,0.5)] hover:brightness-105 hover:-translate-y-0.5 active:border-b-2',
        ghost:
          'rounded-lg border border-transparent text-amber-100/85 hover:border-amber-500/30 hover:bg-amber-500/10 hover:text-amber-50',
        warning:
          'border-2 border-rose-800 border-b-4 bg-gradient-to-b from-rose-500 to-rose-700 text-white shadow-[0_6px_16px_rgba(244,63,94,0.28),inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105 active:border-b-2',
      },
      size: {
        sm: 'h-8 px-3 text-[11px]',
        md: 'h-9 px-4 text-xs',
        lg: 'h-11 px-5 text-sm',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
