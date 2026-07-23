import { useEffect, useRef, useState } from "react";
import { easeOutCubic, type EasingFunction } from "./easing";
import { FIXED_STEP_SECONDS, subscribeFrame } from "./frameLoop";

export type SpringOptions = {
  stiffness?: number;
  damping?: number;
  mass?: number;
  precision?: number;
  initialValue?: number;
};

export type TweenOptions = {
  durationMs?: number;
  easing?: EasingFunction;
  initialValue?: number;
};

export function stepSpring(
  value: number,
  velocity: number,
  target: number,
  stepSeconds: number,
  stiffness: number,
  damping: number,
  mass: number,
): readonly [value: number, velocity: number] {
  const springForce = -stiffness * (value - target);
  const dampingForce = -damping * velocity;
  const acceleration = (springForce + dampingForce) / mass;
  const nextVelocity = velocity + acceleration * stepSeconds;
  return [value + nextVelocity * stepSeconds, nextVelocity];
}

export function useSpringNumber(
  target: number,
  {
    stiffness = 260,
    damping = 30,
    mass = 1,
    precision = 0.01,
    initialValue = target,
  }: SpringOptions = {},
): number {
  const [displayed, setDisplayed] = useState(initialValue);
  const stateRef = useRef({
    current: initialValue,
    previous: initialValue,
    velocity: 0,
    accumulator: 0,
    displayed: initialValue,
  });
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    const state = stateRef.current;
    const unsubscribe = subscribeFrame(({ deltaMs }) => {
      state.accumulator += deltaMs / 1000;
      let steps = 0;
      while (state.accumulator >= FIXED_STEP_SECONDS && steps < 8) {
        state.previous = state.current;
        [state.current, state.velocity] = stepSpring(
          state.current,
          state.velocity,
          targetRef.current,
          FIXED_STEP_SECONDS,
          stiffness,
          damping,
          mass,
        );
        state.accumulator -= FIXED_STEP_SECONDS;
        steps++;
      }
      if (steps === 8) state.accumulator = 0;

      const settled =
        Math.abs(state.current - targetRef.current) <= precision &&
        Math.abs(state.velocity) <= precision;
      if (settled) {
        state.current = targetRef.current;
        state.previous = targetRef.current;
        state.velocity = 0;
        state.accumulator = 0;
      }
      const interpolation = Math.min(
        1,
        state.accumulator / FIXED_STEP_SECONDS,
      );
      const next = settled
        ? state.current
        : state.previous + (state.current - state.previous) * interpolation;
      if (Math.abs(next - state.displayed) > precision / 10 || settled) {
        state.displayed = next;
        setDisplayed(next);
      }
      return !settled;
    });
    return unsubscribe;
  }, [target, stiffness, damping, mass, precision]);

  return displayed;
}

export function useTweenNumber(
  target: number,
  {
    durationMs = 240,
    easing = easeOutCubic,
    initialValue = target,
  }: TweenOptions = {},
): number {
  const [displayed, setDisplayed] = useState(initialValue);
  const displayedRef = useRef(initialValue);

  useEffect(() => {
    const from = displayedRef.current;
    const distance = target - from;
    if (Math.abs(distance) <= 1e-6 || durationMs <= 0) {
      displayedRef.current = target;
      setDisplayed(target);
      return;
    }
    let elapsed = 0;
    return subscribeFrame(({ deltaMs }) => {
      elapsed += deltaMs;
      const progress = Math.min(1, elapsed / durationMs);
      const next = from + distance * easing(progress);
      displayedRef.current = next;
      setDisplayed(next);
      return progress < 1;
    });
  }, [target, durationMs, easing]);

  return displayed;
}
