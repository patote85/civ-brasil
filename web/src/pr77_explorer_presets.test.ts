// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { mountExplorer } from "./explorer/explorer";
import type { ExplorerDataset, ExplorerRow } from "./data";

function makeRow(cd_mun: string, nome: string, homicidio_100k: number | null, pop: number): ExplorerRow {
  return {
    cd_mun,
    uf: "SP",
    regiao: "SE",
    nome,
    pop,
    pib_mil: 100_000,
    pib_pc: 25_000,
    vinculos: 5_000,
    ideb_medio: 5.5,
    leitos: 20,
    idhm: 0.75,
    gini: 0.45,
    participacao_pct: 78,
    homicidio_100k,
    roubo_100k: null,
    baixa_populacao: pop < 20_000,
    saneamento_pct: 80,
    agua_rede_pct: 95,
    receita_pc: 4_000,
    autonomia_fiscal_pct: 40,
    banda_larga_dens: 30,
    caged_saldo_12m: 100,
    ciencia_tec_pc: 10,
    mortalidade_infantil: 10,
    focos_calor: 1,
    aerodromos_publicos: 0,
    bf_familias: 500,
    arranjo: null,
    x: 0,
    y: 0,
    hex_idx: 0,
  };
}

describe("PR 77 Explorer quick ranking presets & null-last sort", () => {
  it("renders 5 preset buttons and keeps null metrics last when sorting ascending", () => {
    const dataset: ExplorerDataset = {
      uf: "BR",
      municipios: [
        makeRow("3500001", "SemDadoCity", null, 50_000),
        makeRow("3500002", "AltaTaxa", 45.2, 40_000),
        makeRow("3500003", "BaixaTaxa", 4.1, 30_000),
      ],
    };
    const host = document.createElement("div");
    mountExplorer(host, dataset, vi.fn(), vi.fn());

    const presets = host.querySelectorAll<HTMLButtonElement>('[data-testid="explorer-presets"] .explorer-preset-btn');
    expect(presets).toHaveLength(5);

    const homBtn = host.querySelector<HTMLButtonElement>('[data-preset="homicidio_100k"]');
    expect(homBtn).not.toBeNull();
    homBtn?.click();

    const rows = Array.from(host.querySelectorAll('[data-testid="explorer-row"]'));
    expect(rows.map((r) => r.firstElementChild?.textContent)).toEqual([
      "BaixaTaxa (SP)",
      "AltaTaxa (SP)",
      "SemDadoCity (SP)",
    ]);
    expect(homBtn?.classList.contains("active")).toBe(true);
  });
});
