/**
 * Says when the scene has been too slow for too long: under `floor` frames a second through `seconds` whole seconds
 * in a row (the script's budget: under 45 for 2 seconds). One slow second, a tab that was in the background or a
 * pause in drawing never trips it: a gap longer than `maxGap` between two frames restarts the count.
 */
export interface FpsWatchOptions {
  floor?: number;
  seconds?: number;
  /** Milliseconds between two frames above which the stretch is not judged (hidden tab, paused loop). */
  maxGap?: number;
}

export interface FpsWatch {
  /** Feed the time of each frame, in milliseconds; answers true once, at the frame that trips the watch. */
  frame(now: number): boolean;
  reset(): void;
}

export function createFpsWatch({
  floor = 45,
  seconds = 2,
  maxGap = 500,
}: FpsWatchOptions = {}): FpsWatch {
  let windowStart = -1;
  let last = -1;
  let frames = 0;
  let slowWindows = 0;
  let tripped = false;

  const reset = () => {
    windowStart = -1;
    last = -1;
    frames = 0;
    slowWindows = 0;
  };

  return {
    reset,
    frame(now) {
      if (tripped) return false;
      if (last >= 0 && now - last > maxGap) reset();
      last = now;
      if (windowStart < 0) {
        windowStart = now;
        frames = 0;
        return false;
      }
      frames += 1;
      const elapsed = now - windowStart;
      if (elapsed < 1000) return false;
      const fps = (frames * 1000) / elapsed;
      slowWindows = fps < floor ? slowWindows + 1 : 0;
      windowStart = now;
      frames = 0;
      if (slowWindows >= seconds) {
        tripped = true;
        return true;
      }
      return false;
    },
  };
}
