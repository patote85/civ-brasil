// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  buildLegendBuckets,
  formatPtBrCompact,
  type ExplorerDataset,
  type ExplorerRow,
  type PositionalLensData,
} from "./data";
import { mountExplorer } from "./explorer/explorer";

describe("PR 54 — Invariantes Visuais & @poteto Property Tests", () => {
  it("propriedade V1: formatPtBrCompact preserva 1 casa decimal para nota, /100 hab e /1k nasc.", () => {
    expect(formatPtBrCompact(4.8, "nota")).toBe("4,8");
    expect(formatPtBrCompact(5.3, "nota")).toBe("5,3");
    expect(formatPtBrCompact(12.4, "/100 hab")).toBe("12,4/100 hab");
    expect(formatPtBrCompact(9.7, "/1k nasc.")).toBe("9,7 por mil");
  });

  it("propriedade V1b: buildLegendBuckets nunca emite faixa 'X – X' para intervalos não degenerados", () => {
    const cases: { unit: string; min: number; breaks: number[]; max: number }[] = [
      { unit: "nota", min: 3.9, breaks: [4.6, 5.0, 5.3, 5.8], max: 6.9 },
      { unit: "nota", min: 4.91, breaks: [4.94, 4.97, 5.02, 5.06], max: 5.12 },
      { unit: "/100 hab", min: 0.4, breaks: [4.1, 8.7, 14.2, 22.8], max: 45.0 },
      { unit: "/1k nasc.", min: 0, breaks: [0, 6.2, 11.4, 17.9], max: 48.0 },
    ];
    for (const c of cases) {
      const lens: PositionalLensData = {
        id: "test",
        unit: c.unit,
        kind: "rate",
        total: null,
        values: [c.min, ...c.breaks, c.max],
        min: c.min,
        max: c.max,
        breaks: c.breaks,
      };
      const buckets = buildLegendBuckets(lens, "azul", "civ");
      expect(buckets.length).toBe(5);
      for (const b of buckets) {
        if (b.label.includes(" – ")) {
          const [left, right] = b.label.split(" – ");
          expect(left).not.toBe(right);
        }
      }
    }
  });

  it("invariante V3: Explorer exibe legenda de cores para o gráfico de dispersão", () => {
    const modal = document.createElement("div");
    const dataset: ExplorerDataset = {
      uf: "BR",
      municipios: [
        {
          cd_mun: "3550308",
          nome: "São Paulo",
          uf: "SP",
          regiao: "Sudeste",
          pop: 11451999,
          pib_mil: 829000000,
          pib_pc: 72387,
          vinculos: 5430000,
          idhm: 0.805,
          gini: 0.62,
          baixa_populacao: false,
        } as unknown as ExplorerRow,
        {
          cd_mun: "3507209",
          nome: "Borá",
          uf: "SP",
          regiao: "Sudeste",
          pop: 907,
          pib_mil: 50000,
          pib_pc: 55126,
          vinculos: 300,
          idhm: 0.746,
          gini: 0.42,
          baixa_populacao: true,
        } as unknown as ExplorerRow,
      ],
    };
    mountExplorer(modal, dataset, () => undefined, () => undefined);
    const legend = modal.querySelector('[data-testid="explorer-scatter-legend"]');
    expect(legend).not.toBeNull();
    expect(legend?.textContent).toContain("≥ 20 mil hab.");
    expect(legend?.textContent).toContain("< 20 mil hab.");
  });
});
