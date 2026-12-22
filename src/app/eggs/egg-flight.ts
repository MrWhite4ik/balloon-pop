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
/** How far a chicken can tip its tail, in degrees: a little up (negative) to almost straight down. */
export const MIN_TILT = -15;
export const MAX_TILT = 62;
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
 * along the straight line, lifted by a parabola that peaks halfway. lob 0 keeps it on the line.
 */
export function eggPosition(from: Point, to: Point, t: number, lob = 1): Point {
  const p = Math.min(1, Math.max(0, t));
  const lift = arcHeight(from, to) * lob * 4 * p * (1 - p);
  return { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p - lift };
}

/** Where something that flies straight from from through through leaves the field. */
export function flyOut(from: Point, through: Point, field: Box): Point {
  const dx = through.x - from.x;
  const dy = through.y - from.y;
  const toSide = dx === 0 ? Infinity : ((dx > 0 ? field.right : field.left) - from.x) / dx;
  const toEnd = dy === 0 ? Infinity : ((dy > 0 ? field.bottom : field.top) - from.y) / dy;
  const steps = Math.min(toSide, toEnd);
  return Number.isFinite(steps) ? { x: from.x + dx * steps, y: from.y + dy * steps } : from;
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

/**
 * Where the tail is, in the box's own units. tail is its place in % of the box for the chicken as drawn
 * (tail on the left). facing is the side it points to now, and tilt how many degrees it is tipped down
 * around the middle of the box.
 */
export function tailPoint(box: Box, tail: Point, facing: Facing, tilt = 0): Point {
  const x = ((tail.x - 50) / 100) * (box.right - box.left);
  const y = ((tail.y - 50) / 100) * (box.bottom - box.top);
  const angle = (-tilt * Math.PI) / 180;
  const across = x * Math.cos(angle) - y * Math.sin(angle);
  const down = x * Math.sin(angle) + y * Math.cos(angle);
  return {
    x: (box.left + box.right) / 2 + (facing === 'left' ? across : -across),
    y: (box.top + box.bottom) / 2 + down,
  };
}

/** How many degrees a chicken at from must tip so that its tail points at to, within what it can do. */
export function tiltToward(from: Point, to: Point, facing: Facing, tail: Point): number {
  const ahead = facing === 'left' ? from.x - to.x : to.x - from.x;
  const wanted = Math.atan2(to.y - from.y, ahead);
  // The tail already points this far down when the chicken is level.
  const level = Math.atan2(tail.y - 50, 50 - tail.x);
  return Math.min(MAX_TILT, Math.max(MIN_TILT, ((wanted - level) * 180) / Math.PI));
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
