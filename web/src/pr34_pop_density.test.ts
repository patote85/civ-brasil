// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderBrMunView } from "./city-view/arranjoView";
import { renderCityView } from "./city-view/cityView";
import { setTseElectionsCacheForTest } from "./city-view/eleicoesSection";
import { compareMunicipalities } from "./compare/compare";
import type { CityProfile, ExplorerRow } from "./data";

const SP_ROW: ExplorerRow = {
  cd_mun: "3550308",
  nome: "São Paulo",
  uf: "SP",
  regiao: "Sudeste",
  pop: 11_451_999,
  area_km2: 1521.2,
  densidade_hab_km2: 7528.3,
  pib_mil: 828_980_747,
  pib_pc: 72_387.4,
  vinculos: 4_800_000,
  idhm: 0.805,
  gini: 0.645,
  ideb_medio: 5.5,
  leitos: 32_000,
  saneamento_pct: 92.6,
  agua_rede_pct: 99.1,
  receita_pc: 7800,
  autonomia_fiscal_pct: 58.2,
  banda_larga_dens: 41.3,
  caged_saldo_12m: 95_000,
  ciencia_tec_pc: 18,
  mortalidade_infantil: 10.8,
  focos_calor: 12,
  aerodromos_publicos: 2,
  bf_familias: 610_000,
  participacao_pct: 73.1,
  homicidio_100k: 5.2,
  baixa_populacao: false,
  arranjo: "São Paulo/SP",
  roubo_100k: null,
  x: 695,
  y: 474,
  hex_idx: 0,
};

const MONGAGUA_ROW: ExplorerRow = {
  ...SP_ROW,
  cd_mun: "3531100",
  nome: "Mongaguá",
  pop: 61_951,
  area_km2: 143.2,
  densidade_hab_km2: 432.6,
  pib_mil: 1_450_000,
  pib_pc: 23_405,
};

const SP_PROFILE: CityProfile = {
  cd_mun: "3550308",
  nome: "São Paulo",
  pop: 11_451_999,
  pib_mil: 828_980_747,
  vinculos: 4_800_000,
  estabelecimentos_rais: 450_000,
  x: 695,
  y: 474,
  hex_idx: 0,
  districts: [],
  citizens: [],
  education: {
    escolas: 4000,
    matriculas_basica: 2_000_000,
    ies: 150,
    matriculas_superior: 700_000,
    ideb_ai: 6.1,
    ideb_af: 5.5,
    ideb_em: 4.9,
    ideb_medio: 5.5,
  },
  health: { estabelecimentos: 3000, hospitais: 180, leitos: 32_000 },
  infra: { usinas: 10, potencia_mw: 120, portos: 0 },
  sensitive: undefined,
};

describe("PR 34 — Habitantes e Densidade Populacional no detalhe e comparativo", () => {
  it("renders exact inhabitant count and population density in both Top-80 and non-Top-80 City Views", () => {
    setTseElectionsCacheForTest({
      fonte: "TSE",
      anos: { pf: 2024, gv: 2026, pr: 2026 },
      mun_count: 0,
      m: {},
    });

    const c1 = document.createElement("div");
    renderCityView(c1, SP_PROFILE, vi.fn(), undefined, null, undefined, SP_ROW);
    expect(c1.textContent).toContain("Habitantes (2022)");
    expect(c1.textContent).toContain("11.451.999 hab.");
    expect(c1.textContent).toContain("Densidade Pop.");
    expect(c1.textContent).toContain("7.528,3 hab/km²");

    const c2 = document.createElement("div");
    renderBrMunView(c2, MONGAGUA_ROW, null, vi.fn(), vi.fn());
    expect(c2.textContent).toContain("Habitantes (2022)");
    expect(c2.textContent).toContain("61.951 hab.");
    expect(c2.textContent).toContain("Densidade Pop.");
    expect(c2.textContent).toContain("432,6 hab/km²");
  });

  it("includes exact inhabitant count, population density, and territorial area in city comparison", () => {
    const res = compareMunicipalities(SP_ROW, MONGAGUA_ROW);
    const popMetric = res.metrics.find((m) => m.key === "pop");
    const densMetric = res.metrics.find((m) => m.key === "densidade_hab_km2");
    const areaMetric = res.metrics.find((m) => m.key === "area_km2");

    expect(popMetric?.formattedA).toBe("11.451.999 hab.");
    expect(popMetric?.formattedB).toBe("61.951 hab.");
    expect(densMetric?.formattedA).toBe("7.528,3 hab/km²");
    expect(densMetric?.formattedB).toBe("432,6 hab/km²");
    expect(densMetric?.winner).toBe("A");
    expect(areaMetric?.formattedA).toBe("1.521,2 km²");
  });
});
