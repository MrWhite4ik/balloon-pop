export const SKINS = ['classic', 'brown', 'black', 'golden', 'zombie', 'rainbow', 'silkie', 'polish'] as const;
export const HATS = [
  'none',
  'party',
  'cowboy',
  'crown',
  'chef',
  'pirate',
  'tophat',
  'sombrero',
  'clown',
  'santa',
  'viking',
  'football',
  'police',
  'ninja',
] as const;
export const EYES = ['normal', 'sunglasses', 'hearts', 'monocle'] as const;
export const ITEMS = ['none', 'banana', 'duck', 'baguette', 'balloon'] as const;

export type Skin = (typeof SKINS)[number];
export type Hat = (typeof HATS)[number];
export type Eyes = (typeof EYES)[number];
export type Item = (typeof ITEMS)[number];

/** Helmets that cover the eyes, so nothing fits under them. */
const COVERS_FACE: readonly Hat[] = ['viking', 'football'];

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
  silkie: 'Silkie',
  polish: 'Polish',
  none: '',
  normal: '',
  party: 'a party hat',
  cowboy: 'a cowboy hat',
  crown: 'a crown',
  chef: 'a chef hat',
  pirate: 'a pirate hat',
  tophat: 'a top hat',
  sombrero: 'a sombrero',
  clown: 'a clown hat',
  santa: 'a Santa hat',
  viking: 'a Viking helmet',
  football: 'a football helmet',
  police: 'a police cap',
  ninja: 'a ninja headband',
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
  classic: '#F4F1EA',
  brown: '#B8743A',
  black: '#2B2D2A',
  golden: '#D4AF37',
  zombie: '#8E9278',
  rainbow: '#B76BFF',
  silkie: '#FFFFFF',
  polish: '#B8743A',
};

function pick<T>(list: readonly T[], rng: () => number): T {
  const index = Math.min(list.length - 1, Math.floor(rng() * list.length));
  return list[index];
}

/** Every option of every layer is equally likely, but there are no glasses under a full-face helmet. */
export function randomOutfit(rng: () => number = Math.random): ChickenOutfit {
  const skin = pick(SKINS, rng);
  const hat = pick(HATS, rng);
  const eyes = COVERS_FACE.includes(hat) ? 'normal' : pick(EYES, rng);
  return { skin, hat, eyes, item: pick(ITEMS, rng) };
}

/** For screen readers, e.g. "golden chicken with a crown, sunglasses, a banana". */
export function describeOutfit(outfit: ChickenOutfit): string {
  const extras = [outfit.hat, outfit.eyes, outfit.item]
    .map((option) => LABELS[option])
    .filter(Boolean);
  const base = `${LABELS[outfit.skin]} chicken`;
  return extras.length ? `${base} with ${extras.join(', ')}` : base;
}
