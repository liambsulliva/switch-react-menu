export const MAX_FRAME_DELTA_MS = 50;
export const FIXED_STEP_SECONDS = 1 / 120;

export type FrameSample = {
  now: number;
  deltaMs: number;
};

type FrameSubscriber = (sample: FrameSample) => boolean | void;

const subscribers = new Set<FrameSubscriber>();
let rafId: number | null = null;
let previousTime: number | null = null;

export function clampFrameDelta(deltaMs: number): number {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return 0;
  return Math.min(MAX_FRAME_DELTA_MS, deltaMs);
}

function tick(now: number): void {
  const deltaMs =
    previousTime === null ? 1000 / 60 : clampFrameDelta(now - previousTime);
  previousTime = now;
  for (const subscriber of [...subscribers]) {
    if (subscriber({ now, deltaMs }) === false) subscribers.delete(subscriber);
  }
  if (subscribers.size > 0) {
    rafId = requestAnimationFrame(tick);
  } else {
    rafId = null;
    previousTime = null;
  }
}

export function subscribeFrame(subscriber: FrameSubscriber): () => void {
  subscribers.add(subscriber);
  if (rafId === null) rafId = requestAnimationFrame(tick);
  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size === 0 && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
      previousTime = null;
    }
  };
}
