import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { AnimationBuilder } from '@angular/animations';
import { AppComponent, CROUCH_MS, FIRE_MS } from './app.component';
import { FRAME_SCHEDULER } from './game-loop';
import { DEFAULT_GAME_RULES, GAME_RULES, GameRules } from './game-rules';
import { Box, flightDurationMs } from './eggs/egg-flight';

// Every chicken shoots in these tests, so their timing is predictable.
const RULES: GameRules = { ...DEFAULT_GAME_RULES, enemyFireChance: 1 };
const { maxHp: MAX_HP, eggDamage: EGG_DAMAGE, enemyFireDelayMs: ENEMY_FIRE_DELAY_MS, moveSpeed: MOVE_SPEED } = RULES;

const around = (x: number, y: number, r = 30): Box => ({ left: x - r, top: y - r, right: x + r, bottom: y + r });
const nowhere: Box = { left: -9999, top: -9999, right: -9998, bottom: -9998 };

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let app: AppComponent;
  let t: number;

  beforeEach(async () => {
    const flight = { onDone: () => {}, play: () => {}, pause: () => {}, destroy: () => {} };
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        { provide: AnimationBuilder, useValue: { build: () => ({ create: () => flight }) } },
        // The tests move time forward themselves, frame by frame.
        { provide: FRAME_SCHEDULER, useValue: () => () => {} },
        { provide: GAME_RULES, useValue: RULES },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    app = fixture.componentInstance;
    fixture.detectChanges();

    // Put the player's chicken at a known spot and keep every chicken out of the way unless a test moves it.
    spyOn(app.shooter, 'tailPoint').and.returnValue({ x: 400, y: 700 });
    spyOn(app.shooter, 'center').and.returnValue({ x: 420, y: 680 });
    spyOn(app.shooter, 'hitBox').and.returnValue(nowhere);
    app.chickenViews.forEach((view) => spyOn(view, 'hitBox').and.returnValue(nowhere));
    t = performance.now();
    app.tick(t);
  });

  const step = (ms: number) => {
    t += ms;
    app.tick(t);
  };
  const shoot = (x: number, y: number) => {
    app.fireAt({ x, y });
    tick(CROUCH_MS);
  };

  it('shows the name of the game', () => {
    expect(fixture.nativeElement.querySelector('header').textContent).toContain('Rear Eggmiral');
  });

  it('starts with three chickens and full health', () => {
    expect(app.chickens.length).toBe(3);
    expect(app.hp).toBe(MAX_HP);
    expect(fixture.nativeElement.querySelectorAll('app-chicken').length).toBe(3);
    expect(fixture.nativeElement.textContent).toContain(`${MAX_HP} / ${MAX_HP}`);
  });

  describe('shooting', () => {
    it('crouches, fires an egg from the tail at the target, then stands again', fakeAsync(() => {
      app.fireAt({ x: 100, y: 200 });
      expect(app.pose).toBe('crouch');
      expect(app.eggs.length).toBe(0);

      tick(CROUCH_MS);
      expect(app.pose).toBe('fire');
      expect(app.eggs.length).toBe(1);
      expect(app.eggs[0]).toEqual(jasmine.objectContaining({ owner: 'player', from: { x: 400, y: 700 }, to: { x: 100, y: 200 } }));

      tick(FIRE_MS);
      expect(app.pose).toBe('stand');
    }));

    it('points its tail toward the target', fakeAsync(() => {
      app.shooterX = 500;
      shoot(100, 200);
      expect(app.facing).toBe('left');
      tick(FIRE_MS);
      shoot(900, 200);
      expect(app.facing).toBe('right');
      tick(FIRE_MS);
    }));

    it('ignores clicks while an egg is being fired', fakeAsync(() => {
      app.fireAt({ x: 100, y: 200 });
      app.fireAt({ x: 900, y: 200 });
      tick(CROUCH_MS + FIRE_MS);
      expect(app.eggs.length).toBe(1);
    }));

    it('pops a chicken the egg flies into, and scores after the burst', fakeAsync(() => {
      shoot(100, 200);
      const target = app.chickenViews.first;
      (target.hitBox as jasmine.Spy).and.returnValue(around(100, 200));
      step(1000);
      expect(target.popped()).toBeTrue();
      expect(app.eggs.length).toBe(0);
      tick(1000);
      expect(app.score).toBe(1);
      expect(app.splats.length).toBe(0);
    }));

    it('splats where it lands when it misses', fakeAsync(() => {
      shoot(100, 200);
      step(1000);
      expect(app.eggs.length).toBe(0);
      expect(app.splats).toEqual([jasmine.objectContaining({ x: 100, y: 200 })]);
      expect(app.score).toBe(0);
      tick(1000);
      expect(app.splats.length).toBe(0);
    }));

    it('aims at the middle of a chicken that is clicked', fakeAsync(() => {
      const target = app.chickenViews.first;
      spyOn(target, 'center').and.returnValue({ x: 321, y: 123 });
      app.fireAtChicken(target);
      tick(CROUCH_MS);
      expect(app.eggs[0].to).toEqual({ x: 321, y: 123 });
      tick(FIRE_MS);
    }));

    it('follows a clicked chicken as it flies, so the egg still hits it', fakeAsync(() => {
      const target = app.chickenViews.first;
      const center = spyOn(target, 'center').and.returnValue({ x: 300, y: 400 });
      app.fireAtChicken(target);
      tick(CROUCH_MS);
      // The chicken flies up while the egg is in the air.
      center.and.returnValue({ x: 300, y: 250 });
      (target.hitBox as jasmine.Spy).and.returnValue(around(300, 250));
      step(100);
      expect(app.eggs[0].to).toEqual({ x: 300, y: 250 });
      step(1000);
      expect(target.popped()).toBeTrue();
      tick(1000);
    }));

    it('flies straight at a spot that is not a chicken', fakeAsync(() => {
      shoot(100, 200);
      step(100);
      expect(app.eggs[0].to).toEqual({ x: 100, y: 200 });
      tick(FIRE_MS);
    }));
  });

  describe('chickens shooting back', () => {
    beforeEach(() => app.chickenViews.forEach((view) => spyOn(view, 'tailPoint').and.returnValue({ x: 50, y: 50 })));

    it('each chicken fires one egg at you after a short wait', () => {
      step(ENEMY_FIRE_DELAY_MS.min - 100);
      expect(app.eggs.length).toBe(0);
      step(ENEMY_FIRE_DELAY_MS.max);
      expect(app.eggs.length).toBe(3);
      expect(app.eggs.every((egg) => egg.owner === 'enemy' && egg.to.x === 420 && egg.to.y === 680)).toBeTrue();
      step(16);
      expect(app.eggs.filter((egg) => egg.owner === 'enemy').length).toBe(3);
    });

    it('their eggs fly slower than yours, so you can dodge them', () => {
      step(ENEMY_FIRE_DELAY_MS.max + 100);
      const egg = app.eggs[0];
      expect(egg.duration).toBeCloseTo(flightDurationMs(egg.from, egg.to) * RULES.enemyEggSlowdown);
    });

    it('a popped chicken does not fire', () => {
      app.chickenViews.first.pop();
      step(ENEMY_FIRE_DELAY_MS.max + 100);
      expect(app.eggs.length).toBe(2);
    });

    it(`takes ${EGG_DAMAGE} HP per hit, and the game ends at 0`, fakeAsync(() => {
      (app.shooter.hitBox as jasmine.Spy).and.returnValue({ left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 });
      step(ENEMY_FIRE_DELAY_MS.max + 100);
      // Three eggs are in the air; each frame they are inside the (huge) hit box.
      step(16);
      expect(app.hp).toBe(0);
      expect(app.gameOver).toBeTrue();
      expect(app.chickens.length).toBe(0);
      expect(app.eggs.length).toBe(0);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Game over');
      tick(1000);
    }));

    it('loses HP one hit at a time', fakeAsync(() => {
      (app.shooter.hitBox as jasmine.Spy).and.returnValue({ left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 });
      app.chickenViews.toArray().slice(1).forEach((view) => view.pop());
      step(ENEMY_FIRE_DELAY_MS.max + 100);
      step(16);
      expect(app.hp).toBe(MAX_HP - EGG_DAMAGE);
      expect(app.hurt).toBeTrue();
      expect(app.gameOver).toBeFalse();
      tick(1000);
      expect(app.hurt).toBeFalse();
    }));

    it('an egg you dodged splats without hurting you', () => {
      app.chickenViews.toArray().slice(1).forEach((view) => view.pop());
      step(ENEMY_FIRE_DELAY_MS.max + 100);
      step(5000);
      expect(app.hp).toBe(MAX_HP);
      expect(app.splats.length).toBe(1);
    });
  });

  it('play again starts a fresh game', fakeAsync(() => {
    app.score = 7;
    app.missed = 2;
    app.hp = 0;
    app.gameOver = true;
    app.restart();
    expect(app.score).toBe(0);
    expect(app.missed).toBe(0);
    expect(app.hp).toBe(MAX_HP);
    expect(app.gameOver).toBeFalse();
    expect(app.chickens.length).toBe(3);
  }));

  it('does not shoot after the game is over', fakeAsync(() => {
    app.gameOver = true;
    shoot(100, 200);
    expect(app.eggs.length).toBe(0);
  }));

  describe('moving', () => {
    it('walks right while → or D is held, and stops on release', () => {
      app.shooterX = 200;
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      step(250);
      expect(app.shooterX).toBeCloseTo(200 + MOVE_SPEED * 0.25);
      app.onKeyUp(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
      const x = app.shooterX;
      step(250);
      expect(app.shooterX).toBe(x);
    });

    it('walks left with A and stays on screen', () => {
      app.shooterX = 200;
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'a' }));
      step(5000);
      expect(app.shooterX).toBe(80);
      app.onKeyUp(new KeyboardEvent('keyup', { key: 'a' }));
    });
  });

  describe('flying chickens', () => {
    it('scores a pop and sends in a new chicken', () => {
      const [first] = app.chickens;
      app.chickenPopHandler(first.id);
      expect(app.score).toBe(1);
      expect(app.chickens.length).toBe(3);
      expect(app.chickens.map((c) => c.id)).not.toContain(first.id);
    });

    it('counts a chicken that flew away and sends in a new one', () => {
      const [first] = app.chickens;
      app.chickenMissHandler(first.id);
      expect(app.missed).toBe(1);
      expect(app.chickens.length).toBe(3);
    });
  });
});

describe('AppComponent with peaceful chickens', () => {
  it('chickens that are not meant to shoot never do', async () => {
    const flight = { onDone: () => {}, play: () => {}, pause: () => {}, destroy: () => {} };
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        { provide: AnimationBuilder, useValue: { build: () => ({ create: () => flight }) } },
        { provide: FRAME_SCHEDULER, useValue: () => () => {} },
        { provide: GAME_RULES, useValue: { ...DEFAULT_GAME_RULES, enemyFireChance: 0 } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.componentInstance;
    const t = performance.now();
    app.tick(t);
    app.tick(t + DEFAULT_GAME_RULES.enemyFireDelayMs.max + 1000);
    expect(app.eggs.length).toBe(0);
  });
});
