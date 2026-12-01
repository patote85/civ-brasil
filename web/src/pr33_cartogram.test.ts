import { describe, expect, it } from "vitest";
import spCartogramRaw from "../public/data/br/cartogram/sp.json";
import brExplorerRaw from "../public/data/br/explorer_br.json";
import { buildCartogramLens } from "./cartogram/cartogramLens";
import { parseExplorerDataset, parseUfGridDataset, type ExplorerRow, type LensMetadata } from "./data";

describe("PR 33 — Cartograma 1:1 (1 Hex = 1 Município) e Conservação Exata", () => {
  it("maps every SP municipality to exactly 1 exclusive hex (645 hexes == 645 cities)", () => {
    const grid = parseUfGridDataset(spCartogramRaw);
    expect(grid.mode).toBe("cartogram-1to1");
    expect(grid.hex_count).toBe(645);
    expect(grid.mun_count).toBe(645);
    expect(grid.cd_muns?.length).toBe(645);

    const baixada = ["3531100", "3537602", "3548500", "3541000", "3522109"];
    const indices = baixada.map((cd) => grid.cd_muns?.indexOf(cd) ?? -1);
    for (const idx of indices) {
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(grid.mun_idx[idx]).toEqual([idx]);
    }
    expect(new Set(indices).size).toBe(baixada.length);
  });

  it("conserves exact municipal sums with zero dasymetric dilution", () => {
    const grid = parseUfGridDataset(spCartogramRaw);
    const explorer = parseExplorerDataset(brExplorerRaw);
    const rowsByCd = new Map<string, ExplorerRow>();
    let expectedPop = 0;
    for (const row of explorer.municipios) {
      rowsByCd.set(row.cd_mun, row);
      if (row.uf === "SP") expectedPop += row.pop;
    }

    const popMeta: LensMetadata = {
      id: "cidadaos",
      civ_name: "Cidadãos",
      br_name: "População",
      source_id: "ibge_censo",
      source_label: "IBGE",
      ano_ref: 2022,
      kind: "sum",
      unit: "habitantes",
      scale: "quantile",
      palette: "citizens",
      note: "",
    };

    const lens = buildCartogramLens("cidadaos", popMeta, grid, rowsByCd);
    expect(lens.values.length).toBe(645);
    expect(lens.total).toBe(expectedPop);
    const sumValues = lens.values.reduce<number>((acc, v) => acc + (v ?? 0), 0);
    expect(sumValues).toBe(expectedPop);
  });
});
