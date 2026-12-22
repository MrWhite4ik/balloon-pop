import { CHICKEN_ART, EGG_ART, SHOOTER_ART, outfitLayers } from './chicken-art';
import {
  ChickenOutfit,
  EYES,
  HATS,
  ITEMS,
  SKINS,
  describeOutfit,
  randomOutfit,
} from './chicken-outfit';

const plain: ChickenOutfit = { skin: 'classic', hat: 'none', eyes: 'normal', item: 'none' };

describe('randomOutfit', () => {
  it('picks the first option of every layer when the dice roll 0', () => {
    expect(randomOutfit(() => 0)).toEqual({ skin: 'classic', hat: 'none', eyes: 'normal', item: 'none' });
  });

  it('picks the last option of every layer when the dice roll just under 1', () => {
    expect(randomOutfit(() => 0.9999)).toEqual({ skin: 'polish', hat: 'ninja', eyes: 'monocle', item: 'balloon' });
  });

  it('never goes out of range, even if the dice roll exactly 1', () => {
    const outfit = randomOutfit(() => 1);
    expect(SKINS).toContain(outfit.skin);
    expect(HATS).toContain(outfit.hat);
    expect(EYES).toContain(outfit.eyes);
    expect(ITEMS).toContain(outfit.item);
  });

  it('never puts glasses under a helmet that covers the face', () => {
    for (let i = 0; i < 2000; i++) {
      const outfit = randomOutfit();
      if (outfit.hat === 'viking' || outfit.hat === 'football') expect(outfit.eyes).toBe('normal');
    }
  });

  it('can produce every option of every layer', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const outfit = randomOutfit();
      seen.add(`skin:${outfit.skin}`).add(`hat:${outfit.hat}`).add(`eyes:${outfit.eyes}`).add(`item:${outfit.item}`);
    }
    const all = [
      ...SKINS.map((o) => `skin:${o}`),
      ...HATS.map((o) => `hat:${o}`),
      ...EYES.map((o) => `eyes:${o}`),
      ...ITEMS.map((o) => `item:${o}`),
    ];
    expect(all.filter((o) => !seen.has(o))).toEqual([]);
  });
});

describe('describeOutfit', () => {
  it('names just the skin for a plain chicken', () => {
    expect(describeOutfit({ ...plain, skin: 'zombie' })).toBe('zombie chicken');
  });

  it('lists hat, eyes and item', () => {
    expect(describeOutfit({ skin: 'golden', hat: 'crown', eyes: 'sunglasses', item: 'banana' })).toBe(
      'golden chicken with a crown, sunglasses, a banana'
    );
  });
});

describe('outfitLayers', () => {
  const srcs = (outfit: ChickenOutfit) => outfitLayers(outfit).map((layer) => layer.src);

  it('is only the skin for a plain chicken, filling the whole box', () => {
    expect(outfitLayers(plain)).toEqual([{ src: CHICKEN_ART.skins.classic.src, left: 0, top: 0, width: 100 }]);
  });

  it('stacks skin, eyes, hat, then the item in front', () => {
    expect(srcs({ skin: 'black', hat: 'cowboy', eyes: 'monocle', item: 'banana' })).toEqual([
      CHICKEN_ART.skins.black.src,
      CHICKEN_ART.eyes.monocle.src,
      CHICKEN_ART.hats.cowboy.src,
      CHICKEN_ART.items.banana.src,
    ]);
  });

  it('puts the balloon behind the chicken', () => {
    expect(srcs({ ...plain, item: 'balloon' })).toEqual([CHICKEN_ART.items.balloon.src, CHICKEN_ART.skins.classic.src]);
  });

  it('uses the position and size set for a piece', () => {
    const art = { ...CHICKEN_ART, hats: { ...CHICKEN_ART.hats, crown: { src: 'crown.png', left: 50, top: -5, width: 30 } } };
    expect(outfitLayers({ ...plain, hat: 'crown' }, art)[1]).toEqual({ src: 'crown.png', left: 50, top: -5, width: 30 });
  });
});

describe('chicken art files', () => {
  const pieces = [
    ...Object.values(CHICKEN_ART.skins),
    ...Object.values(CHICKEN_ART.hats),
    ...Object.values(CHICKEN_ART.eyes),
    ...Object.values(CHICKEN_ART.items),
    SHOOTER_ART.cap,
    ...[SHOOTER_ART.stand, SHOOTER_ART.crouch, SHOOTER_ART.fire, EGG_ART.egg, EGG_ART.splat].map((src) => ({ src })),
  ];

  it('all exist', async () => {
    const missing: string[] = [];
    for (const piece of pieces) {
      const response = await fetch(`/${piece.src}`);
      if (!response.ok) missing.push(piece.src);
    }
    expect(missing).toEqual([]);
  });
});

describe('breeds', () => {
  it('describes Silkie and Polish chickens by breed', () => {
    expect(describeOutfit({ ...plain, skin: 'silkie' })).toBe('Silkie chicken');
    expect(describeOutfit({ ...plain, skin: 'polish', hat: 'party' })).toBe('Polish chicken with a party hat');
  });
});
