export const STORY_ASSETS = {
  backgrounds: {
    kingdomMeadow: '/assets/story/backgrounds/kingdom-meadow.jpg',
  },
  bases: {
    enemyTh15: '/assets/story/bases/enemy-war-base.jpg',
  },
  troops: {
    barbarian: '/assets/story/troops/barbarian.png',
    archer: '/assets/story/troops/archer.png',
    hogRiders: '/assets/story/troops/hog-riders.png',
  },
} as const;

export function preloadOpeningStoryAssets(): void {
  if (typeof window === 'undefined') return;
  const img = new Image();
  img.src = STORY_ASSETS.backgrounds.kingdomMeadow;
}
