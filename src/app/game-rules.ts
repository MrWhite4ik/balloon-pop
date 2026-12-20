import { InjectionToken } from '@angular/core';

/** The numbers that decide how hard the game is. Change them here to tune it. */
export interface GameRules {
  maxHp: number;
  /** HP lost when a chicken's egg hits you. */
  eggDamage: number;
  /** Chance (0–1) that a flying chicken shoots at you at all. */
  enemyFireChance: number;
  /** A chicken that shoots does it once, this long after it appears (ms). */
  enemyFireDelayMs: { min: number; max: number };
  /** The chickens' eggs fly this many times slower than yours, so you can dodge them. */
  enemyEggSlowdown: number;
  /** How fast you walk with ← → or A / D (px per second). */
  moveSpeed: number;
}

export const DEFAULT_GAME_RULES: GameRules = {
  maxHp: 100,
  eggDamage: 35,
  enemyFireChance: 0.5,
  enemyFireDelayMs: { min: 2500, max: 6000 },
  enemyEggSlowdown: 1.6,
  moveSpeed: 420,
};

export const GAME_RULES = new InjectionToken<GameRules>('GAME_RULES', {
  providedIn: 'root',
  factory: () => DEFAULT_GAME_RULES,
});
