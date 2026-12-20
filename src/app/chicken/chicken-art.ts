import { ChickenOutfit, Eyes, Hat, Item, Skin } from './chicken-outfit';

/**
 * One picture in the chicken's stack of layers.
 * left, top and width are percentages of the chicken's square box (defaults: 0, 0, 100),
 * so a piece that is smaller than the chicken, like a hat, can be placed and sized on the head.
 * The height follows from the picture's own shape.
 */
export interface ArtPiece {
  src: string;
  left?: number;
  top?: number;
  width?: number;
  /** Drawn behind the chicken instead of in front (e.g. a balloon on a string). */
  behind?: boolean;
}

export interface Layer {
  src: string;
  left: number;
  top: number;
  width: number;
}

const DIR = 'assets/chickens';

/**
 * Stand-ins drawn for the old cartoon chicken, scaled and moved onto the real chicken's
 * head and wing until their Gemini versions arrive.
 */
const ON_HEAD = { left: 40.7, top: 2.8, width: 41 };
const ON_WING = { left: -1.6, top: -6, width: 90 };

/**
 * Where every layer's picture comes from.
 * Skins are made with tools/chicken-art.mjs from Gemini pictures, all cut with the same frame
 * (--frame 70,40,914), so every skin lines up and a hat placed once fits all of them.
 * To add or replace a picture: process it with that tool into src/assets/chickens and change
 * the path here; nudge left/top/width until the piece sits right.
 */
export const CHICKEN_ART: {
  skins: Record<Skin, ArtPiece>;
  hats: Record<Exclude<Hat, 'none'>, ArtPiece>;
  eyes: Record<Exclude<Eyes, 'normal'>, ArtPiece>;
  items: Record<Exclude<Item, 'none'>, ArtPiece>;
} = {
  skins: {
    classic: { src: `${DIR}/skins/classic.webp` },
    brown: { src: `${DIR}/skins/brown.webp` },
    black: { src: `${DIR}/skins/black.webp` },
    golden: { src: `${DIR}/skins/golden.webp` },
    zombie: { src: `${DIR}/skins/zombie.webp` },
    rainbow: { src: `${DIR}/skins/rainbow.webp` },
    silkie: { src: `${DIR}/skins/silkie.webp` },
    polish: { src: `${DIR}/skins/polish.webp` },
  },
  hats: {
    party: { src: `${DIR}/hats/party.webp`, left: 66.3, top: -4.4, width: 15 },
    cowboy: { src: `${DIR}/hats/cowboy.webp`, left: 60.8, top: 4.6, width: 26 },
    crown: { src: `${DIR}/hats/crown.webp`, left: 66.3, top: 5.2, width: 15 },
    beanie: { src: `${DIR}/hats/beanie.svg`, ...ON_HEAD },
    chef: { src: `${DIR}/hats/chef.svg`, ...ON_HEAD },
  },
  eyes: {
    sunglasses: { src: `${DIR}/eyes/sunglasses.svg`, ...ON_HEAD },
    hearts: { src: `${DIR}/eyes/hearts.svg`, ...ON_HEAD },
    monocle: { src: `${DIR}/eyes/monocle.svg`, ...ON_HEAD },
  },
  items: {
    banana: { src: `${DIR}/items/banana.svg`, ...ON_WING },
    duck: { src: `${DIR}/items/duck.svg`, ...ON_WING },
    baguette: { src: `${DIR}/items/baguette.svg`, ...ON_WING },
    balloon: { src: `${DIR}/items/balloon.svg`, ...ON_WING, behind: true },
  },
};

const toLayer = (piece: ArtPiece): Layer => ({
  src: piece.src,
  left: piece.left ?? 0,
  top: piece.top ?? 0,
  width: piece.width ?? 100,
});

/** The pictures to stack for an outfit, back to front. */
export function outfitLayers(outfit: ChickenOutfit, art = CHICKEN_ART): Layer[] {
  const item = outfit.item === 'none' ? undefined : art.items[outfit.item];
  const pieces = [
    item?.behind ? item : undefined,
    art.skins[outfit.skin],
    outfit.eyes === 'normal' ? undefined : art.eyes[outfit.eyes],
    outfit.hat === 'none' ? undefined : art.hats[outfit.hat],
    item && !item.behind ? item : undefined,
  ];
  return pieces.filter((piece): piece is ArtPiece => !!piece).map(toLayer);
}

/**
 * The player's chicken. The poses use the same frame as the skins, so the feet stay put
 * when the picture switches. tail is where the egg leaves the fire pose, in % of the box,
 * for the chicken as drawn (facing right, tail on the left).
 */
export const SHOOTER_ART = {
  stand: `${DIR}/skins/brown.webp`,
  crouch: `${DIR}/shooter/crouch.webp`,
  fire: `${DIR}/shooter/fire.webp`,
  tail: { x: 17.5, y: 61.3 },
};

/** Stand-ins until the Gemini egg pictures are made. */
export const EGG_ART = {
  egg: `${DIR}/eggs/egg.svg`,
  splat: `${DIR}/eggs/splat.svg`,
};
