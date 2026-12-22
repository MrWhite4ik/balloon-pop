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
  /** Stays upright when the chicken tips over. */
  upright?: boolean;
}

/** What a layer does when the chicken moves; also its CSS class. */
export type LayerKind = '' | 'wing' | 'wing far' | 'upright';

export interface Layer {
  src: string;
  left: number;
  top: number;
  width: number;
  kind: LayerKind;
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
    balloon: { src: `${DIR}/items/balloon.webp`, left: 16, top: -30, width: 27.5, behind: true, upright: true },
  },
};

/**
 * Where the open wings go. tools/chicken-wings.mjs opens the folded wing in every skin picture
 * and prints these numbers; the far wing is the same picture, shifted to the other shoulder.
 * They flap around the shoulder: see flapping.scss.
 */
export const WING_ART = { near: { left: 13, top: -5.5 }, far: { left: 18, top: -8.5 }, width: 46.6 };

export const wingSrc = (skin: Skin): string => `${DIR}/wings/${skin}.webp`;

const toLayer = (piece: ArtPiece): Layer => ({
  src: piece.src,
  left: piece.left ?? 0,
  top: piece.top ?? 0,
  width: piece.width ?? 100,
  kind: piece.upright ? 'upright' : '',
});

/** Both open wings of a skin. move shifts them, in % of the box, for a pose with the shoulders elsewhere. */
export function wingLayers(skin: Skin, move = { x: 0, y: 0 }): { far: Layer; near: Layer } {
  const place = (at: { left: number; top: number }, kind: LayerKind): Layer => ({
    src: wingSrc(skin),
    left: at.left + move.x,
    top: at.top + move.y,
    width: WING_ART.width,
    kind,
  });
  return { far: place(WING_ART.far, 'wing far'), near: place(WING_ART.near, 'wing') };
}

/** The pictures to stack for an outfit, back to front. */
export function outfitLayers(outfit: ChickenOutfit, art = CHICKEN_ART): Layer[] {
  const item = outfit.item === 'none' ? undefined : art.items[outfit.item];
  const wings = wingLayers(outfit.skin);
  const layers = [
    item?.behind && toLayer(item),
    wings.far,
    toLayer(art.skins[outfit.skin]),
    wings.near,
    outfit.eyes !== 'normal' && toLayer(art.eyes[outfit.eyes]),
    outfit.hat !== 'none' && toLayer(art.hats[outfit.hat]),
    item && !item.behind && toLayer(item),
  ];
  return layers.filter((layer): layer is Layer => !!layer);
}

/**
 * The player's chicken. The poses use the same frame as the skins, so the feet stay put
 * when the picture switches. tail is where the egg leaves the fire pose, in % of the box,
 * for the chicken as drawn (facing right, tail on the left).
 */
export const SHOOTER_ART = {
  skin: 'brown' as Skin,
  stand: `${DIR}/skins/brown.webp`,
  crouch: `${DIR}/shooter/crouch.webp`,
  fire: `${DIR}/shooter/fire.webp`,
  tail: { x: 17.5, y: 61.3 },
  /** Only the player is an admiral. Placed for the standing pose. */
  cap: { src: `${DIR}/shooter/admiral-cap.webp`, left: 61, top: 1.5, width: 27 },
  /** How far the head is from where it is when standing, in % of the box, so the cap stays on it. */
  headMove: { stand: { x: 0, y: 0 }, crouch: { x: 8.7, y: 22.7 }, fire: { x: 13.7, y: 22.1 } },
  /** The same for the shoulders, so the wings stay on when you shoot in the air. */
  shoulderMove: { stand: { x: 0, y: 0 }, crouch: { x: 3.5, y: 5.5 }, fire: { x: 4, y: 2.5 } },
};

/**
 * The boss, cut from a Gemini picture with tools/chicken-art.mjs (--frame 312,0,745 --size 700). The cannon,
 * its glow and the rocket flames are drawn. All numbers are % of his square box, for the picture as it is (tail on the left).
 */
export const BOSS_ART = {
  body: `${DIR}/boss/steelbutt.webp`,
  cannon: `${DIR}/boss/cannon.svg`,
  cannonHot: `${DIR}/boss/cannon-hot.svg`,
  flame: `${DIR}/boss/flame.svg`,
  bolt: `${DIR}/boss/bolt.svg`,
  /** Where the eggs leave the cannon. */
  muzzle: { x: 1.5, y: 64.5 },
};

export const EGG_ART = {
  egg: `${DIR}/eggs/egg.webp`,
  splat: `${DIR}/eggs/splat.webp`,
};
