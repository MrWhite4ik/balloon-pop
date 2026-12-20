import { ChickenOutfit, randomOutfit } from './chicken-outfit';

export interface IChicken {
  id: string;
  outfit: ChickenOutfit;
}

let nextId = 1;

export function createChicken(rng: () => number = Math.random): IChicken {
  return { id: `chicken-${nextId++}`, outfit: randomOutfit(rng) };
}
