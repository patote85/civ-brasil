// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import type { ExplorerRow } from "./data";
import {
  clearHomeCity,
  computeCitySeals,
  loadHomeCity,
  pickDailyChallenge,
  renderDailyChallengeModal,
  saveHomeCity,
} from "./game/cityGame";

function makeRow(overrides: Partial<ExplorerRow>): ExplorerRow {
  return {
    cd_mun: "3500000",
    nome: "Cidade Base",
    uf: "SP",
    pop: 100000,
    pib_mil: 5000000,
    pib_pc: 50000,
    vinculos: 25000,
    ideb_medio: 5.5,
    leitos: 200,
    idhm: 0.75,
    gini: 0.45,
    participacao_pct: 80,
    homicidio_100k: 10,
    alfabetizacao_pct: 95,
    crescimento_2010_2022_pct: 1.0,
    ...overrides,
  } as unknown as ExplorerRow;
}

describe("PR 45: Minha Cidade, Selos de Cidade & Desafio do Dia", () => {
  it("computes deterministic city seals from official indicators", () => {
    const strong = makeRow({
      pib_pc: 75000,
      ideb_medio: 6.4,
      alfabetizacao_pct: 98.1,
      banda_larga_dens: 45,
      gini: 0.40,
      crescimento_2010_2022_pct: 2.1,
      agua_rede_pct: 98,
      homicidio_100k: 4.2,
    });
    const seals = computeCitySeals(strong);
    expect(seals.map((s) => s.id)).toEqual([
      "econ_hub",
      "edu_ref",
      "literacy",
      "broadband",
      "low_gini",
      "fast_growth",
      "water",
      "safe",
    ]);
  });

  it("persists and clears Minha Cidade in localStorage", () => {
    clearHomeCity();
    expect(loadHomeCity()).toBeNull();
    saveHomeCity({ cd_mun: "3548500", nome: "Santos", uf: "SP" });
    expect(loadHomeCity()).toEqual({ cd_mun: "3548500", nome: "Santos", uf: "SP" });
    clearHomeCity();
    expect(loadHomeCity()).toBeNull();
  });

  it("picks deterministic daily challenge and renders modal interaction", () => {
    const rows = [
      makeRow({ cd_mun: "1", nome: "Cidade A", pib_pc: 80000, alfabetizacao_pct: 98, ideb_medio: 6.5, crescimento_2010_2022_pct: 2.5 }),
      makeRow({ cd_mun: "2", nome: "Cidade B", pib_pc: 30000, alfabetizacao_pct: 90, ideb_medio: 4.8, crescimento_2010_2022_pct: 0.4 }),
      makeRow({ cd_mun: "3", nome: "Cidade C", pib_pc: 55000, alfabetizacao_pct: 94, ideb_medio: 5.7, crescimento_2010_2022_pct: 1.2 }),
    ];

    const c1 = pickDailyChallenge(rows, "2026-12-03");
    const c2 = pickDailyChallenge(rows, "2026-12-03");
    expect(c1).not.toBeNull();
    expect(c1?.cityA.cd_mun).toBe(c2?.cityA.cd_mun);
    expect(c1?.cityB.cd_mun).toBe(c2?.cityB.cd_mun);
    expect(c1?.cityA.cd_mun).not.toBe(c1?.cityB.cd_mun);

    const container = document.createElement("div");
    const onOpen = vi.fn();
    const onClose = vi.fn();
    renderDailyChallengeModal(container, rows, onOpen, onClose);

    container.querySelector<HTMLButtonElement>('[data-testid="daily-choice-a"]')?.click();
    expect(container.querySelector('[data-testid="daily-result"]')).not.toBeNull();
    container.querySelector<HTMLButtonElement>('[data-testid="daily-open-winner"]')?.click();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
