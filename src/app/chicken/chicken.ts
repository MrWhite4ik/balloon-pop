import { Facing } from '../eggs/egg-flight';
import { ChickenOutfit, randomOutfit } from './chicken-outfit';

export interface IChicken {
  id: string;
  outfit: ChickenOutfit;
  /** Which way its tail points while it flies. */
  facing: Facing;
  /** How long it takes from the ground to the top of the screen. */
  flightMs: number;
}

/** The part of its flight that you can see a chicken for. After that it goes behind the bar at the top. */
export const IN_SIGHT = 0.6;

let nextId = 1;

export function createChicken(rng: () => number = Math.random): IChicken {
  return {
    id: `chicken-${nextId++}`,
    outfit: randomOutfit(rng),
    facing: rng() < 0.5 ? 'left' : 'right',
    flightMs: 5000 + rng() * 5000,
  };
}
