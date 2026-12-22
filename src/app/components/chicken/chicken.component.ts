import {
  Component,
  ElementRef,
  EventEmitter,
  OnDestroy,
  OnInit,
  Output,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { AnimationBuilder, AnimationPlayer, animate, style } from '@angular/animations';
import { IChicken } from '../../chicken/chicken';
import { SHOOTER_ART, outfitLayers } from '../../chicken/chicken-art';
import { FEATHER_COLORS, describeOutfit } from '../../chicken/chicken-outfit';
import { Box, Facing, Point, shrink, tailPoint, tailToward, tiltToward } from '../../eggs/egg-flight';

/** How long the feather burst plays before the chicken is removed. */
export const POP_DURATION_MS = 450;
const FEATHER_COUNT = 10;
/** The picture has empty corners: an egg must land this far inside the box to count. */
const HIT_MARGIN = 0.18;
/** Head up a little while it flies, in degrees. */
const FLY_TILT = 14;

export type ChickenPose = 'fly' | 'aim' | 'fire';

@Component({
  selector: 'app-chicken',
  standalone: true,
  templateUrl: './chicken.component.html',
  styleUrl: './chicken.component.scss',
})
export class ChickenComponent implements OnInit, OnDestroy {
  chicken = input.required<IChicken>();
  @Output() chickenPopped = new EventEmitter<string>();
  @Output() chickenMissed = new EventEmitter<string>();
  /** The player picked this chicken as a target (click or keyboard). */
  @Output() chickenAimed = new EventEmitter<void>();

  layers = computed(() => outfitLayers(this.chicken().outfit));
  label = computed(() => `Shoot an egg at the ${describeOutfit(this.chicken().outfit)}`);
  popped = signal(false);
  pose = signal<ChickenPose>('fly');
  /** Which way the tail points. The pictures are drawn with the tail on the left. */
  facing = signal<Facing>('left');
  /** How far the tail is tipped down, in degrees. */
  tilt = signal(FLY_TILT);
  readonly tail = SHOOTER_ART.tail;
  feathers: string[] = [];

  private animBuilder = inject(AnimationBuilder);
  private elRef = inject(ElementRef<HTMLElement>);
  private player?: AnimationPlayer;
  private popTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.facing.set(this.chicken().facing);
    this.fly();
  }

  ngOnDestroy(): void {
    clearTimeout(this.popTimer);
    this.player?.destroy();
  }

  aim(event: Event): void {
    // The field behind would treat the same click as a shot at an empty spot.
    event.stopPropagation();
    if (!this.popped()) this.chickenAimed.emit();
  }

  /** Turns its back to the target and points its tail at it. Call again to follow a target that moves. */
  aimAt(target: Point): void {
    const from = this.center();
    if (this.pose() === 'fly') {
      this.pose.set('aim');
      this.facing.set(tailToward(from.x, target.x));
    }
    this.tilt.set(tiltToward(from, target, this.facing(), this.tail));
  }

  /** The kick and the puff as its egg comes out. */
  fire(): void {
    this.pose.set('fire');
  }

  /** Done shooting: fly on. */
  relax(): void {
    this.pose.set('fly');
    this.tilt.set(FLY_TILT);
  }

  /** Hit by an egg: burst into feathers, then report the pop. */
  pop(): void {
    if (this.popped()) return;
    this.popped.set(true);
    this.player?.pause();
    this.feathers = this.makeFeathers();
    this.popTimer = setTimeout(() => this.chickenPopped.emit(this.chicken().id), POP_DURATION_MS);
  }

  /** Where an egg has to land to hit this chicken, in viewport px. */
  hitBox(): Box {
    return shrink(this.box(), HIT_MARGIN);
  }

  center(): Point {
    const box = this.box();
    return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  }

  /** Where this chicken's own eggs come out, in viewport px. */
  tailPoint(): Point {
    return tailPoint(this.box(), this.tail, this.facing(), this.tilt());
  }

  private box(): Box {
    const el = this.elRef.nativeElement.firstElementChild as HTMLElement;
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left, top, right, bottom };
  }

  private fly(): void {
    const el: HTMLElement = this.elRef.nativeElement.firstElementChild;
    const buffer = 20;
    const maxLeft = Math.max(0, window.innerWidth - el.clientWidth - buffer);
    const left = Math.floor(Math.random() * maxLeft);
    this.player = this.animBuilder
      .build([
        style({ translate: `${left}px 0`, position: 'fixed', left: 0, bottom: 0 }),
        animate(`${this.chicken().flightMs}ms ease-in-out`, style({ translate: `${left}px -100vh` })),
      ])
      .create(el);
    this.player.onDone(() => {
      if (!this.popped()) this.chickenMissed.emit(this.chicken().id);
    });
    this.player.play();
  }

  private makeFeathers(): string[] {
    const color = FEATHER_COLORS[this.chicken().outfit.skin];
    return Array.from({ length: FEATHER_COUNT }, (_, i) => {
      const angle = i * (360 / FEATHER_COUNT) + Math.random() * 20 - 10;
      const distance = 40 + Math.random() * 35;
      const spin = Math.random() * 360 - 180;
      return `--angle: ${angle}deg; --dist: ${distance}px; --spin: ${spin}deg; background: ${color}`;
    });
  }
}
