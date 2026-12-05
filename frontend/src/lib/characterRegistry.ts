export type CharacterCategory = 'troops' | 'heroes' | 'special';

export interface CharacterAsset {
  id: string;
  name: string;
  category: CharacterCategory;
  src: string;
  originalSrc: string;
  chapter: number;
  depth: 'foreground' | 'midground' | 'sky';
  idleMode: 'bob' | 'float' | 'none';
  groundShadow?: boolean;
}

export const CHARACTER_REGISTRY: Record<string, CharacterAsset> = {
  barbarian: {
    id: 'barbarian',
    name: 'Barbarian',
    category: 'troops',
    src: '/assets/characters/processed/barbarian.png',
    originalSrc: '/assets/characters/original/barbarian.jpg',
    chapter: 3,
    depth: 'foreground',
    idleMode: 'bob',
    groundShadow: true,
  },
  archer: {
    id: 'archer',
    name: 'Archer',
    category: 'troops',
    src: '/assets/characters/processed/archer.png',
    originalSrc: '/assets/characters/original/archer.jpg',
    chapter: 3,
    depth: 'foreground',
    idleMode: 'bob',
    groundShadow: true,
  },
  hogRiders: {
    id: 'hogRiders',
    name: 'Hog Riders',
    category: 'troops',
    src: '/assets/characters/processed/hog-riders.png',
    originalSrc: '/assets/characters/original/hog-riders.jpg',
    chapter: 3,
    depth: 'midground',
    idleMode: 'float',
    groundShadow: false,
  },
  giant: {
    id: 'giant',
    name: 'Giant',
    category: 'troops',
    src: '/assets/characters/processed/giant.png',
    originalSrc: '/assets/characters/original/giant.jpg',
    chapter: 6,
    depth: 'foreground',
    idleMode: 'bob',
    groundShadow: true,
  },
  dragon: {
    id: 'dragon',
    name: 'Dragon',
    category: 'troops',
    src: '/assets/characters/processed/dragon.png',
    originalSrc: '/assets/characters/original/dragon.jpg',
    chapter: 4,
    depth: 'sky',
    idleMode: 'float',
    groundShadow: false,
  },
  balloon: {
    id: 'balloon',
    name: 'Balloon',
    category: 'troops',
    src: '/assets/characters/processed/balloon.png',
    originalSrc: '/assets/characters/original/balloon.jpg',
    chapter: 3,
    depth: 'sky',
    idleMode: 'float',
    groundShadow: false,
  },
};
