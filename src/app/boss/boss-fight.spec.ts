import { Box, Point } from '../eggs/egg-flight';
import { DEFAULT_GAME_RULES } from '../game-rules';
import { BossAction, BossFight, BossShot } from './boss-fight';

const RULES = DEFAULT_GAME_RULES.boss;
const FIELD: Box = { left: 0, top: 64, right: 1280, bottom: 800 };
/** The middle of your chicken when it stands on the ground. */
const STANDING = 716;

/** Lets the fight run frame by frame and writes down every egg. */
class Ring {
  now = 1000;
  target: Point = { x: 640, y: STANDING };
  shots: (BossShot & { at: number })[] = [];
  boss = new BossFight(RULES, FIELD);

  run(ms: number, stop: () => boolean = () => false): void {
    for (const end = this.now + ms; this.now < end; ) {
      this.now += 16;
      this.shots.push(...this.boss.step(this.now, this.target).map((shot) => ({ ...shot, at: this.now })));
      if (stop()) return;
    }
  }

  runTo(action: BossAction): void {
    this.run(60000, () => this.boss.action === action);
    expect(this.boss.action).toBe(action);
  }

  /** Hits him until this part of his health is left. */
  hurtTo(part: number): void {
    while (this.boss.hp > RULES.maxHp * part) this.boss.hit();
  }
}

/** How high the path of an egg is when it comes past x. */
const heightAt = (shot: BossShot, x: number) => shot.from.y + ((shot.to.y - shot.from.y) * (x - shot.from.x)) / (shot.to.x - shot.from.x);

describe('BossFight', () => {
  let ring: Ring;
  beforeEach(() => (ring = new Ring()));

  it('comes down from above the field and then stays inside it', () => {
    ring.run(16);
    expect(ring.boss.box().bottom).toBeLessThan(FIELD.top + 20);
    ring.runTo('aim');
    ring.hurtTo(0.5);
    ring.run(40000, () => {
      const { left, top, right, bottom } = ring.boss.box();
      return left < FIELD.left - 1 || top < FIELD.top - 1 || right > FIELD.right + 1 || bottom > FIELD.bottom + 1;
    });
    expect(ring.now).toBeGreaterThan(40000);
  });

  it('flies below his health bar, so it does not cover his face', () => {
    ring.runTo('aim');
    expect(ring.boss.box().top).toBeGreaterThanOrEqual(FIELD.top + 60);
  });

  it('gives you the same time to get out of the way on every screen', () => {
    for (const [right, bottom] of [[1280, 800], [1920, 950], [1366, 650]]) {
      const fight = new BossFight(RULES, { left: 0, top: 64, right, bottom });
      const you = { x: right / 2, y: bottom - 84 };
      let shots: BossShot[] = [];
      for (let now = 0; !shots.length; now += 16) shots = fight.step(now, { x: fight.x, y: you.y });
      const [{ from, to, duration }] = shots;
      const untilYou = duration * ((you.y - from.y) / (to.y - from.y));
      expect(untilYou).withContext(`${right} x ${bottom}`).toBeGreaterThan(RULES.phases[0].eggMs * 0.95);
      expect(untilYou).withContext(`${right} x ${bottom}`).toBeLessThan(RULES.phases[0].eggMs * 1.15);
    }
  });

  it('fits into the window again when its size changes', () => {
    const small: Box = { left: 0, top: 64, right: 900, bottom: 600 };
    const isIn = ({ left, top, right, bottom }: Box) => left >= small.left && top >= small.top && right <= small.right && bottom <= small.bottom;
    ring.target = { x: 100, y: STANDING };
    ring.runTo('aim');
    ring.hurtTo(0.5);
    ring.runTo('overheat');
    // In the air, on his way down on the far side, and on his feet.
    for (const action of ['aim', 'land', 'spray'] as BossAction[]) {
      ring.boss.fit(FIELD);
      ring.runTo(action);
      ring.boss.fit(small);
      ring.shots = [];
      ring.runTo(action === 'aim' ? 'burst' : 'spray');
      expect(isIn(ring.boss.box())).withContext(action).toBeTrue();
      if (action !== 'aim') expect(ring.boss.box().bottom).withContext(action).toBeCloseTo(small.bottom);
    }
    ring.target = { x: 100, y: small.bottom - 84 };
    ring.runTo('overheat');
    expect(Math.max(...ring.shots.map((shot) => shot.to.y))).toBeLessThan(small.bottom);
  });

  it('does not freeze his eggs on a very low screen, like a phone on its side', () => {
    ring.boss = new BossFight(RULES, { left: 0, top: 64, right: 800, bottom: 320 });
    ring.target = { x: 700, y: 236 };
    ring.runTo('overheat');
    expect(ring.shots.length).toBeGreaterThan(0);
    ring.shots.forEach(({ duration }) => {
      expect(duration).toBeGreaterThan(0);
      expect(duration).toBeLessThan(2500);
    });
  });

  it('is smaller on a small screen', () => {
    const phone = new BossFight(RULES, { left: 0, top: 64, right: 390, bottom: 844 });
    expect(phone.size).toBeLessThan(ring.boss.size);
    expect(phone.size).toBeLessThan(390 * 0.7);
  });

  it('turns his back to you and points his cannon at you before he shoots', () => {
    for (const x of [100, 1180]) {
      ring = new Ring();
      ring.target = { x, y: STANDING };
      ring.runTo('burst');
      expect(ring.boss.facing).toBe(x < ring.boss.x ? 'left' : 'right');
      expect(ring.shots.length).toBe(0);
      const middle = ring.boss.center();
      const muzzle = ring.boss.muzzle();
      const pointsAt = Math.atan2(muzzle.y - middle.y, muzzle.x - middle.x);
      const youAreAt = Math.atan2(STANDING - middle.y, x - middle.x);
      expect(pointsAt).toBeCloseTo(youAreAt, 1);
    }
  });

  it('shoots a really fast burst, every egg at where you are at that moment', () => {
    ring.target = { x: 200, y: STANDING };
    ring.runTo('burst');
    const first = ring.now;
    ring.run(1000, () => {
      ring.target = { x: 200 + (ring.now - first) / 2, y: STANDING };
      return ring.boss.action !== 'burst';
    });
    const { eggs, gapMs } = RULES.phases[0];
    expect(ring.shots.length).toBe(eggs);
    ring.shots.slice(1).forEach((shot, i) => expect(shot.at - ring.shots[i].at).toBeLessThanOrEqual(gapMs + 16));
    // You ran to the right, so every egg goes further right than the one before, down to the ground.
    ring.shots.slice(1).forEach((shot, i) => expect(shot.to.x).toBeGreaterThan(ring.shots[i].to.x));
    ring.shots.forEach((shot) => expect(shot.to.y).toBeGreaterThan(STANDING));
  });

  it('gets too hot after shooting: then he does not shoot, and your eggs hurt him twice as much', () => {
    ring.runTo('aim');
    ring.boss.hit();
    expect(ring.boss.hp).toBe(RULES.maxHp - 1);
    ring.runTo('overheat');
    const { length } = ring.shots;
    ring.boss.hit();
    expect(ring.boss.hp).toBe(RULES.maxHp - 3);
    ring.run(RULES.phases[0].heatMs - 50);
    expect(ring.boss.action).toBe('overheat');
    expect(ring.shots.length).toBe(length);
    ring.run(100);
    expect(ring.boss.action).toBe('aim');
  });

  it('lands at half health and shoots along the ground, so you have to jump', () => {
    ring.target = { x: 300, y: STANDING };
    ring.runTo('aim');
    ring.hurtTo(0.5);
    ring.runTo('spray');
    expect(ring.boss.box().bottom).toBeGreaterThan(FIELD.bottom - 20);
    // He lands on the other side, so you have room.
    expect(ring.boss.x).toBeGreaterThan(900);
    ring.shots = [];
    ring.runTo('overheat');
    const volleys = new Set(ring.shots.map((shot) => shot.at));
    expect(volleys.size).toBe(3);
    volleys.forEach((at) => {
      const heights = ring.shots.filter((shot) => shot.at === at).map((shot) => heightAt(shot, 300)).sort((a, b) => b - a);
      // The lowest egg hits you where you stand; at the top of a jump you are 180 px higher and between the others.
      expect(heights[0]).toBeCloseTo(STANDING, -1);
      heights.slice(1).forEach((y) => expect(y).toBeLessThan(STANDING - 260));
    });
  });

  it('goes back up after the ground attack', () => {
    ring.runTo('aim');
    ring.hurtTo(0.5);
    ring.runTo('spray');
    const low = ring.boss.y;
    ring.runTo('rise');
    ring.runTo('aim');
    expect(ring.boss.y).toBeLessThan(low - 200);
  });

  it('is furious near the end and almost never stops shooting', () => {
    const eggsIn = (part: number) => {
      ring = new Ring();
      ring.runTo('aim');
      ring.hurtTo(part);
      // His new manners start with the next round.
      ring.runTo('overheat');
      ring.shots = [];
      ring.run(15000);
      expect(ring.boss.furious).toBe(part <= 0.25);
      return ring.shots.length;
    };
    expect(eggsIn(0.25)).toBeGreaterThan(eggsIn(1) * 2.5);
  });

  it('stops when he is beaten', () => {
    ring.runTo('burst');
    ring.hurtTo(0);
    ring.boss.hit();
    expect(ring.boss.hp).toBe(0);
    expect(ring.boss.action).toBe('beaten');
    ring.shots = [];
    ring.run(10000);
    expect(ring.shots.length).toBe(0);
    expect(ring.boss.action).toBe('beaten');
  });
});
