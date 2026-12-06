import { describe, expect, it } from "vitest";
import lensesIndex from "../public/data/br/lenses_index.json";
import { getPaletteColors } from "./data";
import { BR_HUB_CALLOUT_OFFSETS, resolveBannerPos } from "./renderer";

describe("PR 62 visualization & cartography invariants", () => {
  it("diverging palette provides 5 distinct color stops in both atlas and civ modes", () => {
    for (const mode of ["atlas", "civ"] as const) {
      const colors = getPaletteColors("diverging", mode);
      expect(colors).toHaveLength(5);
      expect(new Set(colors).size).toBe(5);
    }
  });

  it("resolveBannerPos applies callout offsets for crowded Atlantic BR coastal hubs", () => {
    const offset = BR_HUB_CALLOUT_OFFSETS["RJ"];
    expect(offset).toBeDefined();
    const [dx, dy] = offset ?? [0, 0];
    const [rx, ry] = resolveBannerPos("BR", "RJ", 639, 479);
    expect(rx).toBe(639 + dx);
    expect(ry).toBe(479 + dy);
    expect(rx).not.toBe(639);

    // Non-crowded hubs and UF-scoped city banners remain unshifted
    expect(resolveBannerPos("BR", "AM", 200, 200)).toEqual([200, 200]);
    expect(resolveBannerPos("RJ", "RJ", 639, 479)).toEqual([639, 479]);
  });

  it("lenses_index.json assigns diverging palette to crescimento and caged_saldo", () => {
    const byId = new Map(lensesIndex.lenses.map((l) => [l.id, l.palette]));
    expect(byId.get("crescimento")).toBe("diverging");
    expect(byId.get("caged_saldo")).toBe("diverging");
  });
});
