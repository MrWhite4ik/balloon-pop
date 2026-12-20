import { ChickenOutfit, Eyes, Hat, Item, Skin } from './chicken-outfit';

/**
 * One picture in the chicken's stack of layers.
 * left, top and width are percentages of the chicken's square box (defaults: 0, 0, 100),
 * so a piece that is smaller than the chicken, like a hat cut out of a bigger picture,
 * can be placed and sized on the head.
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
 * Where every layer's picture comes from. To use new art (e.g. PNGs made in Gemini),
 * put the files in src/assets/chickens and change the paths here; nudge left/top/width
 * until each piece sits right on the chicken.
 */
export const CHICKEN_ART: {
  skins: Record<Skin, ArtPiece>;
  hats: Record<Exclude<Hat, 'none'>, ArtPiece>;
  eyes: Record<Exclude<Eyes, 'normal'>, ArtPiece>;
  items: Record<Exclude<Item, 'none'>, ArtPiece>;
} = {
  skins: {
    classic: { src: `${DIR}/skins/classic.svg` },
    brown: { src: `${DIR}/skins/brown.svg` },
    black: { src: `${DIR}/skins/black.svg` },
    golden: { src: `${DIR}/skins/golden.svg` },
    zombie: { src: `${DIR}/skins/zombie.svg` },
    rainbow: { src: `${DIR}/skins/rainbow.svg` },
  },
  hats: {
    party: { src: `${DIR}/hats/party.svg` },
    cowboy: { src: `${DIR}/hats/cowboy.svg` },
    crown: { src: `${DIR}/hats/crown.svg` },
    beanie: { src: `${DIR}/hats/beanie.svg` },
    chef: { src: `${DIR}/hats/chef.svg` },
  },
  eyes: {
    sunglasses: { src: `${DIR}/eyes/sunglasses.svg` },
    hearts: { src: `${DIR}/eyes/hearts.svg` },
    monocle: { src: `${DIR}/eyes/monocle.svg` },
  },
  items: {
    banana: { src: `${DIR}/items/banana.svg` },
    duck: { src: `${DIR}/items/duck.svg` },
    baguette: { src: `${DIR}/items/baguette.svg` },
    balloon: { src: `${DIR}/items/balloon.svg`, behind: true },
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
