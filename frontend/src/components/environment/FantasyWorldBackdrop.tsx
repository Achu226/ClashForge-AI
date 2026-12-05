import { STORY_ASSETS } from '../../lib/storyAssets';
import { StoryClouds } from '../story/StoryClouds';

export function FantasyWorldBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#e8f2f9] select-none"
    >
      {/* Sunlit Kingdom Meadow Environment */}
      <img
        src={STORY_ASSETS.backgrounds.kingdomMeadow}
        alt=""
        className="h-full w-full scale-105 object-cover object-center opacity-80"
      />

      {/* Soft Airy Sky-to-Ivory Wash for Crisp Glass Readability */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(235, 245, 252, 0.42) 0%, rgba(244, 248, 250, 0.34) 45%, rgba(238, 245, 242, 0.62) 100%)',
        }}
      />

      {/* Drifting Sunlit Clouds */}
      <div className="absolute inset-0 opacity-85">
        <StoryClouds />
      </div>

      {/* Subtle Warm Sunbeam Motes */}
      <span className="animate-float-mote absolute left-[16%] top-[72%] h-2 w-2 rounded-full bg-amber-300/65 blur-[1px]" />
      <span
        className="animate-float-mote absolute left-[54%] top-[78%] h-2.5 w-2.5 rounded-full bg-white/75 blur-[1px]"
        style={{ animationDelay: '2.1s' }}
      />
      <span
        className="animate-float-mote absolute left-[82%] top-[68%] h-2 w-2 rounded-full bg-emerald-300/55 blur-[1px]"
        style={{ animationDelay: '3.6s' }}
      />
    </div>
  );
}
