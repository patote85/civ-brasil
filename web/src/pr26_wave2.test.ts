import { describe, expect, it } from "vitest";
import { compareMunicipalities } from "./compare/compare";
import { parseExplorerDataset, type ExplorerRow } from "./data";

describe("PR 26 — Queimadas (INPE) e Saúde Preventiva (DATASUS)", () => {
  it("parses focos_calor and mortalidade_infantil in columnar explorer", () => {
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
        focos_calor: [14],
        mortalidade_infantil: [11.9],
        arranjo_idx: [-1],
      },
    };
    const parsed = parseExplorerDataset(raw);
    const sp = parsed.municipios[0];
    expect(sp).toBeDefined();
    expect(sp?.focos_calor).toBe(14);
    expect(sp?.mortalidade_infantil).toBe(11.9);
  });

  it("treats lower focos_calor and mortalidade_infantil as better in comparator", () => {
    const a: ExplorerRow = {
      cd_mun: "3550308",
      nome: "Cidade A",
      x: 0,
      y: 0,
      hex_idx: 0,
      pop: 100000,
      pib_mil: 1000000,
      pib_pc: 10000,
      vinculos: 20000,
      ideb_medio: 6.0,
      leitos: 200,
      idhm: 0.78,
      gini: 0.45,
      participacao_pct: 80,
      homicidio_100k: 10,
      roubo_100k: null,
      baixa_populacao: false,
      focos_calor: 3,
      mortalidade_infantil: 9.5,
    };
    const b: ExplorerRow = {
      ...a,
      cd_mun: "3548500",
      nome: "Cidade B",
      focos_calor: 40,
      mortalidade_infantil: 18.2,
    };
    const res = compareMunicipalities(a, b);
    const focos = res.metrics.find((m) => m.key === "focos_calor");
    const mort = res.metrics.find((m) => m.key === "mortalidade_infantil");
    expect(focos?.winner).toBe("A");
    expect(mort?.winner).toBe("A");
  });
});
