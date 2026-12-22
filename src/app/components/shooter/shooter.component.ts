import { Component, ElementRef, inject, input } from '@angular/core';
import { SHOOTER_ART } from '../../chicken/chicken-art';
import { Box, Facing, Point, shrink } from '../../eggs/egg-flight';

export type ShooterPose = 'stand' | 'crouch' | 'fire';

/** The player's chicken at the bottom of the screen. Its tail points where it shoots. */
@Component({
  selector: 'app-shooter',
  standalone: true,
  templateUrl: './shooter.component.html',
  styleUrl: './shooter.component.scss',
})
export class ShooterComponent {
  pose = input<ShooterPose>('stand');
  /** Which way the tail points. The picture is drawn with the tail on the left. */
  facing = input<Facing>('left');

  readonly cap = SHOOTER_ART.cap;
  readonly poses = (['stand', 'crouch', 'fire'] as const).map((name) => ({
    name,
    src: SHOOTER_ART[name],
    capLeft: SHOOTER_ART.cap.left + SHOOTER_ART.headMove[name].x,
    capTop: SHOOTER_ART.cap.top + SHOOTER_ART.headMove[name].y,
  }));

  private elRef = inject(ElementRef<HTMLElement>);

  /** Where an egg leaves the chicken when its tail points this way, in viewport px. */
  tailPoint(facing: Facing = this.facing()): Point {
    const box = this.box();
    const fromLeft = SHOOTER_ART.tail.x / 100;
    const x = facing === 'left' ? fromLeft : 1 - fromLeft;
    return { x: box.left + (box.right - box.left) * x, y: box.top + ((box.bottom - box.top) * SHOOTER_ART.tail.y) / 100 };
  }

  /** The middle of the chicken, in viewport px: where the flying chickens aim. */
  center(): Point {
    const box = this.box();
    return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  }

  /** Where an egg has to land to hit you: the picture has empty corners. */
  hitBox(): Box {
    return shrink(this.box(), 0.25);
  }

  private box(): Box {
    const { left, top, right, bottom } = (this.elRef.nativeElement as HTMLElement).getBoundingClientRect();
    return { left, top, right, bottom };
  }
}
