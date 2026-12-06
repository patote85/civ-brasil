import { describe, expect, it } from "vitest";
import explorerBr from "../public/data/br/explorer_br.json";
import lensesIndex from "../public/data/br/lenses_index.json";
import { formatPtBrCompact, parseExplorerDataset } from "./data";

describe("PR 66 data quality, explicit units & SICONFI sanitization", () => {
  it("formatPtBrCompact renders explicit units and + sign for positive growth/CAGED", () => {
    expect(formatPtBrCompact(43.4, "/100 hab")).toBe("43,4/100 hab");
    expect(formatPtBrCompact(14.6, "/1k")).toBe("14,6 por mil");
    expect(formatPtBrCompact(220, "vagas")).toBe("+220 vagas");
    expect(formatPtBrCompact(-15, "vagas")).toBe("-15 vagas");
    expect(formatPtBrCompact(0.03, "% a.a.")).toBe("+0,03% a.a.");
    expect(formatPtBrCompact(-0.09, "% a.a.")).toBe("-0,09% a.a.");
  });

  it("explorer_br.json sanitizes partial SICONFI filings (no fake 100% autonomy with receita_pc < 1000)", () => {
    const muns = parseExplorerDataset(explorerBr).municipios;
    for (const m of muns) {
      if (m.receita_pc != null && m.receita_pc < 1000 && m.autonomia_fiscal_pct != null) {
        expect(m.autonomia_fiscal_pct).toBeLessThan(95);
      }
    }
  });

  it("all 34 lenses in br/lenses_index.json have a non-empty group", () => {
    for (const lens of lensesIndex.lenses) {
      expect(typeof (lens as { group?: string }).group).toBe("string");
      expect(((lens as { group?: string }).group ?? "").length).toBeGreaterThan(0);
    }
  });
});
