import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Badge, type BadgeProps } from './badge';
import { Button, type ButtonProps } from './button';
import { Card } from './card';

export interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  intensity?: 'subtle' | 'default' | 'elevated';
}

export function GlassPanel({
  intensity = 'default',
  className,
  ...props
}: GlassPanelProps) {
  return (
    <div
      className={cn(
        'rounded-2xl transition-all duration-200',
        intensity === 'elevated'
          ? 'glass-panel-elevated'
          : intensity === 'subtle'
            ? 'glass-panel-subtle'
            : 'glass-panel',
        className,
      )}
      {...props}
    />
  );
}

export function GlassNavbar({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('glass-nav rounded-full px-3 py-1.5', className)}
      {...props}
    />
  );
}

export const GlassCard = Card;

export function GlassButton({ variant = 'secondary', ...props }: ButtonProps) {
  return <Button variant={variant} {...props} />;
}

export function GlassBadge(props: BadgeProps) {
  return <Badge {...props} />;
}

export interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function GlassModal({ open, onClose, title, children, className }: GlassModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            className={cn('glass-panel-elevated relative z-10 w-full max-w-lg rounded-3xl p-6', className)}
          >
            {title && (
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900">{title}</h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full p-1 text-slate-500 transition hover:bg-slate-900/5 hover:text-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export interface GlassDropdownProps extends ButtonHTMLAttributes<HTMLDivElement> {
  open: boolean;
  children: ReactNode;
}

export function GlassDropdown({ open, children, className }: GlassDropdownProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.15 }}
          className={cn('glass-panel-elevated rounded-2xl p-2', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
