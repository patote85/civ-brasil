import { describe, expect, it } from "vitest";
import { compareMunicipalities } from "./compare/compare";
import { parseExplorerDataset, type ExplorerRow } from "./data";

describe("PR 27 — Água Tratada (IBGE) e Aeródromos Públicos (ANAC)", () => {
  it("parses agua_rede_pct and aerodromos_publicos in columnar explorer", () => {
    const raw = {
      uf: "BR",
      format: "columnar",
      arranjos_dict: [],
      cols: {
        cd_mun: ["3550308"],
        uf: ["SP"],
        regiao: ["SE"],
        nome: ["São Paulo"],
        pop: [11451999],
        pib_mil: [828980607.7],
        pib_pc: [72387.4],
        agua_rede_pct: [99.1],
        aerodromos_publicos: [2],
        arranjo_idx: [-1],
      },
    };
    const parsed = parseExplorerDataset(raw);
    const sp = parsed.municipios[0];
    expect(sp).toBeDefined();
    expect(sp?.agua_rede_pct).toBe(99.1);
    expect(sp?.aerodromos_publicos).toBe(2);
  });

  it("includes agua_rede_pct and aerodromos_publicos in municipality comparison", () => {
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
      agua_rede_pct: 99.1,
      aerodromos_publicos: 2,
    };
    const b: ExplorerRow = {
      ...a,
      cd_mun: "3548500",
      nome: "Santos",
      agua_rede_pct: 97.0,
      aerodromos_publicos: 0,
    };
    const res = compareMunicipalities(a, b);
    expect(res.metrics.find((m) => m.key === "agua_rede_pct")?.winner).toBe("A");
    expect(res.metrics.find((m) => m.key === "aerodromos_publicos")?.winner).toBe("A");
  });
});
