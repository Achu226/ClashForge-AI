import { useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

const AMBIENT_MOTES = [
  { id: 1, left: '8%', top: '76%', delay: '0s', duration: '7.5s', color: 'bg-amber-300' },
  { id: 2, left: '16%', top: '84%', delay: '1.4s', duration: '8.2s', color: 'bg-emerald-300' },
  { id: 3, left: '28%', top: '72%', delay: '2.6s', duration: '6.8s', color: 'bg-fuchsia-400' },
  { id: 4, left: '41%', top: '88%', delay: '0.8s', duration: '9.0s', color: 'bg-amber-200' },
  { id: 5, left: '54%', top: '78%', delay: '3.1s', duration: '7.2s', color: 'bg-emerald-300' },
  { id: 6, left: '66%', top: '82%', delay: '1.9s', duration: '8.4s', color: 'bg-amber-300' },
  { id: 7, left: '78%', top: '74%', delay: '0.5s', duration: '7.0s', color: 'bg-fuchsia-300' },
  { id: 8, left: '89%', top: '86%', delay: '2.2s', duration: '8.8s', color: 'bg-amber-300' },
  { id: 9, left: '22%', top: '42%', delay: '1.1s', duration: '9.2s', color: 'bg-sky-200' },
  { id: 10, left: '73%', top: '38%', delay: '2.9s', duration: '8.5s', color: 'bg-amber-200' },
];

export function FantasyWorldBackdrop() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 45, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 45, damping: 20 });

  const cloudX = useTransform(smoothX, [-1, 1], [-18, 18]);
  const cloudY = useTransform(smoothY, [-1, 1], [-8, 8]);
  const mountainX = useTransform(smoothX, [-1, 1], [-10, 10]);
  const forestX = useTransform(smoothX, [-1, 1], [-5, 5]);

  useEffect(() => {
    const handlePointerMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      mouseX.set(nx);
      mouseY.set(ny);
    };
    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('mousemove', handlePointerMove);
  }, [mouseX, mouseY]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Sky-to-Meadow Fantasy Gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 95% 55% at 50% 0%, rgba(56, 189, 248, 0.22) 0%, rgba(22, 56, 86, 0.65) 40%, rgba(16, 40, 32, 0.96) 78%, #0d1b16 100%)',
        }}
      />

      {/* Warm Sun / Horizon Glow */}
      <div
        className="absolute left-1/2 top-8 h-72 w-[780px] -translate-x-1/2 rounded-full opacity-35 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(251, 191, 36, 0.38) 0%, rgba(245, 158, 11, 0.12) 48%, transparent 72%)',
        }}
      />

      {/* Drifting Fantasy Clouds (Cursor-Parallax Layer) */}
      <motion.div style={{ x: cloudX, y: cloudY }} className="absolute inset-x-0 top-0 h-64">
        <svg
          viewBox="0 0 1440 260"
          className="animate-cloud-slow absolute -top-4 left-0 w-[112%] opacity-25"
          fill="none"
        >
          <path
            d="M110 120c0-22 18-40 40-40 7-18 25-30 46-30 27 0 49 21 50 48 16 4 28 19 28 36 0 21-17 38-38 38H146c-20 0-36-16-36-36z"
            fill="#e0f2fe"
          />
          <path
            d="M640 85c0-18 14-32 32-32 6-14 20-24 37-24 22 0 40 17 41 39 13 3 23 15 23 29 0 17-14 31-31 31H669c-16 0-29-13-29-29z"
            fill="#fef3c7"
          />
          <path
            d="M1120 132c0-20 16-36 36-36 6-16 22-27 41-27 24 0 44 19 45 43 14 4 25 17 25 32 0 19-15 34-34 34h-81c-18 0-32-14-32-32z"
            fill="#bae6fd"
          />
        </svg>

        <svg
          viewBox="0 0 1440 220"
          className="animate-cloud-mid absolute top-8 right-0 w-[108%] opacity-15"
          fill="none"
        >
          <path
            d="M360 110c0-16 13-29 29-29 5-13 18-22 33-22 19 0 35 15 36 34 12 3 20 13 20 26 0 15-12 27-27 27H386c-14 0-26-12-26-26z"
            fill="#ffffff"
          />
          <path
            d="M910 92c0-17 14-31 31-31 6-14 20-24 37-24 22 0 40 17 41 38 13 3 23 15 23 28 0 17-14 30-30 30h-72c-16 0-30-13-30-29z"
            fill="#fde68a"
          />
        </svg>
      </motion.div>

      {/* Distant Mountain Peaks */}
      <motion.div
        style={{ x: mountainX }}
        className="absolute inset-x-0 bottom-0 h-[55vh] opacity-40"
      >
        <svg viewBox="0 0 1440 420" preserveAspectRatio="none" className="h-full w-full">
          <path
            d="M0 320 L140 170 L280 260 L440 120 L620 250 L790 140 L970 245 L1160 110 L1320 215 L1440 160 L1440 420 L0 420 Z"
            fill="#142b3c"
          />
          <path
            d="M0 350 L180 230 L340 305 L530 195 L710 290 L890 205 L1080 295 L1260 190 L1440 275 L1440 420 L0 420 Z"
            fill="#122d24"
          />
        </svg>
      </motion.div>

      {/* Rolling Emerald Hills & Forest Silhouette */}
      <motion.div
        style={{ x: forestX }}
        className="absolute inset-x-0 bottom-0 h-[36vh] opacity-55"
      >
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="h-full w-full">
          <path
            d="M0 160 Q240 90 480 145 T960 130 T1440 155 L1440 300 L0 300 Z"
            fill="#133322"
          />
          <path
            d="M0 210 Q320 145 640 195 T1280 175 L1440 190 L1440 300 L0 300 Z"
            fill="#0d2419"
          />
        </svg>
      </motion.div>

      {/* Subtle Stone & Meadow Grid Overlay */}
      <div className="fantasy-meadow-grid absolute inset-0 opacity-65" />

      {/* Floating Magical Motes & Fireflies */}
      <div className="absolute inset-0">
        {AMBIENT_MOTES.map((mote) => (
          <span
            key={mote.id}
            style={{
              left: mote.left,
              top: mote.top,
              animationDelay: mote.delay,
              animationDuration: mote.duration,
            }}
            className={`animate-float-mote absolute h-1.5 w-1.5 rounded-full ${mote.color} shadow-[0_0_10px_currentColor]`}
          />
        ))}
      </div>
    </div>
  );
}
