// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { buildLegendBuckets, type ExplorerRow, type PositionalLensData } from "./data";
import {
  attachTurnTimeline,
  computeCitySeals,
  renderDailyChallengeModal,
  todayIsoDate,
} from "./game/cityGame";

function makeRow(overrides: Partial<ExplorerRow> = {}): ExplorerRow {
  return {
    cd_mun: "3548500",
    nome: "Santos",
    uf: "SP",
    regiao: "Sudeste",
    hex_idx: 0,
    x: 0,
    y: 0,
    pop: 418_608,
    area_km2: 281.0,
    densidade_hab_km2: 1489.7,
    pib_mil: 23_000_000,
    pib_pc: 55_000,
    vinculos: 180_000,
    mat_superior: 35_000,
    ideb_medio: 6.2,
    leitos: 1_200,
    idhm: 0.84,
    gini: 0.41,
    participacao_pct: 75,
    homicidio_100k: 4.5,
    roubo_100k: 180,
    baixa_populacao: false,
    saneamento_pct: 96,
    bf_familias: 15_000,
    receita_pc: 8_500,
    autonomia_fiscal_pct: 65,
    banda_larga_dens: 45,
    banda_larga_acessos: 190_000,
    focos_calor: 0,
    mortalidade_infantil: 9.2,
    agua_rede_pct: 99,
    aerodromos_publicos: 0,
    caged_admissoes_12m: 42_000,
    caged_saldo_12m: 2_340,
    ciencia_tec_pc: 12,
    crescimento_2010_2022_pct: -0.02,
    idade_mediana: 39.2,
    alfabetizacao_pct: 98.1,
    ...overrides,
  };
}

describe("PR 47 — Correções da rodada 03/12", () => {
  it("usa fuso America/Sao_Paulo em todayIsoDate (21h30 BRT ainda é o mesmo dia)", () => {
    const brt2130 = new Date("2026-12-04T00:30:00Z");
    expect(todayIsoDate(brt2130)).toBe("2026-12-03");
  });

  it("evita '0 –' na primeira faixa não zero após 'Zero' na legenda", () => {
    const lens: PositionalLensData = {
      id: "ciencia",
      kind: "rate",
      unit: "R$/hab",
      total: null,
      min: 0,
      max: 120,
      breaks: [0, 56, 80, 100],
      values: [],
    };
    const buckets = buildLegendBuckets(lens, "science", "atlas");
    expect(buckets[0]?.label).toBe("Zero");
    expect(buckets[1]?.label).toBe("R$ 1 – R$ 56");
  });

  it("exibe ano da base nos selos e separa Censo 2022 de Turno atual 2024–2026", () => {
    const row = makeRow();
    const seals = computeCitySeals(row);
    expect(seals.find((s) => s.id === "low_gini")?.label).toContain("Gini 2010");
    expect(seals.find((s) => s.id === "edu_ref")?.label).toContain("IDEB 2023");

    const container = document.createElement("div");
    attachTurnTimeline(container, row);
    const steps = container.querySelectorAll(".turn-step");
    expect(steps[1]?.textContent).toContain("2022 · Censo");
    expect(steps[1]?.textContent).toContain("39,2 anos");
    expect(steps[2]?.textContent).toContain("2024–2026 · Turno atual");
    expect(steps[2]?.textContent).toContain("Saldo CAGED 12m");
    expect(steps[2]?.textContent).not.toContain("39,2 anos");
  });

  it("renderiza botão Compartilhar resultado no Desafio do Dia", () => {
    const rows = [
      makeRow({ cd_mun: "1", nome: "Cidade A", pib_pc: 80_000 }),
      makeRow({ cd_mun: "2", nome: "Cidade B", pib_pc: 30_000 }),
    ];
    const container = document.createElement("div");
    renderDailyChallengeModal(container, rows, vi.fn(), vi.fn());
    container.querySelector<HTMLButtonElement>('[data-testid="daily-choice-a"]')?.click();
    const shareBtn = container.querySelector<HTMLButtonElement>('[data-testid="daily-share-btn"]');
    expect(shareBtn).not.toBeNull();
    shareBtn?.click();
    expect(shareBtn?.textContent).toBe("Resultado copiado!");
  });
});
