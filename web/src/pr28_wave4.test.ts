import { describe, expect, it } from "vitest";
import { compareMunicipalities } from "./compare/compare";
import { parseExplorerDataset, type ExplorerRow } from "./data";

describe("PR 28 — Dinamismo (Novo CAGED 12m) e Ciência & Tecnologia (STN)", () => {
  it("parses caged_admissoes_12m, caged_saldo_12m and ciencia_tec_pc in columnar explorer", () => {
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
        caged_admissoes_12m: [2500000],
        caged_saldo_12m: [145000],
        ciencia_tec_pc: [12.5],
        arranjo_idx: [-1],
      },
    };
    const parsed = parseExplorerDataset(raw);
    const sp = parsed.municipios[0];
    expect(sp).toBeDefined();
    expect(sp?.caged_admissoes_12m).toBe(2500000);
    expect(sp?.caged_saldo_12m).toBe(145000);
    expect(sp?.ciencia_tec_pc).toBe(12.5);
  });

  it("includes caged_saldo_12m and ciencia_tec_pc in municipality comparison", () => {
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
      caged_saldo_12m: 145000,
      ciencia_tec_pc: 12.5,
    };
    const b: ExplorerRow = {
      ...a,
      cd_mun: "3548500",
      nome: "Santos",
      caged_saldo_12m: 5000,
      ciencia_tec_pc: 3.0,
    };
    const res = compareMunicipalities(a, b);
    expect(res.metrics.find((m) => m.key === "caged_saldo_12m")?.winner).toBe("A");
    expect(res.metrics.find((m) => m.key === "ciencia_tec_pc")?.winner).toBe("A");
  });
});
