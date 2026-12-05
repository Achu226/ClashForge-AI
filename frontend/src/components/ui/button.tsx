import type { ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-xs font-semibold tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none active:scale-[0.98]',
  {
    variants: {
      variant: {
        primary:
          'border border-amber-500/40 bg-gradient-to-b from-amber-400 to-amber-500 text-stone-950 shadow-[0_4px_14px_rgba(217,155,38,0.28),inset_0_1px_0_rgba(255,255,255,0.65)] hover:brightness-105',
        secondary:
          'border border-white/75 bg-white/60 text-slate-800 backdrop-blur-xl shadow-[0_2px_10px_rgba(20,42,34,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] hover:bg-white/80 hover:text-slate-950',
        emerald:
          'border border-emerald-600/35 bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-[0_4px_14px_rgba(16,185,129,0.24),inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105',
        ghost:
          'rounded-lg border border-transparent text-slate-600 hover:bg-white/50 hover:text-slate-900',
        warning:
          'border border-rose-500/40 bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[0_4px_12px_rgba(244,63,94,0.22)] hover:brightness-105',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-xs',
        lg: 'h-10.5 px-5 text-sm',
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
