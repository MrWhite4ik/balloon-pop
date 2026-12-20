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
import { outfitLayers } from '../../chicken/chicken-art';
import { FEATHER_COLORS, describeOutfit } from '../../chicken/chicken-outfit';

/** How long the feather burst plays before the chicken is removed. */
export const POP_DURATION_MS = 450;
const FEATHER_COUNT = 10;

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

  layers = computed(() => outfitLayers(this.chicken().outfit));
  label = computed(() => `Pop the ${describeOutfit(this.chicken().outfit)}`);
  popped = signal(false);
  feathers: string[] = [];

  private animBuilder = inject(AnimationBuilder);
  private elRef = inject(ElementRef<HTMLElement>);
  private player?: AnimationPlayer;
  private popTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.fly();
  }

  ngOnDestroy(): void {
    clearTimeout(this.popTimer);
    this.player?.destroy();
  }

  pop(): void {
    if (this.popped()) return;
    this.popped.set(true);
    this.player?.pause();
    this.feathers = this.makeFeathers();
    this.popTimer = setTimeout(
      () => this.chickenPopped.emit(this.chicken().id),
      POP_DURATION_MS
    );
  }

  private fly(): void {
    const el: HTMLElement = this.elRef.nativeElement.firstElementChild;
    const buffer = 20;
    const maxLeft = Math.max(0, window.innerWidth - el.clientWidth - buffer);
    const left = Math.floor(Math.random() * maxLeft);
    const minSeconds = 5;
    const secondsVariation = 5;
    const seconds = minSeconds + Math.random() * secondsVariation;
    this.player = this.animBuilder
      .build([
        style({ translate: `${left}px 0`, position: 'fixed', left: 0, bottom: 0 }),
        animate(`${seconds}s ease-in-out`, style({ translate: `${left}px -100vh` })),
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
