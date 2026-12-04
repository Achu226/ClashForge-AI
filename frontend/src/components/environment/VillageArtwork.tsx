import type { SVGProps } from 'react';

/**
 * Original fantasy-village building & resource illustrations inspired by Clash-style strategy worlds.
 * No proprietary logos or copyrighted character assets are used.
 */

export function TownHallBuildingSvg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      {/* Stone Base */}
      <rect x="10" y="34" width="44" height="22" rx="4" fill="#57534e" stroke="#292524" strokeWidth="2.5" />
      <rect x="14" y="38" width="36" height="14" rx="2" fill="#78716c" />
      {/* Golden Arch Door */}
      <path d="M25 56V44a7 7 0 0 1 14 0v12H25z" fill="#451a03" stroke="#fbbf24" strokeWidth="2" />
      {/* Crimson & Gold Roof */}
      <path d="M6 36L32 14l26 22H6z" fill="#b91c1c" stroke="#450a0a" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M13 32L32 16l19 16H13z" fill="#dc2626" />
      {/* Crown Spire */}
      <rect x="28" y="8" width="8" height="9" rx="2" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
      <circle cx="32" cy="7" r="3.5" fill="#fde047" stroke="#92400e" strokeWidth="1.5" />
      {/* Banner */}
      <path d="M27 24h10v8l-5 3-5-3v-8z" fill="#f59e0b" stroke="#78350f" strokeWidth="1.5" />
    </svg>
  );
}

export function WarCampBuildingSvg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      {/* Timber & Stone Tent */}
      <path d="M10 52L22 22h20l12 30H10z" fill="#7c2d12" stroke="#292524" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M16 52L25 24h14l9 28H16z" fill="#c2410c" />
      {/* Entrance Flap */}
      <path d="M26 52l6-14 6 14H26z" fill="#292524" stroke="#fbbf24" strokeWidth="1.5" />
      {/* Crossed Swords Crest */}
      <path d="M24 14l16 14M40 14L24 28" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="21" r="4.5" fill="#f59e0b" stroke="#451a03" strokeWidth="1.5" />
      {/* Campfire Glow */}
      <circle cx="50" cy="49" r="5" fill="#fb923c" opacity="0.85" />
      <circle cx="50" cy="48" r="2.5" fill="#fef08a" />
    </svg>
  );
}

export function BuildersForgeBuildingSvg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      {/* Timber Cabin */}
      <rect x="12" y="32" width="40" height="24" rx="3" fill="#78350f" stroke="#292524" strokeWidth="2.5" />
      <rect x="16" y="36" width="32" height="16" rx="2" fill="#92400e" />
      {/* Mossy Shingle Roof */}
      <path d="M8 34L32 14l24 20H8z" fill="#15803d" stroke="#052e16" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M15 30L32 16l17 14H15z" fill="#22c55e" />
      {/* Chimney */}
      <rect x="40" y="13" width="7" height="12" rx="1.5" fill="#57534e" stroke="#292524" strokeWidth="2" />
      {/* Anvil / Hammer Emblem */}
      <rect x="24" y="42" width="16" height="8" rx="2" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.8" />
      <path d="M28 34v8m8-8v8" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function ArcaneCouncilTowerSvg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      {/* Stone Tower Body */}
      <path d="M18 56L22 26h20l4 30H18z" fill="#475569" stroke="#1e293b" strokeWidth="2.5" />
      <rect x="26" y="36" width="12" height="10" rx="6" fill="#0f172a" stroke="#a855f7" strokeWidth="1.8" />
      {/* Pointed Wizard Hat Roof */}
      <path d="M12 28L32 7l20 21H12z" fill="#7e22ce" stroke="#3b0764" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M19 25L32 10l13 15H19z" fill="#a855f7" />
      {/* Floating Arcane Crystal */}
      <path d="M32 2l4 5-4 5-4-5 4-5z" fill="#e879f9" stroke="#fdf4ff" strokeWidth="1.2" />
      <circle cx="32" cy="41" r="3" fill="#d946ef" />
    </svg>
  );
}

export function WatchtowerBuildingSvg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      {/* Wooden Scaffolding */}
      <path d="M20 56L24 26h16l4 30H20z" fill="#713f12" stroke="#292524" strokeWidth="2.5" />
      <path d="M23 42h18M22 50h20" stroke="#451a03" strokeWidth="2.5" />
      {/* Lookout Turret */}
      <rect x="16" y="16" width="32" height="12" rx="2.5" fill="#57534e" stroke="#1c1917" strokeWidth="2.2" />
      <path d="M18 16v-4h6v4m5 0v-4h6v4m5 0v-4h6v4" stroke="#44403c" strokeWidth="3" strokeLinecap="square" />
      {/* Beacon Crystal */}
      <circle cx="32" cy="22" r="4" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
    </svg>
  );
}

export function GoldCoinIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <circle cx="12" cy="12" r="9.5" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
      <circle cx="12" cy="12" r="6.5" fill="#fbbf24" />
      <path d="M12 7.5v9M9.5 10.5c0-1.1 1.1-2 2.5-2s2.5.9 2.5 2-1.1 1.7-2.5 1.9-2.5.8-2.5 1.9 1.1 2 2.5 2 2.5-.9 2.5-2" stroke="#92400e" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function ElixirDropIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path
        d="M12 2.5C12 2.5 5.5 10.2 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10.2 12 2.5 12 2.5z"
        fill="#d946ef"
        stroke="#701a75"
        strokeWidth="2"
      />
      <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" stroke="#fae8ff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function DarkElixirIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <rect x="6" y="7" width="12" height="14" rx="4" fill="#4338ca" stroke="#1e1b4b" strokeWidth="2" />
      <rect x="9" y="3" width="6" height="4" rx="1" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />
      <path d="M9.5 12h5v4.5a2.5 2.5 0 0 1-5 0V12z" fill="#818cf8" />
    </svg>
  );
}
