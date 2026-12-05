import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useWarRoomContext } from '../../context/warRoomStore';
import { cn } from '../../lib/utils';
import { FantasyWorldBackdrop } from '../environment/FantasyWorldBackdrop';
import { TopNavBar } from './TopNavBar';

export function CommandShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { notifications, dismissNotification } = useWarRoomContext();

  const isHome = location.pathname === '/';

  return (
    <div className="relative flex min-h-screen flex-col text-slate-900">
      {/* Sunlit Kingdom Backdrop for Internal Pages */}
      {!isHome && <FantasyWorldBackdrop />}

      {/* Floating visionOS Glass Top Navigation */}
      <TopNavBar />

      {/* Main Viewport */}
      <main
        className={cn(
          'relative z-10 w-full flex-1',
          isHome ? '' : 'mx-auto max-w-[1480px] px-4 pb-12 pt-22 sm:px-6 lg:px-8 lg:pt-24',
        )}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bright Glass Toast Notifications */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-84 max-w-[calc(100vw-2rem)] flex-col gap-2">
        <AnimatePresence>
          {notifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'glass-panel-elevated pointer-events-auto flex items-start justify-between gap-2.5 rounded-2xl p-3.5 text-xs',
                n.tone === 'emerald'
                  ? 'border-emerald-500/35 text-emerald-950'
                  : n.tone === 'amber'
                    ? 'border-amber-500/35 text-amber-950'
                    : n.tone === 'rose'
                      ? 'border-rose-500/35 text-rose-950'
                      : 'border-sky-500/35 text-sky-950',
              )}
            >
              <div>
                <p className="font-display text-xs font-semibold tracking-tight">{n.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">{n.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(n.id)}
                className="cursor-pointer rounded-md p-0.5 text-slate-500 transition-colors hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
