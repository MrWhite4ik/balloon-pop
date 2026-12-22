import { BOSS_ART } from '../chicken/chicken-art';
import { Box, Facing, Point, distance, flyOut, shrink, tailPoint, tailToward, tiltToward } from '../eggs/egg-flight';
import { BossPhase, BossRules } from '../game-rules';

/**
 * What the boss is doing. A round is: aim and burst, once or twice; in the middle of the fight also
 * land and spray along the ground; then overheat, and rise again if he was on the ground.
 */
export type BossAction = 'enter' | 'aim' | 'burst' | 'land' | 'spray' | 'overheat' | 'rise' | 'beaten';

/** An egg he fires. It flies straight, past you if it misses, until it hits the ground or leaves the field. */
export interface BossShot {
  from: Point;
  to: Point;
  /** How long it is in the air, in ms. */
  duration: number;
}

const ENTER_MS = 1400;
const LAND_MS = 900;
const RISE_MS = 800;
/** When the volleys along the ground come, in ms after he landed: uneven, so hopping to a beat does not help. */
const VOLLEYS_MS = [800, 1650, 2250];
const LAST_LOOK_MS = 400;
/** The room above him for his name and health bar, in px. */
const STATUS_HEIGHT = 64;
/** One volley is a low egg that you have to jump over, and eggs that go up at these angles. */
const FAN_DEGREES = [30, 48, 66];
/** The middle of your chicken when it stands, in px above the bottom of the field. */
const STANDING = 84;
/** On a very low screen he hangs right above you; his eggs then fly as if they had this far to go, in px. */
const MIN_DROP = 150;
/** When he is furious, his stream of eggs swings around you once in this time. */
const SWING_MS = 1300;
/** An egg that leaves at a side or at the top flies on this far, so you do not see it stop. */
const OUT_OF_SIGHT = 40;

/** The brain of the boss: where he is, what he does and what he shoots. It knows nothing about the screen. */
export class BossFight {
  hp: number;
  readonly maxHp: number;
  action: BossAction = 'enter';
  /** His middle, in viewport px. */
  x: number;
  y: number;
  /** Which way his cannon points, and how far it is tipped down, in degrees. */
  facing: Facing = 'left';
  tilt = 0;
  /** Volleys and eggs fired so far. */
  fired = 0;

  private phase: BossPhase;
  private burstsLeft = 0;
  private flyRight = true;
  private onGround = false;
  private landingX = 0;
  private lastStep?: number;
  private startedAt?: number;
  private startedFrom: Point;
  private firedInAction = 0;

  constructor(
    private readonly rules: BossRules,
    private field: Box,
  ) {
    this.hp = this.maxHp = rules.maxHp;
    this.phase = rules.phases[0];
    this.x = (field.left + field.right) / 2;
    this.y = field.top - this.size / 2;
    this.startedFrom = this.center();
  }

  /** The side of his square picture, in px. */
  get size(): number {
    const { left, top, right, bottom } = this.field;
    return Math.min(350, (bottom - top) * 0.42, (right - left) * 0.6);
  }

  /** Too hot to shoot: your eggs hurt him more now. */
  get hot(): boolean {
    return this.action === 'overheat';
  }

  /** In the last part of the fight he almost never stops shooting. */
  get furious(): boolean {
    return this.hp > 0 && this.phaseNow() === this.rules.phases[this.rules.phases.length - 1];
  }

  /** On his feet, so his rockets are off. */
  get landed(): boolean {
    return this.onGround;
  }

  /** The bottom of the field, in viewport px. */
  get ground(): number {
    return this.field.bottom;
  }

  /** The window has another size now. */
  fit(field: Box): void {
    this.field = field;
    this.x = this.inside(this.x);
    this.landingX = this.inside(this.landingX);
    this.startedFrom.x = this.inside(this.startedFrom.x);
    if (this.onGround) this.y = this.groundY;
    // While he moves up or down he ends at the right height by himself.
    else if (!['enter', 'land', 'rise'].includes(this.action)) this.y = this.hoverY;
  }

  center(): Point {
    return { x: this.x, y: this.y };
  }

  box(): Box {
    const half = this.size / 2;
    return { left: this.x - half, top: this.y - half, right: this.x + half, bottom: this.y + half };
  }

  /** Where one of your eggs has to be to hit him. */
  hitBox(): Box {
    return shrink(this.box(), 0.2);
  }

  /** Where his eggs come out. */
  muzzle(): Point {
    return tailPoint(this.box(), BOSS_ART.muzzle, this.facing, this.tilt);
  }

  /** One of your eggs hit him. */
  hit(): void {
    if (this.action === 'beaten') return;
    this.hp = Math.max(0, this.hp - (this.hot ? this.rules.hotDamage : 1));
    if (this.hp === 0) this.action = 'beaten';
  }

  /** One frame. you is the middle of your chicken. Returns the eggs he fires in this frame. */
  step(now: number, you: Point): BossShot[] {
    const seconds = (now - (this.lastStep ?? now)) / 1000;
    this.lastStep = now;
    this.startedAt ??= now;
    const since = now - this.startedAt;

    switch (this.action) {
      case 'enter':
        this.glideTo(this.x, this.hoverY, since / ENTER_MS);
        if (since >= ENTER_MS) this.nextRound(now);
        return [];
      case 'aim':
        this.flyAround(seconds);
        this.pointAt(you);
        if (since >= this.phase.aimMs) this.begin('burst', now);
        return [];
      case 'burst':
        this.flyAround(seconds);
        return this.burst(now, since, you);
      case 'land':
        this.glideTo(this.landingX, this.groundY, since / LAND_MS);
        this.pointAt(you);
        if (since >= LAND_MS) {
          this.onGround = true;
          this.begin('spray', now);
        }
        return [];
      case 'spray':
        return this.spray(now, since, you);
      case 'overheat':
        if (since < this.phase.heatMs) return [];
        if (this.onGround) this.begin('rise', now);
        else this.nextRound(now);
        return [];
      case 'rise':
        this.onGround = false;
        this.glideTo(this.x, this.hoverY, since / RISE_MS);
        if (since >= RISE_MS) this.nextRound(now);
        return [];
      case 'beaten':
        return [];
    }
  }

  private burst(now: number, since: number, you: Point): BossShot[] {
    const { eggs, gapMs, swing } = this.phase;
    const target = { x: you.x + swing * Math.sin((since / SWING_MS) * 2 * Math.PI), y: you.y };
    this.pointAt(target);
    const due = Math.min(eggs, Math.floor(since / gapMs) + 1);
    const shots: BossShot[] = [];
    for (; this.firedInAction < due; this.firedInAction++) shots.push(this.shoot(target));
    if (this.firedInAction === eggs) this.afterBurst(now, you);
    return shots;
  }

  private afterBurst(now: number, you: Point): void {
    this.burstsLeft--;
    if (this.burstsLeft > 0) return this.begin('aim', now);
    if (!this.phase.groundAttack) return this.begin('overheat', now);
    // On the side away from you, so you have room to see the eggs coming.
    const { left, right } = this.field;
    this.landingX = you.x < (left + right) / 2 ? right - this.size / 2 : left + this.size / 2;
    this.begin('land', now);
  }

  private spray(now: number, since: number, you: Point): BossShot[] {
    const low = { x: you.x, y: this.field.bottom - STANDING };
    this.pointAt(low);
    if (since >= VOLLEYS_MS[this.firedInAction]) {
      this.firedInAction++;
      const from = this.muzzle();
      const ahead = this.facing === 'left' ? -1 : 1;
      const up = FAN_DEGREES.map((degrees) => (degrees * Math.PI) / 180);
      return [low, ...up.map((angle) => ({ x: from.x + ahead * Math.cos(angle), y: from.y - Math.sin(angle) }))].map((point) => this.shoot(point));
    }
    if (since >= VOLLEYS_MS[VOLLEYS_MS.length - 1] + LAST_LOOK_MS) this.begin('overheat', now);
    return [];
  }

  private shoot(through: Point): BossShot {
    this.fired++;
    const from = this.muzzle();
    const { left, top, right, bottom } = this.field;
    const to = flyOut(from, through, { left: left - OUT_OF_SIGHT, top: top - OUT_OF_SIGHT, right: right + OUT_OF_SIGHT, bottom: bottom - 10 });
    return { from, to, duration: (distance(from, to) / this.shortestShot) * this.phase.eggMs };
  }

  private nextRound(now: number): void {
    this.phase = this.phaseNow();
    this.burstsLeft = this.phase.bursts;
    this.begin('aim', now);
  }

  /** The last phase that he is weak enough for. */
  private phaseNow(): BossPhase {
    const left = this.hp / this.maxHp;
    return this.rules.phases.filter((phase) => left <= phase.from).pop() ?? this.rules.phases[0];
  }

  private begin(action: BossAction, now: number): void {
    this.action = action;
    this.startedAt = now;
    this.startedFrom = this.center();
    this.firedInAction = 0;
  }

  /** His height when he flies and when he stands. */
  private get hoverY(): number {
    return this.field.top + STATUS_HEIGHT + this.size / 2;
  }

  private get groundY(): number {
    return this.field.bottom - this.size / 2;
  }

  /** From his cannon, pointing straight down, to the middle of your chicken, in px. */
  private get shortestShot(): number {
    return Math.max(MIN_DROP, this.field.bottom - STANDING - this.hoverY - this.size / 2);
  }

  /** The nearest place to x where all of him is in the field. */
  private inside(x: number): number {
    const half = this.size / 2;
    return Math.min(this.field.right - half, Math.max(this.field.left + half, x));
  }

  private flyAround(seconds: number): void {
    const x = this.x + (this.flyRight ? 1 : -1) * this.phase.flySpeed * seconds;
    this.x = this.inside(x);
    if (x !== this.x) this.flyRight = !this.flyRight;
  }

  private glideTo(x: number, y: number, part: number): void {
    const p = Math.min(1, part);
    const eased = p * p * (3 - 2 * p);
    this.x = this.startedFrom.x + (x - this.startedFrom.x) * eased;
    this.y = this.startedFrom.y + (y - this.startedFrom.y) * eased;
  }

  private pointAt(target: Point): void {
    // Turn around only when you are clearly on the other side, not at every step right below him.
    const behind = this.facing === 'left' ? target.x - this.x : this.x - target.x;
    if (behind > 40) this.facing = tailToward(this.x, target.x);
    this.tilt = tiltToward(this.center(), target, this.facing, BOSS_ART.muzzle);
  }
}
