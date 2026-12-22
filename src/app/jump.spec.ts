import { jumpHeight } from './jump';

describe('jumpHeight', () => {
  it('goes up, peaks and comes down again', () => {
    expect(jumpHeight(0, 800, 2000)).toBe(0);
    expect(jumpHeight(0.4, 800, 2000)).toBeCloseTo(160);
    expect(jumpHeight(0.2, 800, 2000)).toBeCloseTo(120);
    expect(jumpHeight(0.6, 800, 2000)).toBeCloseTo(120);
  });

  it('never goes below the ground', () => {
    expect(jumpHeight(0.8, 800, 2000)).toBeCloseTo(0);
    expect(jumpHeight(5, 800, 2000)).toBe(0);
  });
});
