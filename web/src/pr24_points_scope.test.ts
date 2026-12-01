import { describe, expect, it } from "vitest";
import brRes3 from "../public/data/br/br_res3.json";
import { BR_WONDERS } from "./art/brLandmarks";
import { shouldDrawSpPoints } from "./renderer";

describe("PR 24: SP points scope isolation & BR wonders on-map alignment", () => {
  it("never draws SP points on BR or non-SP UF grids even if points dataset is loaded", () => {
    expect(shouldDrawSpPoints("SP", true, true)).toBe(true);
    expect(shouldDrawSpPoints("BR", true, true)).toBe(false);
    expect(shouldDrawSpPoints("RJ", true, true)).toBe(false);
    expect(shouldDrawSpPoints("SP", false, true)).toBe(false);
    expect(shouldDrawSpPoints("SP", true, false)).toBe(false);
  });

  it("places every BR wonder within 15 world units of a real hex in br_res3.json", () => {
    for (const w of BR_WONDERS) {
      let minDist = Infinity;
      for (let i = 0; i < brRes3.hex_count; i++) {
        const cx = brRes3.cx[i] ?? 0;
        const cy = brRes3.cy[i] ?? 0;
        const d = Math.hypot(w.x - cx, w.y - cy);
        if (d < minDist) minDist = d;
      }
      expect(minDist, `Wonder ${w.id} is too far from BR grid (${minDist})`).toBeLessThanOrEqual(15);
    }
  });
});
