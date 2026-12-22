import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The harbour farm behind the game. Only decoration: it does not touch the score or the clicks.
 * The still parts are back.svg and front.svg; everything that moves is its own picture, placed on the same stage.
 */
@Component({
  selector: 'app-map',
  standalone: true,
  templateUrl: './map.component.html',
  styleUrl: './map.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class MapComponent {}
