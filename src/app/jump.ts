/** How high above the ground a jump is this long after take-off, in px (speed in px/s, gravity in px/s²). */
export function jumpHeight(seconds: number, speed: number, gravity: number): number {
  return Math.max(0, speed * seconds - (gravity * seconds * seconds) / 2);
}
