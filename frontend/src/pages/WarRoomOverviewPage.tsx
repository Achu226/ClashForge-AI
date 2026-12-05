import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Castle,
  ChevronDown,
  Crosshair,
  Crown,
  Hammer,
  Home,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  ArcaneCouncilTowerSvg,
  BuildersForgeBuildingSvg,
  DarkElixirIcon,
  GoldCoinIcon,
  TownHallBuildingSvg,
  WarCampBuildingSvg,
  WatchtowerBuildingSvg,
} from '../components/environment/VillageArtwork';
import { CharacterSprite } from '../components/story/CharacterSprite';
import { MagneticButton } from '../components/story/MagneticButton';
import { StoryClouds } from '../components/story/StoryClouds';
import { DemoModeBanner } from '../components/shared/StatusIndicators';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { useWarRoomContext } from '../context/warRoomStore';
import { CHARACTER_REGISTRY } from '../lib/characterRegistry';
import { STORY_ASSETS, preloadOpeningStoryAssets } from '../lib/storyAssets';
import { cn, formatCompactNumber } from '../lib/utils';
import type { AgentRole } from '../types/contracts';

gsap.registerPlugin(ScrollTrigger);

const CHAPTERS = [
  { id: '01', title: 'The Kingdom Awakens' },
  { id: '02', title: 'Explore Your Kingdom' },
  { id: '03', title: 'The Army Marches' },
  { id: '04', title: 'Battle Intelligence' },
  { id: '05', title: 'The Arcane Council' },
  { id: '06', title: "Builder's Forge" },
  { id: '07', title: 'Command Your Kingdom' },
];

const KINGDOM_DISTRICTS = [
  { to: '/', name: 'Home', desc: 'Command Center', Icon: Home, Building: TownHallBuildingSvg },
  { to: '/battle', name: 'War Camp', desc: 'Battle Recon', Icon: Swords, Building: WarCampBuildingSvg },
  { to: '/village', name: "Builder's Forge", desc: 'Upgrades & Lab', Icon: Hammer, Building: BuildersForgeBuildingSvg },
  { to: '/account', name: "Chief's Hall", desc: 'Account & Clan', Icon: Crown, Building: TownHallBuildingSvg },
  { to: '/war-room', name: 'Arcane Council', desc: '6-Agent Graph', Icon: Sparkles, Building: ArcaneCouncilTowerSvg },
  { to: '/monitor', name: 'Watchtower', desc: 'Realm Telemetry', Icon: Activity, Building: WatchtowerBuildingSvg },
];

const AGENT_ROSTER: Array<{
  role: AgentRole;
  name: string;
  title: string;
  domain: string;
  accent: string;
}> = [
  {
    role: 'scout',
    name: 'Scout Agent',
    title: 'Eagle Ranger',
    domain: 'Defense recon & blind-spot detection',
    accent: 'border-sky-500/25 bg-sky-500/12 text-sky-800',
  },
  {
    role: 'battle_tactician',
    name: 'Battle Tactician',
    title: 'Warlord',
    domain: 'Army & phased attack drafting',
    accent: 'border-orange-500/25 bg-orange-500/12 text-orange-800',
  },
  {
    role: 'critic',
    name: 'Critic Agent',
    title: 'Iron Arbiter',
    domain: 'Trap risks & assumption challenge',
    accent: 'border-rose-500/25 bg-rose-500/12 text-rose-800',
  },
  {
    role: 'economy',
    name: 'Economy Agent',
    title: 'Vault Treasurer',
    domain: 'Resource & farming bottleneck audit',
    accent: 'border-amber-500/30 bg-amber-500/15 text-amber-900',
  },
  {
    role: 'war_scheduler',
    name: 'War Scheduler',
    title: 'Master Builder',
    domain: 'Hero, lab & builder conflict checks',
    accent: 'border-emerald-600/25 bg-emerald-500/12 text-emerald-800',
  },
  {
    role: 'chief_reviewer',
    name: 'Chief Reviewer',
    title: 'Grand Archmage',
    domain: 'Final blueprint & schedule synthesis',
    accent: 'border-fuchsia-500/25 bg-fuchsia-500/12 text-fuchsia-800',
  },
];

export function WarRoomOverviewPage() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // Layer refs for GSAP ScrollTrigger & cursor parallax
  const meadowParallaxRef = useRef<HTMLDivElement | null>(null);
  const meadowImgRef = useRef<HTMLImageElement | null>(null);
  const cloudsParallaxRef = useRef<HTMLDivElement | null>(null);
  const cloudsWrapRef = useRef<HTMLDivElement | null>(null);
  const skyParallaxRef = useRef<HTMLDivElement | null>(null);
  const troopsParallaxRef = useRef<HTMLDivElement | null>(null);
  const barbRef = useRef<HTMLDivElement | null>(null);
  const archerRef = useRef<HTMLDivElement | null>(null);
  const hogRef = useRef<HTMLDivElement | null>(null);
  const balloonRef = useRef<HTMLDivElement | null>(null);
  const dragonRef = useRef<HTMLDivElement | null>(null);
  const giantRef = useRef<HTMLDivElement | null>(null);
  const enemyBaseRef = useRef<HTMLDivElement | null>(null);

  // Chapter content refs
  const ch1Ref = useRef<HTMLDivElement | null>(null);
  const ch2Ref = useRef<HTMLDivElement | null>(null);
  const ch3Ref = useRef<HTMLDivElement | null>(null);
  const ch4Ref = useRef<HTMLDivElement | null>(null);
  const ch5Ref = useRef<HTMLDivElement | null>(null);
  const ch6Ref = useRef<HTMLDivElement | null>(null);
  const ch7Ref = useRef<HTMLDivElement | null>(null);

  const [activeChapter, setActiveChapter] = useState(0);

  const {
    health,
    aiStatus,
    battleHistory,
    latestBattle,
    villageProfile,
    latestVillagePlan,
    agentStates,
  } = useWarRoomContext();

  useEffect(() => {
    preloadOpeningStoryAssets();
  }, []);

  // Lenis smooth scroll + GSAP ScrollTrigger master timeline
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      if (reducedMotion) return;

      // Initial states for chapters 2-7
      gsap.set(
        [ch2Ref.current, ch3Ref.current, ch4Ref.current, ch5Ref.current, ch6Ref.current, ch7Ref.current],
        { autoAlpha: 0, y: 28, pointerEvents: 'none' },
      );
      gsap.set(ch1Ref.current, { autoAlpha: 1, y: 0, pointerEvents: 'auto' });
      gsap.set(
        [
          barbRef.current,
          archerRef.current,
          hogRef.current,
          balloonRef.current,
          dragonRef.current,
          giantRef.current,
        ],
        { autoAlpha: 0 },
      );
      gsap.set(barbRef.current, { x: -140, y: 40, scale: 0.9, rotate: -5 });
      gsap.set(archerRef.current, { x: 140, y: 30, scale: 0.9, rotate: 4 });
      gsap.set(hogRef.current, { x: 90, y: 90, scale: 0.85 });
      gsap.set(balloonRef.current, { x: -120, y: -60, scale: 0.85, rotate: -4 });
      gsap.set(dragonRef.current, { x: 160, y: -60, scale: 0.86, rotate: 4 });
      gsap.set(giantRef.current, { x: -130, y: 40, scale: 0.9 });
      gsap.set(enemyBaseRef.current, { autoAlpha: 0, scale: 0.92, y: 30 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: trackRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.85,
          onUpdate: (self) => {
            const idx = Math.min(CHAPTERS.length - 1, Math.floor(self.progress * CHAPTERS.length));
            setActiveChapter((prev) => (prev === idx ? prev : idx));
          },
        },
      });

      // Timeline normalized across 7 chapters (t = 0 .. 7)
      // CH1 -> CH2 (t: 0.6 -> 1.4): Zoom into village meadow, fade out CH1, reveal CH2
      tl.to(ch1Ref.current, { autoAlpha: 0, y: -32, pointerEvents: 'none', duration: 0.55 }, 0.6)
        .to(meadowImgRef.current, { scale: 1.18, duration: 1.2, ease: 'none' }, 0.4)
        .to(ch2Ref.current, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.6 }, 1.0);

      // CH2 -> CH3 (t: 1.8 -> 2.6): Soften meadow slightly, reveal Army Marches + troop cutouts
      tl.to(ch2Ref.current, { autoAlpha: 0, y: -28, pointerEvents: 'none', duration: 0.5 }, 1.8)
        .to(meadowImgRef.current, { scale: 1.24, opacity: 0.72, duration: 0.9 }, 1.9)
        .to(ch3Ref.current, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.55 }, 2.1)
        .to(barbRef.current, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: -2, duration: 0.7 }, 2.1)
        .to(archerRef.current, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 2, duration: 0.7 }, 2.15)
        .to(hogRef.current, { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: 0.75 }, 2.2)
        .to(balloonRef.current, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 2, duration: 0.8 }, 2.18);

      // CH3 -> CH4 (t: 2.9 -> 3.6): Ground troops exit, enemy base + Dragon aerial strike enter
      tl.to(ch3Ref.current, { autoAlpha: 0, y: -28, pointerEvents: 'none', duration: 0.5 }, 2.9)
        .to(barbRef.current, { autoAlpha: 0, x: -110, duration: 0.5 }, 2.9)
        .to(archerRef.current, { autoAlpha: 0, x: 110, duration: 0.5 }, 2.9)
        .to(hogRef.current, { autoAlpha: 0, x: 90, y: -50, duration: 0.5 }, 2.9)
        .to(balloonRef.current, { autoAlpha: 0, x: 80, y: -80, duration: 0.55 }, 2.9)
        .to(meadowImgRef.current, { opacity: 0.55, duration: 0.7 }, 3.0)
        .to(cloudsWrapRef.current, { opacity: 0.55, duration: 0.7 }, 3.0)
        .to(enemyBaseRef.current, { autoAlpha: 1, scale: 1, y: 0, duration: 0.7 }, 3.1)
        .to(dragonRef.current, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: -2, duration: 0.75 }, 3.15)
        .to(ch4Ref.current, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.55 }, 3.15);

      // CH4 -> CH5 (t: 4.0 -> 4.6): Enemy base & Dragon exit, Arcane Council 6-agent chamber enters
      tl.to(ch4Ref.current, { autoAlpha: 0, y: -28, pointerEvents: 'none', duration: 0.5 }, 4.0)
        .to(enemyBaseRef.current, { autoAlpha: 0, scale: 1.06, duration: 0.55 }, 4.0)
        .to(dragonRef.current, { autoAlpha: 0, x: -120, y: -70, duration: 0.55 }, 4.0)
        .to(cloudsWrapRef.current, { opacity: 0.45, duration: 0.6 }, 4.0)
        .to(ch5Ref.current, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.55 }, 4.25);

      // CH5 -> CH6 (t: 5.0 -> 5.6): Builder's Forge progression & Giant enters
      tl.to(ch5Ref.current, { autoAlpha: 0, y: -28, pointerEvents: 'none', duration: 0.5 }, 5.0)
        .to(meadowImgRef.current, { opacity: 0.78, scale: 1.12, duration: 0.7 }, 5.1)
        .to(giantRef.current, { autoAlpha: 1, x: 0, y: 0, scale: 1, duration: 0.7 }, 5.2)
        .to(ch6Ref.current, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.55 }, 5.25);

      // CH6 -> CH7 (t: 6.0 -> 6.6): Giant exits, final Command Your Kingdom arrival
      tl.to(ch6Ref.current, { autoAlpha: 0, y: -28, pointerEvents: 'none', duration: 0.5 }, 6.0)
        .to(giantRef.current, { autoAlpha: 0, x: -100, duration: 0.5 }, 6.0)
        .to(meadowImgRef.current, { opacity: 0.88, scale: 1.06, duration: 0.7 }, 6.1)
        .to(cloudsWrapRef.current, { opacity: 0.8, duration: 0.7 }, 6.1)
        .to(ch7Ref.current, { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.6 }, 6.25);
    }, trackRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Cursor-driven layered parallax (desktop non-touch only)
  useEffect(() => {
    if (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const meadowX = meadowParallaxRef.current
      ? gsap.quickTo(meadowParallaxRef.current, 'x', { duration: 0.8, ease: 'power3.out' })
      : null;
    const meadowY = meadowParallaxRef.current
      ? gsap.quickTo(meadowParallaxRef.current, 'y', { duration: 0.8, ease: 'power3.out' })
      : null;
    const cloudsX = cloudsParallaxRef.current
      ? gsap.quickTo(cloudsParallaxRef.current, 'x', { duration: 1.0, ease: 'power3.out' })
      : null;
    const cloudsY = cloudsParallaxRef.current
      ? gsap.quickTo(cloudsParallaxRef.current, 'y', { duration: 1.0, ease: 'power3.out' })
      : null;
    const troopsX = troopsParallaxRef.current
      ? gsap.quickTo(troopsParallaxRef.current, 'x', { duration: 0.6, ease: 'power3.out' })
      : null;
    const troopsY = troopsParallaxRef.current
      ? gsap.quickTo(troopsParallaxRef.current, 'y', { duration: 0.6, ease: 'power3.out' })
      : null;
    const skyX = skyParallaxRef.current
      ? gsap.quickTo(skyParallaxRef.current, 'x', { duration: 0.85, ease: 'power3.out' })
      : null;
    const skyY = skyParallaxRef.current
      ? gsap.quickTo(skyParallaxRef.current, 'y', { duration: 0.85, ease: 'power3.out' })
      : null;

    const onPointerMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      meadowX?.(nx * -12);
      meadowY?.(ny * -8);
      cloudsX?.(nx * 24);
      cloudsY?.(ny * 12);
      troopsX?.(nx * 14);
      troopsY?.(ny * 8);
      skyX?.(nx * 22);
      skyY?.(ny * 14);
    };

    window.addEventListener('mousemove', onPointerMove, { passive: true });
    return () => window.removeEventListener('mousemove', onPointerMove);
  }, []);

  const jumpToChapter = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = track.offsetHeight - window.innerHeight;
    const targetY = (index / (CHAPTERS.length - 1)) * maxScroll;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetY, { duration: 1.1 });
    } else {
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  };

  const gold = villageProfile?.resources.gold ?? 0;
  const elixir = villageProfile?.resources.elixir ?? 0;
  const darkElixir = villageProfile?.resources.dark_elixir ?? 0;
  const idleBuilders = villageProfile?.builders.filter((b) => b.status === 'idle').length ?? 0;
  const totalBuilders = villageProfile?.builders.length ?? 0;

  return (
    <div ref={trackRef} className="relative h-[700vh] w-full bg-[#e8f2f9]">
      {/* Fixed Pinned Cinematic Stage */}
      <div ref={stageRef} className="sticky top-0 h-screen w-full overflow-hidden">
        {/* LAYER 0: Sunlit Kingdom Meadow Environment */}
        <div ref={meadowParallaxRef} className="pointer-events-none absolute -inset-6 z-0">
          <img
            ref={meadowImgRef}
            src={STORY_ASSETS.backgrounds.kingdomMeadow}
            alt="ClashForge Kingdom Meadow"
            className="h-full w-full object-cover object-center opacity-95"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(235,245,252,0.44) 0%, rgba(255,255,255,0.14) 42%, rgba(232,243,238,0.48) 100%)',
            }}
          />
        </div>

        {/* LAYER 1: Parallax Clouds */}
        <div ref={cloudsParallaxRef} className="pointer-events-none absolute inset-0 z-10">
          <StoryClouds ref={cloudsWrapRef} />
        </div>

        {/* LAYER 2: Subtle Ambient Golden Spores */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          <span className="animate-float-mote absolute left-[18%] top-[72%] h-1.5 w-1.5 rounded-full bg-amber-300/60 blur-[1px]" />
          <span
            className="animate-float-mote absolute left-[52%] top-[78%] h-2 w-2 rounded-full bg-amber-200/45 blur-[1px]"
            style={{ animationDelay: '2.1s' }}
          />
          <span
            className="animate-float-mote absolute left-[82%] top-[68%] h-1.5 w-1.5 rounded-full bg-emerald-300/50 blur-[1px]"
            style={{ animationDelay: '3.6s' }}
          />
        </div>

        {/* LAYER 3A: Sky & Aerial Characters (Balloon, Hog Riders, Dragon) */}
        <div
          ref={skyParallaxRef}
          className="pointer-events-none absolute inset-0 z-20 mx-auto max-w-[1440px]"
        >
          <CharacterSprite
            ref={balloonRef}
            character={CHARACTER_REGISTRY.balloon}
            idleDelay="0.4s"
            className="absolute left-[5%] top-[14%] hidden w-36 sm:block lg:left-[8%] lg:w-48"
          />
          <CharacterSprite
            ref={hogRef}
            character={CHARACTER_REGISTRY.hogRiders}
            idleDelay="0.8s"
            className="absolute right-[8%] top-[14%] hidden w-48 md:block lg:right-[14%] lg:w-64"
          />
          <CharacterSprite
            ref={dragonRef}
            character={CHARACTER_REGISTRY.dragon}
            idleDelay="0.2s"
            className="absolute right-[2%] top-[12%] w-52 sm:right-[5%] sm:w-72 lg:w-88"
          />
        </div>

        {/* LAYER 3B: Ground & Foreground Characters (Barbarian, Archer, Giant) */}
        <div
          ref={troopsParallaxRef}
          className="pointer-events-none absolute inset-0 z-20 mx-auto max-w-[1440px]"
        >
          <CharacterSprite
            ref={barbRef}
            character={CHARACTER_REGISTRY.barbarian}
            idleDelay="0s"
            className="absolute bottom-3 left-2 w-40 sm:bottom-5 sm:left-8 sm:w-60 lg:w-72"
          />
          <CharacterSprite
            ref={archerRef}
            character={CHARACTER_REGISTRY.archer}
            idleDelay="1.1s"
            className="absolute bottom-2 right-2 w-40 sm:bottom-4 sm:right-8 sm:w-60 lg:w-72"
          />
          <CharacterSprite
            ref={giantRef}
            character={CHARACTER_REGISTRY.giant}
            idleDelay="0.6s"
            className="absolute bottom-12 left-2 hidden w-56 sm:block sm:bottom-10 sm:left-6 sm:w-76 lg:w-96 xl:w-[420px]"
          />
        </div>

        {/* LAYER 4: Enemy Base Reconnaissance Stage (Chapter 04) */}
        <div
          ref={enemyBaseRef}
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 pt-14"
        >
          <div className="glass-panel-elevated relative w-full max-w-3xl overflow-hidden rounded-3xl p-2">
            <div className="relative overflow-hidden rounded-2xl">
              <img
                src={STORY_ASSETS.bases.enemyTh15}
                alt="Enemy War Base Recon"
                loading="lazy"
                className="h-64 w-full object-cover sm:h-96"
              />
              {/* Tactical Scanning Sweep */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-amber-300/30 to-transparent"
                style={{ animation: 'elixir-shimmer 4.5s ease-in-out infinite' }}
              />
            </div>
          </div>
        </div>

        {/* ===== CHAPTER CONTENT OVERLAYS ===== */}
        <div className="relative z-30 mx-auto flex h-full w-full max-w-[1380px] items-center justify-center px-4 sm:px-8">
          {/* Mock Mode Banner if active */}
          {health?.ai_mode === 'mock' && (
            <div className="absolute left-4 right-4 top-20 z-40 mx-auto max-w-3xl">
              <DemoModeBanner message={health.ai_provider_detail} />
            </div>
          )}

          {/* CHAPTER 01 — THE KINGDOM AWAKENS */}
          <div
            ref={ch1Ref}
            className="absolute inset-x-4 flex flex-col items-center text-center"
          >
            <div className="glass-panel rounded-3xl px-7 py-8 sm:px-12 sm:py-10">
              <Badge variant="amber" className="mb-4 px-3 py-1 text-[11px] uppercase tracking-[0.2em]">
                Chapter 01 · The Kingdom Awakens
              </Badge>
              <h1 className="max-w-3xl font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                EVERY KINGDOM HAS A STRATEGY.
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-700 sm:text-lg">
                Welcome to ClashForge AI — where intelligence commands the battlefield.
              </p>
              <button
                type="button"
                onClick={() => jumpToChapter(1)}
                className="mt-7 inline-flex cursor-pointer flex-col items-center gap-1.5 rounded-full border border-white/80 bg-white/60 px-5 py-2 text-xs font-semibold tracking-widest text-amber-900 uppercase transition-all hover:bg-white/85"
              >
                <span>Scroll to explore</span>
                <ChevronDown className="h-4 w-4 animate-bounce text-amber-700" />
              </button>
            </div>
          </div>

          {/* CHAPTER 02 — EXPLORE YOUR KINGDOM */}
          <div
            ref={ch2Ref}
            className="absolute inset-x-4 mx-auto flex max-w-5xl flex-col items-center text-center"
          >
            <div className="glass-panel rounded-3xl px-6 py-7 sm:px-10 sm:py-8">
              <Badge variant="amber" className="mb-3 px-3 py-1 text-[11px] uppercase tracking-[0.2em]">
                Chapter 02 · Explore Your Kingdom
              </Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                BUILD YOUR EMPIRE.
              </h2>
              <p className="mx-auto mt-2.5 max-w-xl text-sm text-slate-600 sm:text-base">
                Six specialized districts working in concert — from frontline scouting to builder optimization.
              </p>

              <div className="mt-7 grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {KINGDOM_DISTRICTS.map((d) => {
                  const Building = d.Building;
                  return (
                    <Link
                      key={d.to}
                      to={d.to}
                      className="glass-panel-subtle group flex flex-col items-center rounded-2xl p-4 transition-all duration-200 hover:-translate-y-1 hover:border-amber-500/45 hover:bg-white/75"
                    >
                      <Building className="h-12 w-12 transition-transform duration-200 group-hover:scale-110" />
                      <span className="mt-2.5 font-display text-xs font-semibold text-slate-900 group-hover:text-amber-800">
                        {d.name}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-600">{d.desc}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

          {/* CHAPTER 03 — THE ARMY MARCHES */}
          <div
            ref={ch3Ref}
            className="absolute inset-x-4 mx-auto flex max-w-2xl flex-col items-center text-center"
          >
            <div className="glass-panel rounded-3xl px-7 py-7 sm:px-10 sm:py-8">
              <Badge variant="amber" className="mb-3 px-3 py-1 text-[11px] uppercase tracking-[0.2em]">
                Chapter 03 · The Army Marches
              </Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                EVERY BATTLE NEEDS A MASTER PLAN.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
                Scout enemy bases, analyze weaknesses, and prepare smarter attacks inside the War Camp.
              </p>
              <div className="mt-6">
                <Link to="/battle">
                  <Button size="lg" variant="secondary" className="rounded-full">
                    <Swords className="h-4 w-4 text-amber-700" />
                    Explore War Camp
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          {/* CHAPTER 04 — THE BATTLE INTELLIGENCE */}
          <div
            ref={ch4Ref}
            className="absolute inset-x-4 bottom-8 mx-auto flex max-w-3xl flex-col items-center text-center sm:bottom-10"
          >
            <div className="glass-panel-elevated rounded-3xl px-6 py-5">
              <Badge variant="info" className="mb-2 text-[10px] uppercase tracking-[0.18em]">
                Chapter 04 · Scout Agent &amp; Battle Tactician
              </Badge>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                SEE WHAT OTHERS MISS.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
                ClashForge detects defense clusters, maps splash zones, and drafts phased 3-star blueprints tailored to your Town Hall.
              </p>
            </div>
          </div>

          {/* CHAPTER 05 — THE ARCANE COUNCIL */}
          <div
            ref={ch5Ref}
            className="absolute inset-x-4 mx-auto flex max-w-5xl flex-col items-center"
          >
            <div className="glass-panel rounded-3xl px-6 py-7 sm:px-9 sm:py-8">
              <div className="text-center">
                <Badge variant="info" className="mb-3 text-[11px] uppercase tracking-[0.2em]">
                  Chapter 05 · The Arcane Council
                </Badge>
                <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                  SIX MINDS. ONE STRATEGY.
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-xs text-slate-600 sm:text-sm">
                  A coordinated LangGraph multi-agent council debates, critiques, and verifies every tactical plan.
                </p>
              </div>

              <div className="mt-6 grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {AGENT_ROSTER.map((agent) => {
                  const state = agentStates[agent.role];
                  return (
                    <div
                      key={agent.role}
                      className="glass-panel-subtle flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 transition-all hover:bg-white/75"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${agent.accent}`}>
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-semibold text-slate-900">
                            {agent.name}
                          </p>
                          <p className="truncate text-[11px] font-medium text-amber-800">{agent.title}</p>
                          <p className="truncate text-[11px] text-slate-600">{agent.domain}</p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          state === 'completed'
                            ? 'emerald'
                            : state === 'running'
                              ? 'info'
                              : state === 'failed'
                                ? 'rose'
                                : 'neutral'
                        }
                      >
                        {state.toUpperCase()}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* CHAPTER 06 — THE BUILDER'S FORGE */}
          <div
            ref={ch6Ref}
            className="absolute inset-x-4 mx-auto flex max-w-4xl flex-col items-center text-center"
          >
            <div className="glass-panel rounded-3xl px-6 py-7 sm:px-9 sm:py-8">
              <Badge variant="emerald" className="mb-3 text-[11px] uppercase tracking-[0.2em]">
                Chapter 06 · The Builder&apos;s Forge
              </Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                EVERY UPGRADE HAS A PURPOSE.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600">
                Eliminate resource bottlenecks and schedule hero, lab, and building upgrades without hurting war readiness.
              </p>

              <div className="mt-7 grid w-full gap-4 sm:grid-cols-3">
                <div className="glass-panel-subtle rounded-2xl p-5 text-left">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                    <GoldCoinIcon className="h-4 w-4" />
                    Gold &amp; Elixir Vault
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900">
                    {formatCompactNumber(gold)} <span className="text-sm text-slate-400">/</span>{' '}
                    {formatCompactNumber(elixir)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Dark Elixir: {formatCompactNumber(darkElixir)}
                  </p>
                </div>

                <div className="glass-panel-subtle rounded-2xl p-5 text-left">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                    <Hammer className="h-4 w-4" />
                    Builder Capacity
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900">
                    {idleBuilders} <span className="text-sm text-slate-500">/ {totalBuilders} Idle</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {villageProfile
                      ? `${villageProfile.player_name} · TH${villageProfile.town_hall_level}`
                      : 'Connect backend to sync builders'}
                  </p>
                </div>

                <div className="glass-panel-subtle rounded-2xl p-5 text-left">
                  <div className="flex items-center gap-2 text-xs font-semibold text-sky-800">
                    <DarkElixirIcon className="h-4 w-4" />
                    War Readiness
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900">
                    {latestVillagePlan
                      ? `${latestVillagePlan.scheduler_report.war_readiness_score}/100`
                      : 'Ready'}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {latestVillagePlan
                      ? `${latestVillagePlan.warnings.length} schedule conflict(s)`
                      : 'Run Builder’s Forge analysis'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* CHAPTER 07 — COMMAND YOUR KINGDOM */}
          <div
            ref={ch7Ref}
            className="absolute inset-x-4 mx-auto flex max-w-5xl flex-col items-center text-center"
          >
            <div className="glass-panel w-full rounded-3xl px-6 py-8 sm:px-10 sm:py-10">
              <Badge variant="amber" className="mb-4 px-3 py-1 text-[11px] uppercase tracking-[0.2em]">
                Chapter 07 · Command Center
              </Badge>
              <h2 className="mx-auto max-w-4xl font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                YOUR KINGDOM. YOUR STRATEGY. YOUR COMMAND.
              </h2>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
                <MagneticButton>
                  <Link to="/village">
                    <Button size="lg" variant="emerald" className="rounded-full px-7">
                      <Castle className="h-4 w-4" />
                      ENTER YOUR KINGDOM
                    </Button>
                  </Link>
                </MagneticButton>
                <MagneticButton>
                  <Link to="/battle">
                    <Button size="lg" className="rounded-full px-7">
                      <Crosshair className="h-4 w-4" />
                      LAUNCH BATTLE RECON
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </MagneticButton>
              </div>

              {/* Live Command Telemetry Summary */}
              <div className="mt-8 grid w-full gap-4 text-left md:grid-cols-3">
                <div className="glass-panel-subtle rounded-2xl p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Swords className="h-3.5 w-3.5 text-orange-600" />
                    War Camp Status
                  </p>
                  <p className="mt-1.5 truncate font-display text-sm font-semibold text-slate-900">
                    {latestBattle
                      ? latestBattle.final_blueprint.approved_strategy.strategy_name
                      : battleHistory.length > 0
                        ? `${battleHistory.length} Archived Raid Plan(s)`
                        : 'Awaiting Base Recon'}
                  </p>
                </div>

                <div className="glass-panel-subtle rounded-2xl p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Castle className="h-3.5 w-3.5 text-emerald-700" />
                    Village Forge Status
                  </p>
                  <p className="mt-1.5 truncate font-display text-sm font-semibold text-slate-900">
                    {villageProfile
                      ? `${villageProfile.player_name} · TH${villageProfile.town_hall_level}`
                      : 'Profile Unavailable'}
                  </p>
                </div>

                <div className="glass-panel-subtle rounded-2xl p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Trophy className="h-3.5 w-3.5 text-amber-700" />
                    Oracle Telemetry
                  </p>
                  <p className="mt-1.5 truncate font-display text-sm font-semibold text-slate-900">
                    {aiStatus?.mode === 'ollama'
                      ? aiStatus.configured_reasoning_model ?? 'Ollama Ready'
                      : 'Training Grounds Mock Oracle'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right-Side Glass Chapter Progress Rail */}
        <nav
          aria-label="Story Chapters"
          className="glass-panel-subtle fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-2.5 rounded-full px-2.5 py-3.5 md:flex"
        >
          {CHAPTERS.map((ch, idx) => {
            const isCurrent = activeChapter === idx;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => jumpToChapter(idx)}
                className="group flex cursor-pointer items-center gap-2"
                title={`${ch.id} · ${ch.title}`}
              >
                <span
                  className={cn(
                    'font-mono text-[10px] font-semibold tracking-wider transition-all duration-200',
                    isCurrent
                      ? 'text-amber-900 opacity-100'
                      : 'text-slate-600 opacity-0 group-hover:opacity-100',
                  )}
                >
                  {ch.id} · {ch.title}
                </span>
                <motion.span
                  animate={{
                    scale: isCurrent ? 1.3 : 1,
                    backgroundColor: isCurrent ? '#d99b26' : 'rgba(20, 34, 27, 0.25)',
                  }}
                  className="h-2 w-2 rounded-full"
                />
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
