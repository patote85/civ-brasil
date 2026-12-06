import { describe, expect, it } from "vitest";
import explorerBr from "../public/data/br/explorer_br.json";
import { BR_UF_NAMES } from "./br/brData";
import { searchUfs } from "./br/stateView";
import { computeCivicRadar } from "./city-view/civicRadar";
import { parseExplorerDataset } from "./data";

describe("PR 70 @poteto exhaustive invariants (PRs 65–69)", () => {
  it("exhaustive: computeCivicRadar produces 5 bounded [0,100] finite axes for all 5,570 municipalities", () => {
    const muns = parseExplorerDataset(explorerBr).municipios;
    expect(muns).toHaveLength(5570);
    for (const m of muns) {
      const axes = computeCivicRadar(m);
      expect(axes).toHaveLength(5);
      for (const ax of axes) {
        expect(Number.isFinite(ax.score)).toBe(true);
        expect(ax.score).toBeGreaterThanOrEqual(0);
        expect(ax.score).toBeLessThanOrEqual(100);
      }
    }
  });

  it("exhaustive: searchUfs resolves all 27 UF codes as top match", () => {
    const ufs = Object.keys(BR_UF_NAMES);
    expect(ufs).toHaveLength(27);
    for (const uf of ufs) {
      const res = searchUfs(uf);
      expect(res[0]?.uf).toBe(uf);
    }
  });
});
