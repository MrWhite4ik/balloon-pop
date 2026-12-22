import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MapComponent } from './map.component';

describe('MapComponent', () => {
  let fixture: ComponentFixture<MapComponent>;
  let map: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MapComponent] }).compileComponents();
    fixture = TestBed.createComponent(MapComponent);
    fixture.detectChanges();
    map = fixture.nativeElement;
  });

  const pictures = () => Array.from(map.querySelectorAll('img')).map((img) => img.getAttribute('src') as string);

  it('has the sky at the back and the farm in front of the ship and the clouds', () => {
    const order = pictures().map((src) => src.split('/').pop());
    expect(order[0]).toBe('back.svg');
    expect(order.indexOf('ship.svg')).toBeLessThan(order.indexOf('front.svg'));
    expect(order.indexOf('cloud-hen.svg')).toBeLessThan(order.indexOf('front.svg'));
    expect(order.indexOf('fox.svg')).toBeLessThan(order.indexOf('bush.svg'));
  });

  it('has a file for every picture', async () => {
    for (const src of pictures()) {
      const response = await fetch(`/${src}`);
      expect(response.ok).withContext(src).toBeTrue();
    }
  });

  it('is only decoration: screen readers skip it and clicks go through it', () => {
    expect(map.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(map).pointerEvents).toBe('none');
  });
});
