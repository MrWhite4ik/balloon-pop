import { InjectionToken } from '@angular/core';

/** Calls back on every animation frame with the frame's time in ms; returns a stop function. */
export type FrameScheduler = (onFrame: (now: number) => void) => () => void;

export const FRAME_SCHEDULER = new InjectionToken<FrameScheduler>('FRAME_SCHEDULER', {
  providedIn: 'root',
  factory: () => (onFrame) => {
    let id = requestAnimationFrame(function loop(now) {
      onFrame(now);
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  },
});
