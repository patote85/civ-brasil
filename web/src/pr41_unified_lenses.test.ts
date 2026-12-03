import { describe, expect, it } from "vitest";
import { resolveLensAlias } from "./cartogram/cartogramLens";
import { BR_BASE_LENSES } from "./br/brData";

describe("PR 41: Unified 22 lenses across all 27 UFs", () => {
  it("resolves legacy SP lens IDs to unified national lens IDs", () => {
    expect(resolveLensAlias("ciencia_educacao")).toBe("ciencia");
    expect(resolveLensAlias("desenvolvimento")).toBe("amenidades");
    expect(resolveLensAlias("populacao")).toBe("cidadaos");
    expect(resolveLensAlias("ouro")).toBe("ouro");
    expect(resolveLensAlias(null)).toBeNull();
  });

  it("defines Ouro as PIB per capita (R$/hab, rate) in the unified lens catalog", () => {
    const ouro = BR_BASE_LENSES.find((l) => l.id === "ouro");
    expect(ouro).toBeDefined();
    expect(ouro?.unit).toBe("R$/hab");
    expect(ouro?.kind).toBe("rate");
    expect(ouro?.br_name).toContain("PIB per capita");
  });
});
