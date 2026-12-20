import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AnimationBuilder } from '@angular/animations';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let app: AppComponent;

  beforeEach(async () => {
    const flight = { onDone: () => {}, play: () => {}, pause: () => {}, destroy: () => {} };
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [{ provide: AnimationBuilder, useValue: { build: () => ({ create: () => flight }) } }],
    }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    app = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('starts with three chickens on screen', () => {
    expect(app.chickens.length).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('app-chicken').length).toBe(3);
  });

  it('scores a pop and sends in a new chicken', () => {
    const [first] = app.chickens;
    app.chickenPopHandler(first.id);
    expect(app.score).toBe(1);
    expect(app.missed).toBe(0);
    expect(app.chickens.length).toBe(3);
    expect(app.chickens.map((c) => c.id)).not.toContain(first.id);
  });

  it('counts a miss and sends in a new chicken', () => {
    const [first] = app.chickens;
    app.chickenMissHandler(first.id);
    expect(app.missed).toBe(1);
    expect(app.score).toBe(0);
    expect(app.chickens.length).toBe(3);
    expect(app.chickens.map((c) => c.id)).not.toContain(first.id);
  });

  it('shows the score and, after a miss, the missed count', () => {
    app.chickenPopHandler(app.chickens[0].id);
    app.chickenMissHandler(app.chickens[0].id);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Score: 1');
    expect(text).toContain('Missed: 1');
  });
});
