import { describe, expect, it } from "vitest";
import { compareMunicipalities } from "./compare/compare";
import { parseExplorerDataset, type ExplorerRow } from "./data";

describe("PR 25 — Tesouro (FINBRA) e Conectividade (ANATEL)", () => {
  it("parses receita_pc, autonomia_fiscal_pct, banda_larga_dens and banda_larga_acessos in columnar explorer", () => {
    const raw = {
      uf: "BR",
      format: "columnar",
      arranjos_dict: ["São Paulo"],
      cols: {
        cd_mun: ["3550308"],
        uf: ["SP"],
        regiao: ["SE"],
        nome: ["São Paulo"],
        pop: [11451999],
        pib_mil: [828980607.7],
        pib_pc: [72387.4],
        receita_pc: [9444.0],
        autonomia_fiscal_pct: [48.2],
        banda_larga_dens: [41.5],
        banda_larga_acessos: [4750000],
        arranjo_idx: [0],
      },
    };
    const parsed = parseExplorerDataset(raw);
    expect(parsed.municipios).toHaveLength(1);
    const sp = parsed.municipios[0];
    expect(sp).toBeDefined();
    expect(sp?.receita_pc).toBe(9444);
    expect(sp?.autonomia_fiscal_pct).toBe(48.2);
    expect(sp?.banda_larga_dens).toBe(41.5);
    expect(sp?.banda_larga_acessos).toBe(4750000);
  });

  it("includes Tesouro, Autonomia Fiscal and Conectividade in municipality comparison", () => {
    const a: ExplorerRow = {
      cd_mun: "3550308",
      nome: "São Paulo",
      x: 0,
      y: 0,
      hex_idx: 0,
      pop: 11451999,
      pib_mil: 828980607,
      pib_pc: 72387,
      vinculos: 5000000,
      ideb_medio: 5.5,
      leitos: 30000,
      idhm: 0.805,
      gini: 0.62,
      participacao_pct: 75,
      homicidio_100k: 6.1,
      roubo_100k: null,
      baixa_populacao: false,
      receita_pc: 9444,
      autonomia_fiscal_pct: 48.2,
      banda_larga_dens: 41.5,
    };
    const b: ExplorerRow = {
      ...a,
      cd_mun: "3304557",
      nome: "Rio de Janeiro",
      receita_pc: 6200,
      autonomia_fiscal_pct: 38.0,
      banda_larga_dens: 34.0,
    };
    const res = compareMunicipalities(a, b);
    const keys = res.metrics.map((m) => m.key);
    expect(keys).toContain("receita_pc");
    expect(keys).toContain("autonomia_fiscal_pct");
    expect(keys).toContain("banda_larga_dens");
  });
});
