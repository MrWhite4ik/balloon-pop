import {
  AfterViewInit,
  Component,
  HostListener,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
} from '@angular/core';
import { ChickenComponent } from './components/chicken/chicken.component';
import { ShooterComponent, ShooterPose } from './components/shooter/shooter.component';
import { IChicken, createChicken } from './chicken/chicken';
import { EGG_ART } from './chicken/chicken-art';
import { Facing, Point, eggPosition, eggSpin, flightDurationMs, isInside, tailToward } from './eggs/egg-flight';
import { FRAME_SCHEDULER } from './game-loop';
import { GAME_RULES } from './game-rules';

/** How long the crouch and fire poses show when you shoot. */
export const CROUCH_MS = 120;
export const FIRE_MS = 220;
const SPLAT_MS = 700;
const HURT_MS = 350;
/** How close to the screen edge the player's chicken may walk. */
const EDGE = 80;

export type EggOwner = 'player' | 'enemy';

export interface Egg {
  id: number;
  owner: EggOwner;
  from: Point;
  to: Point;
  start: number;
  duration: number;
  /** A chicken the egg follows: set when you click right on a chicken. */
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
  imports: [ChickenComponent, ShooterComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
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

  pose: ShooterPose = 'stand';
  facing: Facing = 'left';
  shooterX = window.innerWidth / 2;
  hurt = false;
  eggs: Egg[] = [];
  splats: Splat[] = [];

  private scheduleFrames = inject(FRAME_SCHEDULER);
  private stopFrames?: () => void;
  private enemyFireAt = new Map<string, number>();
  private firing = false;
  private held = new Set<'left' | 'right'>();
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
    this.replace(chickenId);
  }

  chickenMissHandler(chickenId: string) {
    this.missed++;
    this.replace(chickenId);
  }

  /** A click on the field: shoot at that spot. */
  onFieldClick(event: MouseEvent) {
    this.fireAt({ x: event.clientX, y: event.clientY });
  }

  /** A click on (or Enter on) a chicken: shoot at it; the egg follows it as it flies. */
  fireAtChicken(chicken: ChickenComponent) {
    this.fireAt(chicken.center(), chicken.chicken().id);
  }

  fireAt(target: Point, targetId?: string) {
    if (this.gameOver || this.firing) return;
    this.firing = true;
    this.facing = tailToward(this.shooterX, target.x);
    this.pose = 'crouch';
    this.later(() => {
      if (this.gameOver) return;
      this.pose = 'fire';
      this.launch('player', this.shooter.tailPoint(this.facing), target, targetId);
      this.later(() => {
        this.pose = 'stand';
        this.firing = false;
      }, FIRE_MS);
    }, CROUCH_MS);
  }

  restart() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.score = 0;
    this.missed = 0;
    this.hp = this.maxHp;
    this.gameOver = false;
    this.eggs = [];
    this.splats = [];
    this.pose = 'stand';
    this.firing = false;
    this.hurt = false;
    this.enemyFireAt.clear();
    this.shooterX = window.innerWidth / 2;
    this.chickens = this.newChickens();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    const direction = this.direction(event);
    if (!direction) return;
    event.preventDefault();
    this.held.add(direction);
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent) {
    const direction = this.direction(event);
    if (direction) this.held.delete(direction);
  }

  /** One frame of the game: move, let chickens fire, fly the eggs and check hits. */
  tick(now: number) {
    const seconds = this.lastTick === undefined ? 0 : (now - this.lastTick) / 1000;
    this.lastTick = now;
    if (this.gameOver) return;

    this.move(seconds);
    this.enemiesFire(now);

    const flying: Egg[] = [];
    for (const egg of this.eggs) {
      if (egg.targetId) {
        const target = this.chickenViews.find((view) => view.chicken().id === egg.targetId && !view.popped());
        if (target) egg.to = target.center();
      }
      const elapsed = now - egg.start;
      const t = elapsed / egg.duration;
      const at = eggPosition(egg.from, egg.to, t);
      egg.x = at.x;
      egg.y = at.y;
      egg.spin = eggSpin(elapsed, egg.facing);

      if (egg.owner === 'player') {
        const hit = this.chickenViews.find((view) => !view.popped() && isInside(at, view.hitBox()));
        if (hit) {
          hit.pop();
          continue;
        }
      } else if (isInside(at, this.shooter.hitBox())) {
        this.takeHit();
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

  private enemiesFire(now: number) {
    this.chickenViews?.forEach((view) => {
      const id = view.chicken().id;
      const fireAt = this.enemyFireAt.get(id);
      if (fireAt === undefined || now < fireAt || view.popped()) return;
      this.enemyFireAt.delete(id);
      this.launch('enemy', view.tailPoint(), this.shooter.center());
    });
  }

  private takeHit() {
    this.hp = Math.max(0, this.hp - this.rules.eggDamage);
    this.hurt = true;
    this.later(() => (this.hurt = false), HURT_MS);
    if (this.hp === 0) {
      this.gameOver = true;
      this.eggs = [];
      this.chickens = [];
      this.enemyFireAt.clear();
    }
  }

  private launch(owner: EggOwner, from: Point, to: Point, targetId?: string) {
    const start = this.lastTick ?? performance.now();
    const slowdown = owner === 'enemy' ? this.rules.enemyEggSlowdown : 1;
    this.eggs = [
      ...this.eggs,
      {
        id: this.nextId++,
        owner,
        from,
        to,
        start,
        duration: flightDurationMs(from, to) * slowdown,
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
  }

  private direction(event: KeyboardEvent): 'left' | 'right' | undefined {
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') return 'left';
    if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') return 'right';
    return undefined;
  }

  private replace(chickenId: string) {
    this.enemyFireAt.delete(chickenId);
    if (this.gameOver) return;
    this.chickens = this.chickens.filter((chicken) => chicken.id !== chickenId).concat(this.newChicken());
  }

  private newChickens(): IChicken[] {
    return Array.from({ length: this.chickensOnScreen }, () => this.newChicken());
  }

  private newChicken(): IChicken {
    const chicken = createChicken();
    if (Math.random() < this.rules.enemyFireChance) {
      const { min, max } = this.rules.enemyFireDelayMs;
      this.enemyFireAt.set(chicken.id, (this.lastTick ?? performance.now()) + min + Math.random() * (max - min));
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
