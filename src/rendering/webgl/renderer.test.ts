import { describe, expect, it, vi } from "vitest";
import { clampFrameDelta, FIXED_STEP_SECONDS } from "../../animation/frameLoop";
import { stepSpring } from "../../animation/useAnimatedNumber";
import { parseColor } from "./color";
import { commandContains, commandStrokes } from "./context";
import { evictMapToLimit, evictSetToLimit } from "./lru";
import { commandPolygon, TelaPath2D } from "./path";
import { transformPoint } from "./renderer";

describe("WebGL renderer geometry", () => {
  it("parses CSS colors into normalized channels", () => {
    expect(parseColor("#3399ff")).toEqual([0.2, 0.6, 1, 1]);
    expect(parseColor("rgba(51,153,255,0.18)")).toEqual([
      0.2, 0.6, 1, 0.18,
    ]);
    expect(parseColor("transparent")).toEqual([0, 0, 0, 0]);
  });

  it("applies affine transforms in screen coordinates", () => {
    expect(
      transformPoint(
        { x: 4, y: 5 },
        { a: 2, b: 0, c: 0, d: 3, e: 10, f: -2 },
      ),
    ).toEqual({ x: 18, y: 13 });
  });

  it("tessellates and hit-tests rounded paths", () => {
    const path = new TelaPath2D();
    path.roundRect(10, 20, 100, 50, 8);
    const command = path.snapshot()[0]!;
    expect(commandPolygon(command).length).toBeGreaterThan(12);
    expect(commandContains(command, { x: 60, y: 45 })).toBe(true);
    expect(commandContains(command, { x: 5, y: 5 })).toBe(false);
    expect(commandStrokes(command, { x: 60, y: 20 }, 4)).toBe(true);
  });
});

describe("bounded texture cache helpers", () => {
  it("evicts oldest map and set entries", () => {
    const onMapEvict = vi.fn();
    const map = new Map([
      ["old", 1],
      ["new", 2],
    ]);
    evictMapToLimit(map, 1, onMapEvict);
    expect([...map.keys()]).toEqual(["new"]);
    expect(onMapEvict).toHaveBeenCalledWith(1, "old");

    const onSetEvict = vi.fn();
    const set = new Set(["old", "new"]);
    evictSetToLimit(set, 1, onSetEvict);
    expect([...set]).toEqual(["new"]);
    expect(onSetEvict).toHaveBeenCalledWith("old");
  });
});

describe("frame-time-independent animation", () => {
  it("clamps long frame gaps", () => {
    expect(clampFrameDelta(250)).toBe(50);
    expect(clampFrameDelta(-1)).toBe(0);
  });

  it("converges a fixed-step spring toward its target", () => {
    let value = 0;
    let velocity = 0;
    for (let i = 0; i < 240; i++) {
      [value, velocity] = stepSpring(
        value,
        velocity,
        1,
        FIXED_STEP_SECONDS,
        260,
        30,
        1,
      );
    }
    expect(value).toBeCloseTo(1, 4);
    expect(velocity).toBeCloseTo(0, 4);
  });
});
