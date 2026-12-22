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
 * Where every layer's picture comes from.
 * They are made with tools/chicken-art.mjs from Gemini pictures. All skins are cut with the same
 * frame (--frame 70,40,914), so they line up and a hat placed once fits all of them.
 * The glasses are mirrored (--flip) and lose the arm on the far side of the head (--erase).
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
    chef: { src: `${DIR}/hats/chef.webp`, left: 60.5, top: -3.2, width: 25 },
    pirate: { src: `${DIR}/hats/pirate.webp`, left: 58, top: 2.9, width: 31 },
    tophat: { src: `${DIR}/hats/tophat.webp`, left: 61.5, top: -1, width: 24 },
    sombrero: { src: `${DIR}/hats/sombrero.webp`, left: 50, top: -3.8, width: 48 },
    clown: { src: `${DIR}/hats/clown.webp`, left: 63, top: -5.4, width: 21 },
    santa: { src: `${DIR}/hats/santa.webp`, left: 54.5, top: -3.2, width: 31 },
    viking: { src: `${DIR}/hats/viking.webp`, left: 62, top: -4.6, width: 24 },
    football: { src: `${DIR}/hats/football.webp`, left: 60.5, top: 0.6, width: 27.5 },
    police: { src: `${DIR}/hats/police.webp`, left: 60.5, top: 0.4, width: 28 },
    ninja: { src: `${DIR}/hats/ninja.webp`, left: 57.5, top: 4.6, width: 28 },
  },
  eyes: {
    sunglasses: { src: `${DIR}/eyes/sunglasses.webp`, left: 64, top: 8.8, width: 19 },
    hearts: { src: `${DIR}/eyes/hearts.webp`, left: 64, top: 8.2, width: 19.4 },
    monocle: { src: `${DIR}/eyes/monocle.webp`, left: 66.9, top: 10.9, width: 11 },
  },
  items: {
    banana: { src: `${DIR}/items/banana.webp`, left: 32, top: 42, width: 32 },
    duck: { src: `${DIR}/items/duck.webp`, left: 36, top: 20, width: 19 },
    baguette: { src: `${DIR}/items/baguette.webp`, left: 22, top: 42, width: 52 },
    balloon: { src: `${DIR}/items/balloon.webp`, left: 16, top: -30, width: 27.5, behind: true },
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
  /** Only the player is an admiral. Placed for the standing pose. */
  cap: { src: `${DIR}/shooter/admiral-cap.webp`, left: 61, top: 1.5, width: 27 },
  /** How far the head is from where it is when standing, in % of the box, so the cap stays on it. */
  headMove: { stand: { x: 0, y: 0 }, crouch: { x: 8.7, y: 22.7 }, fire: { x: 13.7, y: 22.1 } },
};

export const EGG_ART = {
  egg: `${DIR}/eggs/egg.webp`,
  splat: `${DIR}/eggs/splat.webp`,
};
