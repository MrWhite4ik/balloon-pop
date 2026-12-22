import { Component, EventEmitter, Output, input } from '@angular/core';
import { BossFight } from '../../boss/boss-fight';
import { BOSS_ART, EGG_ART } from '../../chicken/chicken-art';

const PIECES = 14;

/** Captain Steelbutt: his picture, his health bar and his end. What he does is decided in BossFight. */
@Component({
  selector: 'app-boss',
  standalone: true,
  templateUrl: './boss.component.html',
  styleUrls: ['./boss.component.scss', './boss-status.scss', './boss-end.scss'],
})
export class BossComponent {
  fight = input.required<BossFight>();
  /** The player picked him as a target (click or keyboard). */
  @Output() bossAimed = new EventEmitter<void>();

  readonly art = BOSS_ART;
  readonly egg = EGG_ART.egg;
  readonly feathers = this.scatter();
  readonly bolts = this.scatter();

  get percent(): number {
    const { hp, maxHp } = this.fight();
    return Math.ceil((hp / maxHp) * 100);
  }

  /** From his middle down to the ground, for the golden egg. */
  get fall(): number {
    const { y, ground } = this.fight();
    return Math.max(0, ground - y - 40);
  }

  aim(event: Event): void {
    // The field behind would treat the same click as a shot at an empty spot.
    event.stopPropagation();
    this.bossAimed.emit();
  }

  private scatter(): string[] {
    return Array.from({ length: PIECES }, (_, i) => {
      const angle = (i + Math.random()) * (360 / PIECES);
      return `--angle: ${angle}deg; --dist: ${140 + Math.random() * 220}px; --spin: ${Math.random() * 1440 - 720}deg`;
    });
  }
}
