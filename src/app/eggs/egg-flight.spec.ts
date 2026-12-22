import {
  MAX_FLIGHT_MS,
  MAX_TILT,
  MIN_FLIGHT_MS,
  MIN_TILT,
  arcHeight,
  eggPosition,
  eggSpin,
  flightDurationMs,
  flyOut,
  isInside,
  shrink,
  tailPoint,
  tailToward,
  tiltToward,
} from './egg-flight';

describe('egg flight', () => {
  const from = { x: 100, y: 500 };
  const to = { x: 500, y: 200 };

  it('starts at the tail and ends on the target', () => {
    expect(eggPosition(from, to, 0)).toEqual(from);
    expect(eggPosition(from, to, 1)).toEqual(to);
  });

  it('rises in an arc above the straight line, highest halfway', () => {
    const middle = eggPosition(from, to, 0.5);
    expect(middle.x).toBe(300);
    expect(middle.y).toBeCloseTo(350 - arcHeight(from, to));
    expect(eggPosition(from, to, 0.25).y).toBeGreaterThan(middle.y);
  });

  it('flies straight without a lob', () => {
    const middle = eggPosition(from, to, 0.5, 0);
    expect(middle.x).toBeCloseTo(300);
    expect(middle.y).toBeCloseTo(350);
  });

  it('stays at the ends for progress outside 0..1', () => {
    expect(eggPosition(from, to, -1)).toEqual(from);
    expect(eggPosition(from, to, 2)).toEqual(to);
  });

  it('takes longer for longer shots, within limits', () => {
    expect(flightDurationMs(from, from)).toBe(MIN_FLIGHT_MS);
    expect(flightDurationMs(from, to)).toBeGreaterThan(MIN_FLIGHT_MS);
    expect(flightDurationMs(from, { x: 5000, y: 5000 })).toBe(MAX_FLIGHT_MS);
  });

  it('spins the way it flies', () => {
    expect(eggSpin(0, 'right')).toBe(0);
    expect(eggSpin(400, 'right')).toBeGreaterThan(0);
    expect(eggSpin(400, 'left')).toBeLessThan(0);
  });

  it('points the tail at the target', () => {
    expect(tailToward(500, 100)).toBe('left');
    expect(tailToward(500, 900)).toBe('right');
  });

  it('finds the tail on the side it points to, also when the chicken tips', () => {
    const box = { left: 100, top: 100, right: 200, bottom: 200 };
    const at = (facing: 'left' | 'right', tilt?: number) => {
      const p = tailPoint(box, { x: 10, y: 50 }, facing, tilt);
      return [Math.round(p.x), Math.round(p.y)];
    };
    expect(at('left')).toEqual([110, 150]);
    expect(at('right')).toEqual([190, 150]);
    // Tipped all the way, the tail hangs straight down.
    expect(at('left', 90)).toEqual([150, 190]);
    expect(at('right', 90)).toEqual([150, 190]);
  });

  it('tips the tail down until it points at the target, but never too far', () => {
    const tail = { x: 10, y: 50 };
    const me = { x: 500, y: 100 };
    expect(tiltToward(me, { x: 300, y: 300 }, 'left', tail)).toBeCloseTo(45);
    expect(tiltToward(me, { x: 700, y: 300 }, 'right', tail)).toBeCloseTo(45);
    expect(tiltToward(me, { x: 500, y: 900 }, 'left', tail)).toBe(MAX_TILT);
    expect(tiltToward(me, { x: 600, y: 900 }, 'left', tail)).toBe(MAX_TILT);
    expect(tiltToward(me, { x: 300, y: -900 }, 'left', tail)).toBe(MIN_TILT);
  });

  it('finds where an egg leaves the field when nothing stops it', () => {
    const field = { left: 0, top: 0, right: 1000, bottom: 500 };
    const start = { x: 500, y: 100 };
    expect(flyOut(start, { x: 600, y: 300 }, field)).toEqual({ x: 700, y: 500 });
    expect(flyOut(start, { x: 300, y: 100 }, field)).toEqual({ x: 0, y: 100 });
    expect(flyOut(start, { x: 550, y: 50 }, field)).toEqual({ x: 600, y: 0 });
    expect(flyOut(start, start, field)).toEqual(start);
  });

  it('shrinks a box on every side and tells what is inside', () => {
    const box = shrink({ left: 0, top: 0, right: 100, bottom: 200 }, 0.1);
    expect(box).toEqual({ left: 10, top: 20, right: 90, bottom: 180 });
    expect(isInside({ x: 50, y: 100 }, box)).toBeTrue();
    expect(isInside({ x: 5, y: 100 }, box)).toBeFalse();
  });
});
