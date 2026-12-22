import { InjectionToken } from '@angular/core';

/** The numbers that decide how hard the game is. Change them here to tune it. */
export interface GameRules {
  maxHp: number;
  /** HP lost when a chicken's egg hits you. */
  eggDamage: number;
  /** Chance (0–1) that a flying chicken shoots at you at all. */
  enemyFireChance: number;
  /** A chicken that shoots does it once, this long after it appears (ms), and always while you can still see it. */
  enemyFireDelayMs: { min: number; max: number };
  /** It turns its back and aims for this long before the egg comes out (ms), so you can see it coming. */
  enemyAimMs: number;
  /** The chickens' eggs fly this many times slower than yours, so you can dodge them. */
  enemyEggSlowdown: number;
  /** How fast you walk with ← → or A / D (px per second). */
  moveSpeed: number;
  /** How fast you leave the ground when you jump with ↑ or W (px per second). */
  jumpSpeed: number;
  /** How hard you are pulled back down (px per second²). Lower means a higher, longer jump. */
  gravity: number;
}

export const DEFAULT_GAME_RULES: GameRules = {
  maxHp: 100,
  eggDamage: 35,
  enemyFireChance: 0.5,
  enemyFireDelayMs: { min: 2500, max: 6000 },
  enemyAimMs: 700,
  enemyEggSlowdown: 1.6,
  moveSpeed: 420,
  jumpSpeed: 900,
  gravity: 2200,
};

export const GAME_RULES = new InjectionToken<GameRules>('GAME_RULES', {
  providedIn: 'root',
  factory: () => DEFAULT_GAME_RULES,
});
