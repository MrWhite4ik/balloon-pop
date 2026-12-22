import { InjectionToken } from '@angular/core';

/** How the boss fights in one part of the fight. */
export interface BossPhase {
  /** It starts when he has this part of his health left (1 = all of it). */
  from: number;
  /** He turns and aims this long before a burst (ms). */
  aimMs: number;
  /** Bursts before he overheats, eggs in a burst, and the time between two eggs (ms). */
  bursts: number;
  eggs: number;
  gapMs: number;
  /** How long an egg that he drops straight down on you is in the air (ms): your time to get away, on every screen. */
  eggMs: number;
  /** How fast he flies from side to side (px per second). */
  flySpeed: number;
  /** How far his stream of eggs swings to both sides of you (px). 0 means straight at you. */
  swing: number;
  /** After the bursts he lands and shoots along the ground, so you have to jump. */
  groundAttack: boolean;
  /** How long he is too hot to shoot (ms). */
  heatMs: number;
}

export interface BossRules {
  /** He comes when you have hit this many chickens. */
  atScore: number;
  maxHp: number;
  /** HP you lose when one of his eggs hits you. There are many of them, so each hurts less than a chicken's. */
  eggDamage: number;
  /** What one of your eggs takes off him while he is too hot to shoot. Otherwise it takes 1. */
  hotDamage: number;
  phases: BossPhase[];
}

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
  boss: BossRules;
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
  boss: {
    atScore: 30,
    maxHp: 150,
    eggDamage: 10,
    hotDamage: 2,
    phases: [
      { from: 1, aimMs: 900, bursts: 2, eggs: 5, gapMs: 120, eggMs: 435, flySpeed: 140, swing: 0, groundAttack: false, heatMs: 2000 },
      { from: 0.5, aimMs: 700, bursts: 1, eggs: 7, gapMs: 110, eggMs: 405, flySpeed: 190, swing: 60, groundAttack: true, heatMs: 2000 },
      { from: 0.25, aimMs: 450, bursts: 1, eggs: 24, gapMs: 90, eggMs: 375, flySpeed: 270, swing: 170, groundAttack: false, heatMs: 1300 },
    ],
  },
};

export const GAME_RULES = new InjectionToken<GameRules>('GAME_RULES', {
  providedIn: 'root',
  factory: () => DEFAULT_GAME_RULES,
});
