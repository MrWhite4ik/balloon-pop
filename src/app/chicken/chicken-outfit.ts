export const SKINS = ['classic', 'brown', 'black', 'golden', 'zombie', 'rainbow'] as const;
export const HATS = ['none', 'party', 'cowboy', 'crown', 'beanie', 'chef'] as const;
export const EYES = ['normal', 'sunglasses', 'hearts', 'monocle'] as const;
export const ITEMS = ['none', 'banana', 'duck', 'baguette', 'balloon'] as const;

export type Skin = (typeof SKINS)[number];
export type Hat = (typeof HATS)[number];
export type Eyes = (typeof EYES)[number];
export type Item = (typeof ITEMS)[number];

export interface ChickenOutfit {
  skin: Skin;
  hat: Hat;
  eyes: Eyes;
  item: Item;
}

const LABELS: Record<Skin | Hat | Eyes | Item, string> = {
  classic: 'white',
  brown: 'brown',
  black: 'black',
  golden: 'golden',
  zombie: 'zombie',
  rainbow: 'rainbow',
  none: '',
  normal: '',
  party: 'a party hat',
  cowboy: 'a cowboy hat',
  crown: 'a crown',
  beanie: 'a beanie',
  chef: 'a chef hat',
  sunglasses: 'sunglasses',
  hearts: 'heart glasses',
  monocle: 'a monocle',
  banana: 'a banana',
  duck: 'a rubber duck',
  baguette: 'a baguette',
  balloon: 'a balloon',
};

/** Feather colour for the pop burst, per skin. */
export const FEATHER_COLORS: Record<Skin, string> = {
  classic: '#FFFFFF',
  brown: '#B9773F',
  black: '#3D3D46',
  golden: '#F4C542',
  zombie: '#A7C97F',
  rainbow: '#B76BFF',
};

function pick<T>(list: readonly T[], rng: () => number): T {
  const index = Math.min(list.length - 1, Math.floor(rng() * list.length));
  return list[index];
}

/** Every option of every layer is equally likely. */
export function randomOutfit(rng: () => number = Math.random): ChickenOutfit {
  return {
    skin: pick(SKINS, rng),
    hat: pick(HATS, rng),
    eyes: pick(EYES, rng),
    item: pick(ITEMS, rng),
  };
}

/** For screen readers, e.g. "golden chicken with a crown, sunglasses, a banana". */
export function describeOutfit(outfit: ChickenOutfit): string {
  const extras = [outfit.hat, outfit.eyes, outfit.item]
    .map((option) => LABELS[option])
    .filter(Boolean);
  const base = `${LABELS[outfit.skin]} chicken`;
  return extras.length ? `${base} with ${extras.join(', ')}` : base;
}
