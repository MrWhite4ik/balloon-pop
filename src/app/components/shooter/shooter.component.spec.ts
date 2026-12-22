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

  const shownPose = () => fixture.nativeElement.querySelector('.pose.shown') as HTMLElement;
  const shown = () => (shownPose().querySelector('img') as HTMLImageElement).getAttribute('src');
  const cap = () => shownPose().querySelector('img.cap') as HTMLImageElement;

  it('shows only the current pose', () => {
    expect(shown()).toBe(SHOOTER_ART.stand);
    fixture.componentRef.setInput('pose', 'fire');
    fixture.detectChanges();
    expect(shown()).toBe(SHOOTER_ART.fire);
    expect(fixture.nativeElement.querySelectorAll('.pose.shown').length).toBe(1);
  });

  it('wears the admiral\'s cap, which follows the head from pose to pose', () => {
    expect(cap().getAttribute('src')).toBe(SHOOTER_ART.cap.src);
    expect(parseFloat(cap().style.left)).toBeCloseTo(SHOOTER_ART.cap.left);
    expect(parseFloat(cap().style.top)).toBeCloseTo(SHOOTER_ART.cap.top);
    fixture.componentRef.setInput('pose', 'crouch');
    fixture.detectChanges();
    expect(parseFloat(cap().style.left)).toBeCloseTo(SHOOTER_ART.cap.left + SHOOTER_ART.headMove.crouch.x);
    expect(parseFloat(cap().style.top)).toBeCloseTo(SHOOTER_ART.cap.top + SHOOTER_ART.headMove.crouch.y);
  });

  it('flips the picture when the tail points right', () => {
    fixture.componentRef.setInput('facing', 'right');
    fixture.detectChanges();
    expect(shownPose().classList).toContain('flipped');
  });

  it('opens its wings only in the air, and tells the page how high it is', () => {
    const wings = () => shownPose().querySelectorAll('.wing').length;
    expect(wings()).toBe(0);
    fixture.componentRef.setInput('lift', 80);
    fixture.detectChanges();
    expect(wings()).toBe(2);
    expect((fixture.nativeElement as HTMLElement).style.getPropertyValue('--lift')).toBe('80px');
  });

  it('waddles while it walks', () => {
    expect(shownPose().classList).not.toContain('walking');
    fixture.componentRef.setInput('walking', true);
    fixture.detectChanges();
    expect(shownPose().classList).toContain('walking');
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
