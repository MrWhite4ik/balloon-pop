import {
  MAX_FLIGHT_MS,
  MIN_FLIGHT_MS,
  arcHeight,
  eggPosition,
  eggSpin,
  flightDurationMs,
  isInside,
  shrink,
  tailToward,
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

  it('shrinks a box on every side and tells what is inside', () => {
    const box = shrink({ left: 0, top: 0, right: 100, bottom: 200 }, 0.1);
    expect(box).toEqual({ left: 10, top: 20, right: 90, bottom: 180 });
    expect(isInside({ x: 50, y: 100 }, box)).toBeTrue();
    expect(isInside({ x: 5, y: 100 }, box)).toBeFalse();
  });
});
