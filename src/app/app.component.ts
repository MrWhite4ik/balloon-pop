import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ChickenComponent } from './components/chicken/chicken.component';
import { IChicken, createChicken } from './chicken/chicken';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ChickenComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  chickensOnScreen = 3;
  chickens: IChicken[] = Array.from({ length: this.chickensOnScreen }, () => createChicken());
  score = 0;
  missed = 0;

  chickenPopHandler(chickenId: string) {
    this.score++;
    this.replace(chickenId);
  }

  chickenMissHandler(chickenId: string) {
    this.missed++;
    this.replace(chickenId);
  }

  private replace(chickenId: string) {
    this.chickens = this.chickens
      .filter((chicken) => chicken.id !== chickenId)
      .concat(createChicken());
  }
}
