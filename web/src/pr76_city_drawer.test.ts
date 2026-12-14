// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderCityView } from "./city-view/cityView";
import { renderBrMunView } from "./city-view/arranjoView";
import { renderCivicRadarSection } from "./city-view/civicRadar";
import type { CityProfile, ExplorerRow } from "./data";

const SAMPLE_ROW: ExplorerRow = {
  cd_mun: "3550308",
  nome: "São Paulo",
  uf: "SP",
  regiao: "Sudeste",
  pop: 11_451_999,
  pib_mil: 828_980_000,
  pib_pc: 72_387,
  vinculos: 5_200_000,
  idhm: 0.805,
  gini: 0.62,
  ideb_medio: 5.7,
  leitos: 32_000,
  saneamento_pct: 92.6,
  agua_rede_pct: 99.1,
  receita_pc: 8_200,
  autonomia_fiscal_pct: 64.5,
  banda_larga_dens: 52.0,
  caged_saldo_12m: 98_000,
  ciencia_tec_pc: 110,
  mortalidade_infantil: 10.2,
  focos_calor: 12,
  aerodromos_publicos: 2,
  bf_familias: 490_000,
  participacao_pct: 79.4,
  homicidio_100k: 6.8,
  baixa_populacao: false,
  arranjo: null,
  roubo_100k: null,
  x: 0,
  y: 0,
  hex_idx: 0,
};

const SAMPLE_CITY: CityProfile = {
  cd_mun: "3550308",
  nome: "São Paulo",
  pop: 11_451_999,
  pib_mil: 828_980_000,
  vinculos: 5_200_000,
  estabelecimentos_rais: 410_000,
  x: 0,
  y: 0,
  hex_idx: 0,
  districts: [],
  citizens: [],
  education: {
    escolas: 3200,
    matriculas_basica: 1_900_000,
    ies: 120,
    matriculas_superior: 750_000,
    ideb_ai: 6.1,
    ideb_af: 5.5,
    ideb_em: 4.9,
    ideb_medio: 5.7,
  },
  health: {
    estabelecimentos: 4500,
    hospitais: 180,
    leitos: 32_000,
  },
  infra: {
    usinas: 4,
    potencia_mw: 210,
    portos: 0,
  },
};

describe("PR 76 — City drawer editorial grid, 50% civic benchmark & Cartão PNG", () => {
  it("renderCityView wires btn-city-card-png and renders even 6-item hero KPI grid", () => {
    const container = document.createElement("div");
    const onShareCard = vi.fn();

    renderCityView(container, SAMPLE_CITY, vi.fn(), undefined, null, vi.fn(), SAMPLE_ROW, onShareCard);

    const shareBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-city-card-png"]');
    expect(shareBtn).not.toBeNull();
    shareBtn?.click();
    expect(onShareCard).toHaveBeenCalledTimes(1);

    const heroCards = container.querySelectorAll(".city-section:first-of-type .city-stat-card");
    expect(heroCards.length).toBe(6);
    expect(container.textContent).toContain("PIB per capita");
  });

  it("renderBrMunView wires btn-city-card-png and renders 6-item hero KPI grid", () => {
    const container = document.createElement("div");
    const onShareCard = vi.fn();

    renderBrMunView(container, SAMPLE_ROW, null, vi.fn(), vi.fn(), undefined, null, vi.fn(), onShareCard);

    const shareBtn = container.querySelector<HTMLButtonElement>('[data-testid="btn-city-card-png"]');
    expect(shareBtn).not.toBeNull();
    shareBtn?.click();
    expect(onShareCard).toHaveBeenCalledTimes(1);

    const heroCards = container.querySelectorAll(".city-stats-grid")[0]?.querySelectorAll(".city-stat-card");
    expect(heroCards?.length).toBe(6);
    expect(container.textContent).toContain("Leitos CNES");
  });

  it("renderCivicRadarSection includes 50% midpoint marker and semantic tier fills", () => {
    const section = renderCivicRadarSection(SAMPLE_ROW);
    expect(section.querySelectorAll(".civic-bar-mid").length).toBe(5);
    const hasTier =
      section.querySelector(".civic-fill-high") !== null ||
      section.querySelector(".civic-fill-mid") !== null ||
      section.querySelector(".civic-fill-low") !== null;
    expect(hasTier).toBe(true);
  });
});
