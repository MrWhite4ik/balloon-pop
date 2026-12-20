import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { AnimationBuilder } from '@angular/animations';
import { ChickenComponent, POP_DURATION_MS } from './chicken.component';
import { IChicken } from '../../chicken/chicken';
import { CHICKEN_ART } from '../../chicken/chicken-art';

/** Stands in for the flight animation, so a test decides when the chicken reaches the top. */
class FakeFlight {
  playing = false;
  paused = false;
  destroyed = false;
  private done?: () => void;
  onDone(callback: () => void) {
    this.done = callback;
  }
  play() {
    this.playing = true;
  }
  pause() {
    this.paused = true;
  }
  destroy() {
    this.destroyed = true;
  }
  reachTop() {
    this.done?.();
  }
}

describe('ChickenComponent', () => {
  let fixture: ComponentFixture<ChickenComponent>;
  let component: ChickenComponent;
  let flight: FakeFlight;
  let popped: string[];
  let missed: string[];
  const chicken: IChicken = {
    id: 'chicken-test',
    outfit: { skin: 'golden', hat: 'crown', eyes: 'sunglasses', item: 'banana' },
  };

  const button = () => fixture.nativeElement.querySelector('button') as HTMLButtonElement;

  beforeEach(async () => {
    flight = new FakeFlight();
    await TestBed.configureTestingModule({
      imports: [ChickenComponent],
      providers: [{ provide: AnimationBuilder, useValue: { build: () => ({ create: () => flight }) } }],
    }).compileComponents();
    fixture = TestBed.createComponent(ChickenComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('chicken', chicken);
    popped = [];
    missed = [];
    component.chickenPopped.subscribe((id) => popped.push(id));
    component.chickenMissed.subscribe((id) => missed.push(id));
    fixture.detectChanges();
  });

  it('starts flying straight away', () => {
    expect(flight.playing).toBeTrue();
  });

  it('draws one picture per layer of the outfit', () => {
    const images = Array.from(fixture.nativeElement.querySelectorAll('img')) as HTMLImageElement[];
    expect(images.map((img) => img.getAttribute('src'))).toEqual([
      CHICKEN_ART.skins.golden.src,
      CHICKEN_ART.eyes.sunglasses.src,
      CHICKEN_ART.hats.crown.src,
      CHICKEN_ART.items.banana.src,
    ]);
  });

  it('describes the chicken for screen readers', () => {
    expect(button().getAttribute('aria-label')).toBe('Pop the golden chicken with a crown, sunglasses, a banana');
  });

  it('stops, bursts into feathers when clicked, and reports the pop after the burst', fakeAsync(() => {
    button().click();
    fixture.detectChanges();
    expect(flight.paused).toBeTrue();
    expect(fixture.nativeElement.querySelectorAll('img').length).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('.feather').length).toBe(10);
    expect(popped).toEqual([]);

    tick(POP_DURATION_MS);
    expect(popped).toEqual(['chicken-test']);
  }));

  it('counts a second click on the same chicken only once', fakeAsync(() => {
    component.pop();
    component.pop();
    tick(POP_DURATION_MS);
    expect(popped).toEqual(['chicken-test']);
  }));

  it('reports a miss when it flies away unpopped', () => {
    flight.reachTop();
    expect(missed).toEqual(['chicken-test']);
  });

  it('does not report a miss for a chicken that was popped', fakeAsync(() => {
    component.pop();
    flight.reachTop();
    tick(POP_DURATION_MS);
    expect(missed).toEqual([]);
    expect(popped).toEqual(['chicken-test']);
  }));

  it('cleans up its flight when removed', () => {
    fixture.destroy();
    expect(flight.destroyed).toBeTrue();
  });
});
