import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShooterComponent } from './shooter.component';
import { SHOOTER_ART } from '../../chicken/chicken-art';

describe('ShooterComponent', () => {
  let fixture: ComponentFixture<ShooterComponent>;
  let shooter: ShooterComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ShooterComponent] }).compileComponents();
    fixture = TestBed.createComponent(ShooterComponent);
    shooter = fixture.componentInstance;
    fixture.detectChanges();
    // Pretend the chicken is a 200 px box at (100, 300).
    spyOn(fixture.nativeElement as HTMLElement, 'getBoundingClientRect').and.returnValue(new DOMRect(100, 300, 200, 200));
  });

  const shown = () => (fixture.nativeElement.querySelector('img.shown') as HTMLImageElement).getAttribute('src');

  it('shows only the current pose', () => {
    expect(shown()).toBe(SHOOTER_ART.stand);
    fixture.componentRef.setInput('pose', 'fire');
    fixture.detectChanges();
    expect(shown()).toBe(SHOOTER_ART.fire);
    expect(fixture.nativeElement.querySelectorAll('img.shown').length).toBe(1);
  });

  it('flips the picture when the tail points right', () => {
    fixture.componentRef.setInput('facing', 'right');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img.shown').classList).toContain('flipped');
  });

  it('fires from the tail, on whichever side it points', () => {
    const left = shooter.tailPoint('left');
    const right = shooter.tailPoint('right');
    expect(left.x).toBeCloseTo(100 + 200 * (SHOOTER_ART.tail.x / 100));
    expect(right.x).toBeCloseTo(300 - 200 * (SHOOTER_ART.tail.x / 100));
    expect(left.y).toBeCloseTo(300 + 200 * (SHOOTER_ART.tail.y / 100));
  });

  it('can only be hit near its middle', () => {
    expect(shooter.center()).toEqual({ x: 200, y: 400 });
    expect(shooter.hitBox()).toEqual({ left: 150, top: 350, right: 250, bottom: 450 });
  });
});
