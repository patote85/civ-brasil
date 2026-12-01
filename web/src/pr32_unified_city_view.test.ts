// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderBrMunView } from "./city-view/arranjoView";
import { setTseElectionsCacheForTest } from "./city-view/eleicoesSection";
import type { ExplorerRow } from "./data";

const MONGAGUA_ROW: ExplorerRow = {
  cd_mun: "3531100",
  nome: "Mongaguá",
  uf: "SP",
  regiao: "Sudeste",
  pop: 61_951,
  pib_mil: 1_450_000,
  pib_pc: 23_405,
  vinculos: 9_800,
  idhm: 0.754,
  gini: 0.49,
  ideb_medio: 5.8,
  leitos: 42,
  saneamento_pct: 84.2,
  agua_rede_pct: 96.5,
  receita_pc: 5_210,
  autonomia_fiscal_pct: 38.4,
  banda_larga_dens: 31.2,
  caged_saldo_12m: 410,
  ciencia_tec_pc: 12,
  mortalidade_infantil: 11.4,
  focos_calor: 3,
  aerodromos_publicos: 0,
  bf_familias: 5_400,
  participacao_pct: 77.3,
  homicidio_100k: 6.4,
  baixa_populacao: false,
  arranjo: null,
  roubo_100k: null,
  x: 0,
  y: 0,
  hex_idx: 0,
};

describe("PR 32 — Layout unificado do City View fora do Top 80", () => {
  it("renders non-top-80 municipalities with the same top-80 city-header, city-stats-grid, city-stat-card and city-section layout", () => {
    setTseElectionsCacheForTest({
      fonte: "TSE",
      anos: { pf: 2024, gv: 2026, pr: 2026 },
      mun_count: 1,
      m: {
        "3531100": {
          pf: { t: 1, c: [["Cristina", "PP", 38.48]] },
          gv: { t: 1, c: [["Tarcísio", "REPUBLICANOS", 58.1]] },
          pr: { t: 2, c: [["Lula", "PT", 50.95]] },
        },
      },
    });

    const container = document.createElement("div");
    renderBrMunView(container, MONGAGUA_ROW, null, vi.fn(), vi.fn());

    expect(container.querySelector(".city-header")).not.toBeNull();
    expect(container.querySelector(".city-title")?.textContent).toBe("Mongaguá (SP)");
    expect(container.querySelector(".city-kpis")).toBeNull();
    expect(container.querySelectorAll(".city-stats-grid").length).toBeGreaterThanOrEqual(5);
    expect(container.querySelectorAll(".city-stat-card").length).toBeGreaterThanOrEqual(20);
    expect(container.querySelectorAll(".city-section-title").length).toBeGreaterThanOrEqual(5);
    expect(container.querySelector('[data-testid="tse-elections-section"]')).not.toBeNull();
    expect(container.querySelector(".city-footer")).not.toBeNull();
  });
});
