import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { AnimationBuilder } from '@angular/animations';
import { AppComponent, CROUCH_MS, Egg, EggOwner, FIRE_MS, WARNING_MS, WIN_MS } from './app.component';
import { IN_SIGHT } from './chicken/chicken';
import { FRAME_SCHEDULER } from './game-loop';
import { DEFAULT_GAME_RULES, GAME_RULES, GameRules } from './game-rules';
import { Box, Point, flightDurationMs } from './eggs/egg-flight';
import { jumpHeight } from './jump';

// Every chicken shoots in these tests, 3 s after it appears, so their timing is predictable.
const RULES: GameRules = { ...DEFAULT_GAME_RULES, enemyFireChance: 1, enemyFireDelayMs: { min: 3000, max: 3000 } };
const { maxHp: MAX_HP, eggDamage: EGG_DAMAGE, enemyFireDelayMs: ENEMY_FIRE_DELAY_MS, moveSpeed: MOVE_SPEED } = RULES;

const around = (x: number, y: number, r = 30): Box => ({ left: x - r, top: y - r, right: x + r, bottom: y + r });
const nowhere: Box = { left: -9999, top: -9999, right: -9998, bottom: -9998 };
const everywhere: Box = { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 };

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

  it('plays in front of the map', () => {
    expect(fixture.nativeElement.querySelector('.field').firstElementChild.tagName).toBe('APP-MAP');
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

    it('turns its back and aims at you first, so you see it coming, and flies on afterwards', () => {
      const view = app.chickenViews.first;
      step(ENEMY_FIRE_DELAY_MS.min - RULES.enemyAimMs - 200);
      expect(view.pose()).toBe('fly');
      step(RULES.enemyAimMs);
      expect(view.pose()).toBe('aim');
      expect(app.eggs.length).toBe(0);
      step(250);
      expect(view.pose()).toBe('fire');
      expect(app.eggs.length).toBe(3);
      step(FIRE_MS + 50);
      expect(view.pose()).toBe('fly');
      expect(app.eggs.length).toBe(3);
    });

    it('their eggs fly slower than yours, so you can dodge them', () => {
      step(ENEMY_FIRE_DELAY_MS.max + 100);
      const egg = app.eggs[0];
      expect(egg.duration).toBeCloseTo(flightDurationMs(egg.from, egg.to) * RULES.enemyEggSlowdown);
    });

    it('their eggs fly straight out of the tail that points at you', () => {
      step(ENEMY_FIRE_DELAY_MS.max + 100);
      const egg = app.eggs[0];
      step(egg.duration / 2);
      expect(egg.x).toBeCloseTo((50 + 420) / 2, 0);
      expect(egg.y).toBeCloseTo((50 + 680) / 2, 0);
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

  describe('the boss', () => {
    const { boss: BOSS } = RULES;
    const text = () => {
      fixture.detectChanges();
      return fixture.nativeElement.textContent as string;
    };
    const press = (label: string) => {
      const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
      (buttons.find((button) => button.textContent?.includes(label)) as HTMLButtonElement).click();
    };
    const popLast = () => {
      app.score = BOSS.atScore - 1;
      app.chickenPopHandler(app.chickens[0].id);
    };
    const bossArrives = () => {
      popLast();
      tick(WARNING_MS);
    };
    /** Plays until an egg of his has hit you (every egg does, in this test). */
    const getHit = () => {
      (app.shooter.hitBox as jasmine.Spy).and.returnValue(everywhere);
      const { hp } = app;
      for (let i = 0; i < 1000 && app.hp === hp; i++) step(16);
    };

    /** An egg that is at this spot right now. */
    const eggAt = (owner: EggOwner, at: Point): Egg => ({ id: Math.random(), owner, from: at, to: at, start: t, duration: 5000, facing: 'left', ...at, spin: 0 });

    it('comes after enough hits, after a warning; the others leave and your health is full again', fakeAsync(() => {
      app.hp = 30;
      popLast();
      expect(app.hp).toBe(MAX_HP);
      expect(text()).toContain('Captain Steelbutt is coming');
      expect(app.boss).toBeUndefined();
      // Nobody new comes, and a chicken that leaves now does not count as missed.
      expect(app.chickens.length).toBe(2);
      app.chickenMissHandler(app.chickens[0].id);
      expect(app.chickens.length).toBe(1);
      expect(app.missed).toBe(0);
      tick(WARNING_MS);
      expect(text()).not.toContain('is coming');
      expect(app.boss?.hp).toBe(BOSS.maxHp);
      expect(fixture.nativeElement.querySelector('app-boss')).not.toBeNull();
    }));

    it('chickens that were about to shoot leave you alone when he comes', fakeAsync(() => {
      step(ENEMY_FIRE_DELAY_MS.min - 200);
      const view = app.chickenViews.last;
      expect(view.pose()).toBe('aim');
      popLast();
      expect(view.pose()).toBe('fly');
      step(1500);
      expect(app.eggs.length).toBe(0);
      tick(WARNING_MS);
    }));

    it('eggs that were already in the air do not hurt you once he is announced', fakeAsync(() => {
      popLast();
      (app.shooter.hitBox as jasmine.Spy).and.returnValue(everywhere);
      app.eggs = [eggAt('enemy', { x: 300, y: 300 })];
      step(16);
      expect(app.hp).toBe(MAX_HP);
      expect(app.eggs.length).toBe(0);
      tick(WARNING_MS);
    }));

    it('his eggs cannot hurt you any more from the moment he is beaten', fakeAsync(() => {
      bossArrives();
      while (app.boss!.hp > 1) app.boss!.hit();
      app.hp = BOSS.eggDamage;
      (app.shooter.hitBox as jasmine.Spy).and.returnValue(everywhere);
      // In the same frame your egg beats him and one of his reaches you.
      app.eggs = [eggAt('player', app.boss!.center()), eggAt('boss', { x: 300, y: 300 })];
      step(16);
      expect(app.boss!.action).toBe('beaten');
      expect(app.gameOver).toBeFalse();
      expect(app.eggs.length).toBe(0);
      tick(WIN_MS);
      expect(app.won).toBeTrue();
    }));

    it('stays inside the window when you change its size', fakeAsync(() => {
      bossArrives();
      const fit = spyOn(app.boss!, 'fit');
      window.dispatchEvent(new Event('resize'));
      expect(fit).toHaveBeenCalledOnceWith({ left: 0, top: 64, right: window.innerWidth, bottom: window.innerHeight });
    }));

    it('your egg follows him when you click him, and hurts him', fakeAsync(() => {
      bossArrives();
      app.fireAtBoss();
      tick(CROUCH_MS);
      step(16);
      step(100);
      expect(app.eggs[0].to).toEqual(app.boss!.center());
      step(900);
      expect(app.boss!.hp).toBe(BOSS.maxHp - 1);
      expect(app.eggs.length).toBe(0);
      tick(FIRE_MS);
    }));

    it('his eggs take less than a chicken\'s, and right after a hit you are safe for a moment', fakeAsync(() => {
      bossArrives();
      getHit();
      expect(app.hp).toBe(MAX_HP - BOSS.eggDamage);
      for (let i = 0; i < 15; i++) step(16);
      expect(app.hp).toBe(MAX_HP - BOSS.eggDamage);
      tick(1000);
      getHit();
      expect(app.hp).toBe(MAX_HP - 2 * BOSS.eggDamage);
      tick(1000);
    }));

    it('blows up when you beat him, and then you have won', fakeAsync(() => {
      bossArrives();
      getHit();
      tick(1000);
      while (app.boss!.hp > 1) app.boss!.hit();
      app.fireAtBoss();
      tick(CROUCH_MS);
      for (let i = 0; i < 60; i++) step(16);
      expect(app.boss!.action).toBe('beaten');
      expect(app.eggs.length).toBe(0);
      expect(app.won).toBeFalse();
      tick(WIN_MS);
      expect(app.won).toBeTrue();
      expect(text()).toContain('You beat Captain Steelbutt');
      press('Play again');
      expect(app.boss).toBeUndefined();
      expect(app.won).toBeFalse();
      expect(app.score).toBe(0);
      expect(app.chickens.length).toBe(3);
    }));

    it('when he beats you, you can fight him again and keep your score', fakeAsync(() => {
      bossArrives();
      app.hp = BOSS.eggDamage;
      getHit();
      expect(app.gameOver).toBeTrue();
      expect(text()).toContain('Captain Steelbutt beat you');
      press('Fight him again');
      expect(app.gameOver).toBeFalse();
      expect(app.hp).toBe(MAX_HP);
      expect(app.score).toBe(BOSS.atScore);
      tick(WARNING_MS);
      expect(app.boss?.hp).toBe(BOSS.maxHp);
    }));

    it('or start over from the beginning', fakeAsync(() => {
      bossArrives();
      app.hp = BOSS.eggDamage;
      getHit();
      text();
      press('Start over');
      expect(app.score).toBe(0);
      expect(app.boss).toBeUndefined();
      expect(app.chickens.length).toBe(3);
      tick(1000);
    }));

    it('loses a quarter of his health with the other test button, until he is beaten', fakeAsync(() => {
      bossArrives();
      text();
      for (const left of [0.75, 0.5, 0.25]) {
        press('Test: boss −25%');
        expect(app.boss!.hp).toBeLessThanOrEqual(BOSS.maxHp * left);
        expect(app.boss!.hp).toBeGreaterThan(BOSS.maxHp * left - 2);
      }
      press('Test: boss −25%');
      expect(app.boss!.action).toBe('beaten');
      tick(WIN_MS);
      expect(app.won).toBeTrue();
    }));

    it('comes at once with the test button', fakeAsync(() => {
      press('Test: boss');
      tick(WARNING_MS);
      expect(app.boss).toBeDefined();
    }));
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

    it('turns to look where it walks, and waddles only while it walks', () => {
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      step(16);
      // The head leads, so the tail points the other way.
      expect(app.facing).toBe('left');
      expect(app.walking).toBeTrue();
      app.onKeyUp(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      step(16);
      expect(app.facing).toBe('right');
      app.onKeyUp(new KeyboardEvent('keyup', { key: 'ArrowLeft' }));
      step(16);
      expect(app.facing).toBe('right');
      expect(app.walking).toBeFalse();
    });

    it('keeps its tail on the target while it shoots, then looks ahead again', fakeAsync(() => {
      app.shooterX = 300;
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      step(16);
      app.fireAt({ x: 900, y: 200 });
      step(16);
      expect(app.facing).toBe('right');
      tick(CROUCH_MS + FIRE_MS);
      step(16);
      expect(app.facing).toBe('left');
      app.onKeyUp(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
    }));

    for (const key of ['w', 'W', 'ArrowUp']) {
      it(`jumps with ${key} and lands again`, () => {
        app.onKeyDown(new KeyboardEvent('keydown', { key }));
        step(16);
        app.onKeyUp(new KeyboardEvent('keyup', { key }));
        step(200);
        expect(app.lift).toBeCloseTo(jumpHeight(0.2, RULES.jumpSpeed, RULES.gravity));
        expect(app.lift).toBeGreaterThan(80);
        step(2000);
        expect(app.lift).toBe(0);
        step(200);
        expect(app.lift).toBe(0);
      });
    }

    it('a quick tap between two frames still jumps', () => {
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'w' }));
      app.onKeyUp(new KeyboardEvent('keyup', { key: 'w' }));
      step(16);
      step(200);
      expect(app.lift).toBeGreaterThan(80);
    });

    it('lands when the game ends in the middle of a jump, and does not jump again', () => {
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'w' }));
      step(16);
      step(200);
      app.gameOver = true;
      step(2000);
      step(200);
      expect(app.lift).toBe(0);
    });

    it('leaves browser shortcuts like Ctrl+D alone', () => {
      const event = new KeyboardEvent('keydown', { key: 'd', code: 'KeyD', ctrlKey: true, cancelable: true });
      app.onKeyDown(event);
      expect(event.defaultPrevented).toBeFalse();
      const x = app.shooterX;
      step(200);
      expect(app.shooterX).toBe(x);
    });

    it('jumps again and again while the key is held', () => {
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'w' }));
      step(16);
      step(2000);
      expect(app.lift).toBe(0);
      step(16);
      step(200);
      expect(app.lift).toBeGreaterThan(80);
      app.onKeyUp(new KeyboardEvent('keyup', { key: 'w' }));
    });

    it('moves with W, A and D on any keyboard layout', () => {
      app.shooterX = 200;
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'в', code: 'KeyD' }));
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'ц', code: 'KeyW' }));
      step(16);
      step(200);
      expect(app.shooterX).toBeGreaterThan(200);
      expect(app.lift).toBeGreaterThan(0);
    });

    it('stops when the window loses focus, because the key release never arrives', () => {
      app.onKeyDown(new KeyboardEvent('keydown', { key: 'd' }));
      app.onBlur();
      const x = app.shooterX;
      step(200);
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

describe('AppComponent with chickens that like to wait', () => {
  it('they still shoot while you can see them, never from above the screen', async () => {
    const flight = { onDone: () => {}, play: () => {}, pause: () => {}, destroy: () => {} };
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        { provide: AnimationBuilder, useValue: { build: () => ({ create: () => flight }) } },
        { provide: FRAME_SCHEDULER, useValue: () => () => {} },
        { provide: GAME_RULES, useValue: { ...DEFAULT_GAME_RULES, enemyFireChance: 1, enemyFireDelayMs: { min: 2500, max: 600000 } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.componentInstance;
    const longest = Math.max(...app.chickens.map((chicken) => chicken.flightMs));
    const t = performance.now();
    app.tick(t);
    app.tick(t + longest * IN_SIGHT);
    expect(app.eggs.length).toBe(3);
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
