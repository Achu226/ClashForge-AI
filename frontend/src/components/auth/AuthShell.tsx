import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { STORY_ASSETS } from '../../lib/storyAssets';
import { StoryClouds } from '../story/StoryClouds';

export function AuthShell({ children }: { children: ReactNode }) {
  const meadowRef = useRef<HTMLDivElement | null>(null);
  const cloudsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const mx = meadowRef.current
      ? gsap.quickTo(meadowRef.current, 'x', { duration: 0.9, ease: 'power3.out' })
      : null;
    const my = meadowRef.current
      ? gsap.quickTo(meadowRef.current, 'y', { duration: 0.9, ease: 'power3.out' })
      : null;
    const cx = cloudsRef.current
      ? gsap.quickTo(cloudsRef.current, 'x', { duration: 1.1, ease: 'power3.out' })
      : null;
    const cy = cloudsRef.current
      ? gsap.quickTo(cloudsRef.current, 'y', { duration: 1.1, ease: 'power3.out' })
      : null;

    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      mx?.(nx * -10);
      my?.(ny * -7);
      cx?.(nx * 20);
      cy?.(ny * 10);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#e8f2f9] px-4 py-10">
      {/* Sunlit Kingdom Video Background */}
      <div ref={meadowRef} aria-hidden="true" className="pointer-events-none fixed -inset-6 z-0">
        <video
          autoPlay
          loop
          muted
          playsInline
          poster={STORY_ASSETS.backgrounds.kingdomMeadow}
          className="h-full w-full object-cover object-center opacity-95"
        >
          <source src="/assets/story/backgrounds/login-bg.mp4" type="video/mp4" />
        </video>
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(235,245,252,0.28) 0%, rgba(255,255,255,0.12) 45%, rgba(232,243,238,0.34) 100%)',
          }}
        />
      </div>

      {/* Parallax Clouds */}
      <div ref={cloudsRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 opacity-85">
        <StoryClouds />
      </div>

      {/* Subtle Sunlit Motes */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        <span className="animate-float-mote absolute left-[18%] top-[74%] h-2 w-2 rounded-full bg-amber-300/65 blur-[1px]" />
        <span
          className="animate-float-mote absolute left-[78%] top-[70%] h-2 w-2 rounded-full bg-white/80 blur-[1px]"
          style={{ animationDelay: '2.2s' }}
        />
      </div>

      {/* Centered Glass Authentication Card */}
      <motion.main
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="glass-panel-elevated relative z-20 w-full max-w-md rounded-3xl p-7 sm:p-9"
      >
        <div className="mb-6 flex justify-center">
          <img
            src="/assets/brand/clashforge-logo.png"
            alt="ClashForge AI"
            className="h-11 w-auto object-contain drop-shadow-[0_4px_10px_rgba(20,42,34,0.14)]"
          />
        </div>
        {children}
      </motion.main>
    </div>
  );
}
