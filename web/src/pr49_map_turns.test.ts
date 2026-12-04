import { describe, expect, it } from "vitest";
import { extractMunMetric, scaleBrPopForTurno } from "./cartogram/cartogramLens";
import type { ExplorerRow, PositionalLensData } from "./data";
import { parseUrlState, serializeUrlState } from "./url-state/urlState";

const ROW: ExplorerRow = {
  cd_mun: "3550308",
  nome: "São Paulo",
  uf: "SP",
  regiao: "Sudeste",
  hex_idx: 0,
  x: 0,
  y: 0,
  pop: 11_451_999,
  area_km2: 1521.1,
  densidade_hab_km2: 7528.8,
  pib_mil: 828_980_000,
  pib_pc: 72387,
  vinculos: 5_000_000,
  mat_superior: 700_000,
  ideb_medio: 5.5,
  leitos: 30_000,
  idhm: 0.805,
  gini: 0.62,
  participacao_pct: 68,
  homicidio_100k: 6.2,
  roubo_100k: 120,
  baixa_populacao: false,
  saneamento_pct: 92,
  bf_familias: 500_000,
  receita_pc: 7500,
  autonomia_fiscal_pct: 60,
  banda_larga_dens: 40,
  banda_larga_acessos: 4_500_000,
  focos_calor: 5,
  mortalidade_infantil: 10.5,
  agua_rede_pct: 99,
  aerodromos_publicos: 2,
  caged_admissoes_12m: 1_000_000,
  caged_saldo_12m: 50_000,
  ciencia_tec_pc: 45,
  crescimento_2010_2022_pct: 0.15,
  idade_mediana: 35.8,
  alfabetizacao_pct: 97.1,
};

describe("PR 49 — Linha do tempo no mapa (?turno=2010|2022)", () => {
  it("parseia e serializa ?turno=2010 e omite turno padrão 2022", () => {
    expect(parseUrlState("?uf=SP&lente=populacao&turno=2010").turno).toBe("2010");
    expect(parseUrlState("?uf=SP&lente=populacao&turno=9999").turno).toBeUndefined();

    const href2010 = serializeUrlState("https://civ-brasil.vercel.app/", {
      uf: "SP",
      lensId: "populacao",
      mode: "civ",
      pointsMode: "auto",
      turno: "2010",
      cityCd: null,
      camX: null,
      camY: null,
      camZ: null,
    });
    expect(href2010).toContain("turno=2010");

    const href2022 = serializeUrlState("https://civ-brasil.vercel.app/?turno=2010", {
      uf: "SP",
      lensId: "populacao",
      mode: "civ",
      pointsMode: "auto",
      turno: "2022",
      cityCd: null,
      camX: null,
      camY: null,
      camZ: null,
    });
    expect(href2022).not.toContain("turno=");
  });

  it("calcula população estimada de 2010 para cartograma 1:1 e Brasil res 3", () => {
    const p2022 = extractMunMetric("populacao", { unit: "hab" }, ROW, 1521, "2022");
    const p2010 = extractMunMetric("populacao", { unit: "hab" }, ROW, 1521, "2010");
    expect(p2022).toBe(11_451_999);
    expect(p2010).toBeLessThan(11_451_999);
    expect(p2010).toBeGreaterThan(11_000_000);

    const brPop: PositionalLensData = {
      id: "populacao",
      kind: "sum",
      unit: "hab",
      total: 1000,
      min: 1000,
      max: 1000,
      breaks: [1000, 1000, 1000, 1000],
      values: [1000],
    };
    const brGrowth: PositionalLensData = {
      id: "crescimento",
      kind: "rate",
      unit: "% a.a.",
      total: null,
      min: 2.0,
      max: 2.0,
      breaks: [2.0, 2.0, 2.0, 2.0],
      values: [2.0],
    };
    const scaled = scaleBrPopForTurno(brPop, brGrowth, "2010");
    expect(scaled.values[0]).toBeLessThan(1000);
    expect(scaled.total).toBe(scaled.values[0]);
  });
});
