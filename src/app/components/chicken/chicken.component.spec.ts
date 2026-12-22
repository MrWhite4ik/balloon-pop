import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { AnimationBuilder } from '@angular/animations';
import { ChickenComponent, POP_DURATION_MS } from './chicken.component';
import { IChicken } from '../../chicken/chicken';
import { CHICKEN_ART, wingSrc } from '../../chicken/chicken-art';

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
    facing: 'left',
    flightMs: 6000,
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
      wingSrc('golden'),
      CHICKEN_ART.skins.golden.src,
      wingSrc('golden'),
      CHICKEN_ART.eyes.sunglasses.src,
      CHICKEN_ART.hats.crown.src,
      CHICKEN_ART.items.banana.src,
    ]);
  });

  describe('shooting', () => {
    const body = () => fixture.nativeElement.querySelector('.body') as HTMLElement;
    const puff = () => fixture.nativeElement.querySelector('.puff');
    beforeEach(() => spyOn(component, 'center').and.returnValue({ x: 500, y: 100 }));

    it('turns its back to you and tips its tail at you', () => {
      component.aimAt({ x: 900, y: 500 });
      fixture.detectChanges();
      expect(component.facing()).toBe('right');
      expect(component.tilt()).toBeGreaterThan(20);
      expect(body().classList).toContain('aim');
      expect(body().style.getPropertyValue('--turn')).toBe('-1');
      expect(puff()).toBeNull();
    });

    it('does not spin around when you run underneath while it aims', () => {
      component.aimAt({ x: 900, y: 500 });
      component.aimAt({ x: 100, y: 500 });
      expect(component.facing()).toBe('right');
    });

    it('kicks and puffs when the egg leaves, then flies on', () => {
      component.aimAt({ x: 100, y: 500 });
      component.fire();
      fixture.detectChanges();
      expect(body().classList).toContain('fire');
      expect(puff()).not.toBeNull();
      component.relax();
      fixture.detectChanges();
      expect(component.pose()).toBe('fly');
      expect(puff()).toBeNull();
    });
  });

  it('describes the chicken for screen readers', () => {
    expect(button().getAttribute('aria-label')).toBe('Shoot an egg at the golden chicken with a crown, sunglasses, a banana');
  });

  it('asks to be shot at when clicked, without popping', () => {
    let aimed = 0;
    component.chickenAimed.subscribe(() => aimed++);
    const fieldClicks = jasmine.createSpy('field click');
    fixture.nativeElement.addEventListener('click', fieldClicks);
    button().click();
    fixture.detectChanges();
    expect(aimed).toBe(1);
    expect(component.popped()).toBeFalse();
    expect(fieldClicks).not.toHaveBeenCalled();
  });

  it('stops, bursts into feathers when hit, and reports the pop after the burst', fakeAsync(() => {
    component.pop();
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

describe('ChickenComponent hit areas', () => {
  it('finds its middle, its tail and a hit box inside its picture', async () => {
    await TestBed.configureTestingModule({
      imports: [ChickenComponent],
      providers: [{ provide: AnimationBuilder, useValue: { build: () => ({ create: () => new FakeFlight() }) } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(ChickenComponent);
    fixture.componentRef.setInput('chicken', { id: 'c', outfit: { skin: 'brown', hat: 'none', eyes: 'normal', item: 'none' }, facing: 'left', flightMs: 6000 });
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLElement;
    spyOn(button, 'getBoundingClientRect').and.returnValue(new DOMRect(0, 0, 100, 100));
    const chicken = fixture.componentInstance;
    expect(chicken.center()).toEqual({ x: 50, y: 50 });
    chicken.tilt.set(0);
    const tail = chicken.tailPoint();
    expect(tail.x).toBeCloseTo(17.5);
    expect(tail.y).toBeCloseTo(61.3);
    chicken.facing.set('right');
    expect(chicken.tailPoint().x).toBeCloseTo(82.5);
    const box = chicken.hitBox();
    expect([box.left, box.top, box.right, box.bottom].map((n) => Math.round(n))).toEqual([18, 18, 82, 82]);
  });
});
