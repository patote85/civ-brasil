import { describe, expect, it } from "vitest";
import { BR_RIVERS, BR_WONDERS, pickBrWonder } from "./art/brLandmarks";

describe("PR 22: Brazilian Great Rivers and Wonders", () => {
  it("defines 5 major rivers with valid world coordinates", () => {
    expect(BR_RIVERS.length).toBeGreaterThanOrEqual(5);
    for (const river of BR_RIVERS) {
      expect(river.points.length).toBeGreaterThanOrEqual(3);
      for (const [x, y] of river.points) {
        expect(x).toBeGreaterThanOrEqual(100);
        expect(x).toBeLessThanOrEqual(900);
        expect(y).toBeGreaterThanOrEqual(30);
        expect(y).toBeLessThanOrEqual(680);
      }
    }
  });

  it("defines 10 national wonders and supports hit-testing", () => {
    expect(BR_WONDERS.length).toBeGreaterThanOrEqual(10);
    for (const w of BR_WONDERS) {
      expect(w.name.length).toBeGreaterThan(3);
      expect(w.uf).toMatch(/^[A-Z]{2}$/);
      expect(w.x).toBeGreaterThanOrEqual(100);
      expect(w.x).toBeLessThanOrEqual(900);
      expect(w.y).toBeGreaterThanOrEqual(30);
      expect(w.y).toBeLessThanOrEqual(680);
    }

    const cristo = BR_WONDERS.find((w) => w.id === "cristo-redentor");
    expect(cristo).toBeDefined();
    if (cristo) {
      const picked = pickBrWonder(cristo.x + 1, cristo.y - 1, 10);
      expect(picked?.id).toBe("cristo-redentor");
      expect(pickBrWonder(0, 0, 10)).toBeNull();
    }
  });
});
