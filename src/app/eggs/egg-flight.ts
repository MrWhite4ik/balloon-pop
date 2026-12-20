export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Facing = 'left' | 'right';

/** Shortest and longest time an egg flies, in ms. */
export const MIN_FLIGHT_MS = 350;
export const MAX_FLIGHT_MS = 900;
/** How many turns the egg spins per second of flight. */
const SPINS_PER_SECOND = 2.5;

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Longer shots take longer, within limits. */
export function flightDurationMs(from: Point, to: Point): number {
  return Math.min(MAX_FLIGHT_MS, Math.max(MIN_FLIGHT_MS, MIN_FLIGHT_MS + distance(from, to) * 0.6));
}

/** How high the arc rises above the straight line, in px. */
export function arcHeight(from: Point, to: Point): number {
  return 40 + Math.min(220, distance(from, to) * 0.35);
}

/**
 * Where the egg is at progress t (0 = leaving the chicken, 1 = at the target):
 * along the straight line, lifted by a parabola that peaks halfway.
 */
export function eggPosition(from: Point, to: Point, t: number): Point {
  const p = Math.min(1, Math.max(0, t));
  const lift = arcHeight(from, to) * 4 * p * (1 - p);
  return { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p - lift };
}

/** Rotation in degrees after flying for elapsedMs, spinning in the direction it travels. */
export function eggSpin(elapsedMs: number, facing: Facing): number {
  const turns = (elapsedMs / 1000) * SPINS_PER_SECOND;
  return (facing === 'right' ? 1 : -1) * turns * 360;
}

/** The chicken fires backwards, so its tail must point at the target. */
export function tailToward(shooterX: number, targetX: number): Facing {
  return targetX < shooterX ? 'left' : 'right';
}

/** A box shrunk on every side by a fraction of its size: the chicken's picture has empty corners. */
export function shrink(box: Box, fraction: number): Box {
  const dx = (box.right - box.left) * fraction;
  const dy = (box.bottom - box.top) * fraction;
  return { left: box.left + dx, top: box.top + dy, right: box.right - dx, bottom: box.bottom - dy };
}

export function isInside(point: Point, box: Box): boolean {
  return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
}
