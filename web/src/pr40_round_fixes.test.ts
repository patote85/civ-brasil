import { describe, expect, it } from "vitest";
import { buildCartogramLens, isCartogramLensSupported } from "./cartogram/cartogramLens";
import {
  buildLegendBuckets,
  getLensDirection,
  type ExplorerRow,
  type LensMetadata,
  type UfGridDataset,
} from "./data";

describe("PR 40: Round fixes (Zero bucket, Descritivo sums, Cartogram lens support)", () => {
  it("identifies unsupported cartogram lenses so SP never renders 645 No Data", () => {
    expect(isCartogramLensSupported("comida")).toBe(false);
    expect(isCartogramLensSupported("servicos")).toBe(false);
    expect(isCartogramLensSupported("maravilhas")).toBe(false);
    expect(isCartogramLensSupported("ouro")).toBe(true);
    expect(isCartogramLensSupported("cidadaos")).toBe(true);
    expect(isCartogramLensSupported("ciencia")).toBe(true);
  });

  it("creates explicit Zero bucket when >20% of values equal 0", () => {
    const cdMuns = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
    const grid = {
      uf: "MT",
      resolution: 5,
      hex_count: 10,
      mun_count: 10,
      total_area_km2: 1000,
      hex_offsets: [[0, 0]],
      yields: { pop: 1000, pib_mil: 1000, vab_ind_mil: 100, vab_agro_mil: 100, vab_serv_mil: 100, vab_adm_mil: 100 },
      hubs: [],
      municipios: cdMuns,
      h3: cdMuns,
      cx: cdMuns.map((_, i) => i),
      cy: cdMuns.map(() => 0),
      area_km2: cdMuns.map(() => 100),
      mun_idx: cdMuns.map((_, i) => [i]),
      mode: "cartogram-1to1",
      cd_muns: cdMuns,
    } as unknown as UfGridDataset;

    const rowsByCd = new Map<string, ExplorerRow>();
    const matValues = [0, 0, 0, 0, 0, 0, 120, 450, 1200, 3300];
    cdMuns.forEach((cd, i) => {
      rowsByCd.set(cd, {
        cd_mun: cd,
        nome: `Mun ${cd}`,
        pop: 1000,
        mat_superior: matValues[i] ?? 0,
      } as unknown as ExplorerRow);
    });

    const meta: LensMetadata = {
      id: "ciencia",
      civ_name: "Ciência",
      br_name: "Matrículas no Ensino Superior",
      source_id: "inep_superior",
      source_label: "INEP",
      ano_ref: 2025,
      kind: "sum",
      unit: "matrículas",
      scale: "quantile",
      palette: "science",
      note: "",
    };

    const lens = buildCartogramLens("ciencia", meta, grid, rowsByCd);
    const buckets = buildLegendBuckets(lens, "science", "civ");
    expect(buckets[0]?.label).toBe("Zero");
    expect(buckets.some((b) => b.label === "0 – 0")).toBe(false);
    expect(buckets[4]?.label).toContain("3,3k");
  });

  it("assigns Descritivo badge to sum lenses and Maior é melhor only to rates", () => {
    expect(getLensDirection("producao", "sum").label).toBe("● Descritivo");
    expect(getLensDirection("comida", "sum").label).toBe("● Descritivo");
    expect(getLensDirection("dinamismo", "sum").label).toBe("● Descritivo");
    expect(getLensDirection("ciencia", "sum").label).toBe("● Descritivo");
    expect(getLensDirection("ouro", "sum").label).toBe("● Descritivo");
    expect(getLensDirection("ouro", "rate").label).toBe("▲ Maior é melhor");
  });
});
