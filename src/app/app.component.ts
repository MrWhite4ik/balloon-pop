import {
  AfterViewInit,
  Component,
  HostListener,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
  isDevMode,
} from '@angular/core';
import { BossFight, BossShot } from './boss/boss-fight';
import { BossComponent } from './components/boss/boss.component';
import { ChickenComponent } from './components/chicken/chicken.component';
import { MapComponent } from './components/map/map.component';
import { ShooterComponent, ShooterPose } from './components/shooter/shooter.component';
import { IChicken, IN_SIGHT, createChicken } from './chicken/chicken';
import { EGG_ART } from './chicken/chicken-art';
import { Box, Facing, Point, eggPosition, eggSpin, flightDurationMs, isInside, tailToward } from './eggs/egg-flight';
import { FRAME_SCHEDULER } from './game-loop';
import { GAME_RULES } from './game-rules';
import { jumpHeight } from './jump';

/** How long the crouch and fire poses show when you shoot. */
export const CROUCH_MS = 120;
export const FIRE_MS = 220;
const SPLAT_MS = 700;
const HURT_MS = 350;
/** How long the warning shows before the boss comes, and how long he blows up before you have won. */
export const WARNING_MS = 2200;
export const WIN_MS = 2600;
/** The bar at the top covers this much of the screen, in px. */
const TOOLBAR = 64;
/** How close to the screen edge the player's chicken may walk. */
const EDGE = 80;

type Move = 'left' | 'right' | 'up';

/** By place on the keyboard, so A, D and W also work when the keys type other letters, and by letter for the rest. */
const MOVE_KEYS: Record<string, Move> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  a: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  d: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  w: 'up',
};

export type EggOwner = 'player' | 'enemy' | 'boss';
/** What an egg follows when you clicked on the boss instead of on a chicken. */
const BOSS_ID = 'boss';

export interface Egg {
  id: number;
  owner: EggOwner;
  from: Point;
  to: Point;
  start: number;
  duration: number;
  /** The chicken, or the boss, that the egg follows: set when you click right on it. */
  targetId?: string;
  facing: Facing;
  x: number;
  y: number;
  spin: number;
}

export interface Splat {
  id: number;
  x: number;
  y: number;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [BossComponent, ChickenComponent, MapComponent, ShooterComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss', './game-over.scss'],
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChildren(ChickenComponent) chickenViews!: QueryList<ChickenComponent>;
  @ViewChild(ShooterComponent) shooter!: ShooterComponent;

  readonly eggArt = EGG_ART;
  readonly rules = inject(GAME_RULES);
  readonly maxHp = this.rules.maxHp;
  chickensOnScreen = 3;
  chickens: IChicken[] = [];
  score = 0;
  missed = 0;
  hp = this.maxHp;
  gameOver = false;
  /** The warning that the boss is coming is on the screen. */
  warning = false;
  boss?: BossFight;
  won = false;
  /** Shows buttons that bring the boss at once and weaken him. Not in the published game. */
  readonly testing = isDevMode();

  pose: ShooterPose = 'stand';
  facing: Facing = 'left';
  shooterX = window.innerWidth / 2;
  walking = false;
  /** How high your chicken is above the ground, in px. */
  lift = 0;
  hurt = false;
  eggs: Egg[] = [];
  splats: Splat[] = [];

  private scheduleFrames = inject(FRAME_SCHEDULER);
  private stopFrames?: () => void;
  private enemyFireAt = new Map<string, number>();
  private firing = false;
  private held = new Set<Move>();
  /** When the jump that is going on began. */
  private jumpedAt?: number;
  /** ↑ was pressed since the last frame: a quick tap must not get lost between two frames. */
  private jumpAsked = false;
  private lastTick?: number;
  private nextId = 1;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    this.chickens = this.newChickens();
  }

  ngAfterViewInit(): void {
    this.stopFrames = this.scheduleFrames((now) => this.tick(now));
  }

  ngOnDestroy(): void {
    this.stopFrames?.();
    this.timers.forEach(clearTimeout);
  }

  get hpPercent(): number {
    return (this.hp / this.maxHp) * 100;
  }

  chickenPopHandler(chickenId: string) {
    this.score++;
    if (this.score >= this.rules.boss.atScore && !this.bossTime) this.meetBoss();
    this.replace(chickenId);
  }

  chickenMissHandler(chickenId: string) {
    if (!this.bossTime) this.missed++;
    this.replace(chickenId);
  }

  /** The boss is on his way or here: no more ordinary chickens. */
  get bossTime(): boolean {
    return this.warning || !!this.boss;
  }

  /** The chickens leave, your health fills up, and after a warning the boss comes. */
  meetBoss() {
    this.warning = true;
    this.hp = this.maxHp;
    this.enemyFireAt.clear();
    this.chickenViews?.forEach((view) => view.relax());
    this.later(() => {
      this.warning = false;
      this.boss = new BossFight(this.rules.boss, this.field());
    }, WARNING_MS);
  }

  /** For the test button: a quarter of his health at once, so you can see every part of the fight. */
  hurtBoss() {
    const { hp } = this.boss!;
    while (this.bossAlive && this.boss!.hp > hp - this.rules.boss.maxHp / 4) this.hitBoss();
  }

  /** A click on the field: shoot at that spot. */
  onFieldClick(event: MouseEvent) {
    this.fireAt({ x: event.clientX, y: event.clientY });
  }

  /** A click on (or Enter on) a chicken: shoot at it; the egg follows it as it flies. */
  fireAtChicken(chicken: ChickenComponent) {
    this.fireAt(chicken.center(), chicken.chicken().id);
  }

  fireAtBoss() {
    if (this.boss) this.fireAt(this.boss.center(), BOSS_ID);
  }

  fireAt(target: Point, targetId?: string) {
    if (this.gameOver || this.firing) return;
    this.firing = true;
    this.facing = tailToward(this.shooterX, target.x);
    this.pose = 'crouch';
    this.later(() => {
      if (this.gameOver) return;
      this.pose = 'fire';
      const from = this.shooter.tailPoint(this.facing);
      this.launch('player', { from, to: target, duration: flightDurationMs(from, target) }, targetId);
      this.later(() => {
        this.pose = 'stand';
        this.firing = false;
      }, FIRE_MS);
    }, CROUCH_MS);
  }

  restart() {
    this.clear();
    this.score = 0;
    this.missed = 0;
    this.chickens = this.newChickens();
  }

  /** Back to the start of the boss fight, with the score you had. */
  fightAgain() {
    this.clear();
    this.meetBoss();
  }

  private clear() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.hp = this.maxHp;
    this.gameOver = false;
    this.won = false;
    this.warning = false;
    this.boss = undefined;
    this.eggs = [];
    this.splats = [];
    this.pose = 'stand';
    this.firing = false;
    this.hurt = false;
    this.enemyFireAt.clear();
    this.jumpedAt = undefined;
    this.jumpAsked = false;
    this.lift = 0;
    this.shooterX = window.innerWidth / 2;
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    const move = this.moveFor(event);
    // Leave the browser's own shortcuts, like Ctrl+D, alone.
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    this.held.add(move);
    if (move === 'up' && !event.repeat) this.jumpAsked = true;
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent) {
    const move = this.moveFor(event);
    if (move) this.held.delete(move);
  }

  /** The key releases go to another window now, so stop instead of walking on forever. */
  @HostListener('window:blur')
  onBlur() {
    this.held.clear();
  }

  @HostListener('window:resize')
  onResize() {
    this.boss?.fit(this.field());
  }

  /** One frame of the game: move, let chickens fire, fly the eggs and check hits. */
  tick(now: number) {
    const seconds = this.lastTick === undefined ? 0 : (now - this.lastTick) / 1000;
    this.lastTick = now;
    this.jump(now);
    if (this.gameOver) return;

    this.move(seconds);
    this.enemiesFire(now);
    this.boss?.step(now, this.shooter.center()).forEach((shot) => this.launch('boss', shot));

    const flying: Egg[] = [];
    for (const egg of this.eggs) {
      if (this.truce && egg.owner !== 'player') continue;
      const followed = egg.targetId && this.targetOf(egg.targetId);
      if (followed) egg.to = followed.center();
      const elapsed = now - egg.start;
      const t = elapsed / egg.duration;
      // You lob your eggs. The chickens point their tail at you, so theirs come straight.
      const at = eggPosition(egg.from, egg.to, t, egg.owner === 'player' ? 1 : 0);
      egg.x = at.x;
      egg.y = at.y;
      egg.spin = eggSpin(elapsed, egg.facing);

      if (egg.owner === 'player') {
        const hit = this.chickenViews.find((view) => !view.popped() && isInside(at, view.hitBox()));
        if (hit) {
          hit.pop();
          continue;
        }
        if (this.bossAlive && isInside(at, this.boss!.hitBox())) {
          this.hitBoss();
          continue;
        }
      } else if (isInside(at, this.shooter.hitBox())) {
        this.takeHit(egg.owner);
        if (this.gameOver) return;
        continue;
      }

      if (t >= 1) {
        this.addSplat(egg.to);
        continue;
      }
      flying.push(egg);
    }
    this.eggs = flying;
  }

  /** Where the game is played, in viewport px. */
  private field(): Box {
    return { left: 0, top: TOOLBAR, right: window.innerWidth, bottom: window.innerHeight };
  }

  /** Nothing hurts you while the boss is announced, nor once he is beaten. */
  private get truce(): boolean {
    return this.warning || this.boss?.action === 'beaten';
  }

  private get bossAlive(): boolean {
    return !!this.boss && this.boss.action !== 'beaten';
  }

  private targetOf(id: string): { center(): Point } | undefined {
    if (id === BOSS_ID) return this.bossAlive ? this.boss : undefined;
    return this.chickenViews.find((view) => view.chicken().id === id && !view.popped());
  }

  private hitBoss() {
    this.boss!.hit();
    if (this.bossAlive) return;
    // Let him blow up first.
    this.later(() => {
      this.won = true;
      this.gameOver = true;
    }, WIN_MS);
  }

  /** Chickens that shoot turn their back and aim first, then fire, then fly on. */
  private enemiesFire(now: number) {
    this.chickenViews?.forEach((view) => {
      const id = view.chicken().id;
      const fireAt = this.enemyFireAt.get(id);
      if (fireAt === undefined || view.popped()) return;
      if (view.pose() === 'fire') {
        if (now < fireAt + FIRE_MS) return;
        this.enemyFireAt.delete(id);
        view.relax();
        return;
      }
      if (now < fireAt - this.rules.enemyAimMs) return;
      const target = this.shooter.center();
      view.aimAt(target);
      if (now < fireAt) return;
      view.fire();
      // It may be a slow frame late: show the whole kick from now.
      this.enemyFireAt.set(id, now);
      const from = view.tailPoint();
      this.launch('enemy', { from, to: target, duration: flightDurationMs(from, target) * this.rules.enemyEggSlowdown });
    });
  }

  private takeHit(owner: EggOwner) {
    // His eggs come so fast that you need a moment to get out of the way.
    if (owner === 'boss' && this.hurt) return;
    const damage = owner === 'boss' ? this.rules.boss.eggDamage : this.rules.eggDamage;
    this.hp = Math.max(0, this.hp - damage);
    this.hurt = true;
    this.later(() => (this.hurt = false), HURT_MS);
    if (this.hp === 0) {
      this.gameOver = true;
      this.eggs = [];
      this.chickens = [];
      this.enemyFireAt.clear();
    }
  }

  private launch(owner: EggOwner, { from, to, duration }: BossShot, targetId?: string) {
    const start = this.lastTick ?? performance.now();
    this.eggs = [
      ...this.eggs,
      {
        id: this.nextId++,
        owner,
        from,
        to,
        start,
        duration,
        targetId,
        facing: to.x < from.x ? 'left' : 'right',
        x: from.x,
        y: from.y,
        spin: 0,
      },
    ];
  }

  private addSplat(at: Point) {
    const splat = { id: this.nextId++, x: at.x, y: at.y };
    this.splats = [...this.splats, splat];
    this.later(() => (this.splats = this.splats.filter((s) => s !== splat)), SPLAT_MS);
  }

  private move(seconds: number) {
    const direction = (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
    const x = this.shooterX + direction * this.rules.moveSpeed * seconds;
    this.shooterX = Math.min(window.innerWidth - EDGE, Math.max(EDGE, x));
    this.walking = direction !== 0 && this.lift === 0;
    // Look where you walk, so the tail points the other way; but keep it on the target while shooting.
    if (direction !== 0 && !this.firing) this.facing = direction > 0 ? 'left' : 'right';
  }

  private jump(now: number) {
    const wanted = (this.jumpAsked || this.held.has('up')) && !this.gameOver;
    this.jumpAsked = false;
    if (this.jumpedAt === undefined && wanted) this.jumpedAt = now;
    if (this.jumpedAt === undefined) return;
    this.lift = jumpHeight((now - this.jumpedAt) / 1000, this.rules.jumpSpeed, this.rules.gravity);
    if (this.lift === 0 && now > this.jumpedAt) this.jumpedAt = undefined;
  }

  private moveFor(event: KeyboardEvent): Move | undefined {
    return MOVE_KEYS[event.code] ?? MOVE_KEYS[event.key] ?? MOVE_KEYS[event.key.toLowerCase()];
  }

  private replace(chickenId: string) {
    this.enemyFireAt.delete(chickenId);
    if (this.gameOver) return;
    const others = this.chickens.filter((chicken) => chicken.id !== chickenId);
    this.chickens = this.bossTime ? others : [...others, this.newChicken()];
  }

  private newChickens(): IChicken[] {
    return Array.from({ length: this.chickensOnScreen }, () => this.newChicken());
  }

  private newChicken(): IChicken {
    const chicken = createChicken();
    if (Math.random() < this.rules.enemyFireChance) {
      const { min, max } = this.rules.enemyFireDelayMs;
      const latest = Math.min(max, chicken.flightMs * IN_SIGHT);
      this.enemyFireAt.set(chicken.id, (this.lastTick ?? performance.now()) + min + Math.random() * (latest - min));
    }
    return chicken;
  }

  private later(callback: () => void, ms: number) {
    const timer = setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== timer);
      callback();
    }, ms);
    this.timers.push(timer);
  }
}
