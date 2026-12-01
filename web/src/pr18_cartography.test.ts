import { describe, expect, it } from "vitest";
import brLensesIndex from "../public/data/br/lenses_index.json";
import type { UfGridDataset } from "./data";
import { renderHelpModal } from "./help/helpModal";
import { computeContinentalCamera, sortHubsForRender } from "./renderer";

function makeGrid(uf: string, coords: Array<[number, number]>, hubs: UfGridDataset["hubs"] = []): UfGridDataset {
  return {
    uf,
    resolution: uf === "BR" ? 3 : 5,
    hex_count: coords.length,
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
    hubs,
    municipios: ["Município Teste"],
    h3: coords.map((_, i) => `85a8100${i}fffffff`),
    cx: coords.map((c) => c[0]),
    cy: coords.map((c) => c[1]),
    area_km2: coords.map(() => 100),
    mun_idx: coords.map(() => [0]),
  };
}

describe("PR 18 Cartography, BR Hub Priority & Polish", () => {
  it("frames continental cluster and ignores oceanic island outliers for ES/PE", () => {
    const continentalCoords: Array<[number, number]> = [];
    for (let i = 0; i < 20; i++) {
      continentalCoords.push([100 + (i % 4) * 25, 250 + Math.floor(i / 4) * 35]);
    }
    // Add oceanic outlier at x=960 (e.g. Ilha da Trindade)
    const esLike = makeGrid("ES", [...continentalCoords, [960, 350]]);
    const camEs = computeContinentalCamera(esLike);
    expect(camEs.x).toBeLessThan(250);
    expect(camEs.zoom).toBeGreaterThan(1.3);

    // Normal continental UF without outliers keeps default framing
    const normalCoords: Array<[number, number]> = [
      [120, 120],
      [500, 350],
      [880, 580],
      [250, 500],
      [750, 200],
    ];
    const spLike = makeGrid("SP", normalCoords);
    expect(computeContinentalCamera(spLike)).toEqual({ x: 500, y: 350, zoom: 1.0 });
  });

  it("prioritizes BR hubs strictly by population so Rio de Janeiro ranks ahead of smaller capitals", () => {
    const brGrid = makeGrid("BR", [[500, 350]], [
      { cd_mun: "3205309", nome: "Vitória", x: 700, y: 500, pop: 322869, pib_mil: 31000000 },
      { cd_mun: "3304557", nome: "Rio de Janeiro", x: 690, y: 505, pop: 6211223, pib_mil: 359000000 },
      { cd_mun: "3550308", nome: "São Paulo", x: 640, y: 520, pop: 11451999, pib_mil: 828000000 },
    ]);
    const sorted = sortHubsForRender(brGrid);
    expect(sorted.map((h) => h.nome)).toEqual(["São Paulo", "Rio de Janeiro", "Vitória"]);
  });

  it("documents Conselheiros in Help Modal Painéis section", () => {
    const host = document.createElement("div");
    renderHelpModal(host, () => {});
    expect(host.textContent).toContain("Conselheiros");
  });

  it("uses unit 'bioma' for terreno in br/lenses_index.json", () => {
    const terreno = brLensesIndex.lenses.find((l) => l.id === "terreno");
    expect(terreno?.unit).toBe("bioma");
  });
});
