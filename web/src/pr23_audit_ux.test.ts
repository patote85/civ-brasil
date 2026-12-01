import { describe, expect, it, vi } from "vitest";
import { TERRAIN_LENS_META, buildTerrainLens } from "./art/terrain";
import { renderCompareModal } from "./compare/compareModal";
import { formatPtBrCompact, type ExplorerRow, type UfGridDataset } from "./data";
import { renderLegend } from "./ui";

function makeMun(idx: number, overrides: Partial<ExplorerRow> = {}): ExplorerRow {
  return {
    cd_mun: String(3500000 + idx),
    uf: "SP",
    regiao: "SE",
    nome: `Cidade ${idx}`,
    x: 500,
    y: 350,
    hex_idx: 0,
    pop: 1_000_000 - idx * 5000,
    pib_mil: 5000000,
    pib_pc: 24941,
    vinculos: 25000,
    ideb_medio: 5.5,
    leitos: 200,
    idhm: 0.78,
    gini: 0.5,
    participacao_pct: 78,
    homicidio_100k: 10.86,
    roubo_100k: null,
    baixa_populacao: false,
    ...overrides,
  };
}

describe("PR 23: Compare select inclusion, R$/hab formatting, and clickable legend filter", () => {
  it("keeps selected municipality outside top-80 selected in Compare dropdown", () => {
    const rows: ExplorerRow[] = [];
    for (let i = 0; i < 120; i++) {
      rows.push(makeMun(i));
    }
    const peruibe = makeMun(150, {
      cd_mun: "3537602",
      nome: "Peruíbe",
      pop: 68352,
    });
    rows.push(peruibe);

    const host = document.createElement("div");
    renderCompareModal(host, {
      mode: "mun",
      municipios: rows,
      ufs: [],
      initialA: "3537602",
      initialB: rows[0]?.cd_mun,
      onClose: () => {},
    });

    const selectA = host.querySelector<HTMLSelectElement>('[data-testid="compare-select-a"]');
    expect(selectA?.value).toBe("3537602");
    expect(selectA?.selectedOptions[0]?.textContent).toContain("Peruíbe");
  });

  it("formats R$/hab currency values with R$ prefix", () => {
    expect(formatPtBrCompact(24941, "R$/hab")).toBe("R$ 24,9k");
    expect(formatPtBrCompact(850, "R$/hab")).toBe("R$ 850");
  });

  it("supports click-to-lock filter and clear button in renderLegend", () => {
    const host = document.createElement("aside");
    const grid: UfGridDataset = {
      uf: "BR",
      resolution: 3,
      hex_count: 1,
      mun_count: 1,
      total_area_km2: 1000,
      hex_offsets: [
        [0, -7],
        [6, -3.5],
        [6, 3.5],
        [0, 7],
        [-6, 3.5],
        [-6, -3.5],
      ],
      yields: { pop: 100, pib_mil: 100, vab_ind_mil: 20, vab_agro_mil: 10, vab_serv_mil: 50, vab_adm_mil: 20 },
      hubs: [],
      municipios: ["SP"],
      h3: ["83a8100ffffffff"],
      cx: [500],
      cy: [350],
      area_km2: [1000],
      mun_idx: [[0]],
    };
    const lensData = buildTerrainLens(grid);
    const onSelectBucket = vi.fn();

    renderLegend(host, TERRAIN_LENS_META, lensData, "civ", 2, () => {}, () => {}, {
      lockedBucket: 2,
      onSelectBucket,
    });

    const clearBtn = host.querySelector<HTMLButtonElement>('[data-testid="legend-clear-filter"]');
    expect(clearBtn).not.toBeNull();
    clearBtn?.click();
    expect(onSelectBucket).toHaveBeenCalledWith(null);

    const firstItem = host.querySelector<HTMLElement>(".legend-item");
    firstItem?.click();
    expect(onSelectBucket).toHaveBeenCalledWith(0);
  });
});
