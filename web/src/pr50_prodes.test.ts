import { describe, expect, it } from "vitest";
import { extractMunMetric, isCartogramLensSupported } from "./cartogram/cartogramLens";
import { formatPtBrCompact, getLensDirection, type ExplorerRow } from "./data";

const ROW: ExplorerRow = {
  cd_mun: "1507300",
  nome: "São Félix do Xingu",
  uf: "PA",
  regiao: "Norte",
  hex_idx: 0,
  x: 0,
  y: 0,
  pop: 65_418,
  area_km2: 84_212,
  densidade_hab_km2: 0.8,
  pib_mil: 2_500_000,
  pib_pc: 38_000,
  vinculos: 5_000,
  mat_superior: 500,
  ideb_medio: 4.5,
  leitos: 80,
  idhm: 0.594,
  gini: 0.55,
  participacao_pct: 60,
  homicidio_100k: 25,
  roubo_100k: 90,
  baixa_populacao: false,
  saneamento_pct: 20,
  bf_familias: 8_000,
  receita_pc: 4_000,
  autonomia_fiscal_pct: 20,
  banda_larga_dens: 10,
  banda_larga_acessos: 6_500,
  focos_calor: 1_200,
  mortalidade_infantil: 15.2,
  agua_rede_pct: 40,
  aerodromos_publicos: 1,
  caged_admissoes_12m: 2_000,
  caged_saldo_12m: 200,
  ciencia_tec_pc: null,
  desmatamento_prodes_km2: 142.8,
};

describe("PR 50 — Lente Desmatamento (PRODES) e unidade km²", () => {
  it("extrai desmatamento_prodes_km2 no cartograma 1:1 e formata km²", () => {
    expect(isCartogramLensSupported("desmatamento")).toBe(true);
    expect(extractMunMetric("desmatamento", { unit: "km²" }, ROW, 84_212)).toBe(142.8);
    expect(formatPtBrCompact(142.8, "km²")).toBe("142,8 km²");
    expect(getLensDirection("desmatamento", "sum").kind).toBe("lower");
  });
});
