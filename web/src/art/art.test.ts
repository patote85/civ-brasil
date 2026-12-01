import { describe, expect, it, vi } from "vitest";
import type { CityHub, UfGridDataset } from "../data";
import { computeHexTopology, drawCoastHalo, drawStateBorders } from "./geography";
import { hashString32, hexSeed, mulberry32 } from "./prng";
import { drawCitySprite, drawResourceSprite, hubTierForPopulation } from "./sprites";
import {
  BIOME_ORDER,
  BIOME_STYLES,
  buildTerrainLens,
  classifyHexBiome,
  drawHexTerrain,
  TERRAIN_LENS_META,
  zoomToLod,
} from "./terrain";

const HEX_OFFSETS: readonly (readonly [number, number])[] = [
  [0, -10],
  [8.66, -5],
  [8.66, 5],
  [0, 10],
  [-8.66, 5],
  [-8.66, -5],
];

function makeGrid(
  uf: string,
  coords: readonly (readonly [number, number])[],
  hubs: readonly CityHub[] = [],
): UfGridDataset {
  return {
    uf,
    resolution: uf === "BR" ? 3 : 5,
    hex_count: coords.length,
    mun_count: coords.length,
    total_area_km2: coords.length * 250,
    hex_offsets: HEX_OFFSETS,
    yields: {
      pop: 1_000_000,
      pib_mil: 50_000_000,
      vab_ind_mil: 12_000_000,
      vab_agro_mil: 5_000_000,
      vab_serv_mil: 25_000_000,
      vab_adm_mil: 8_000_000,
    },
    hubs,
    municipios: coords.map((_, i) => `Município ${i + 1}`),
    h3: coords.map((_, i) => `85a8100${i.toString(16).padStart(2, "0")}ffffff`),
    cx: coords.map(([x]) => x),
    cy: coords.map(([, y]) => y),
    area_km2: coords.map(() => 250),
    mun_idx: coords.map((_, i) => [i]),
  };
}

function makeMockCanvasCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: vi.fn() };
  return {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    measureText: vi.fn(() => ({ width: 42 })),
    setLineDash: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    globalAlpha: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowColor: "",
    shadowBlur: 0,
  } as unknown as CanvasRenderingContext2D;
}

describe("PR 8 procedural PRNG determinism", () => {
  it("produces identical sequences for the same H3 index and differs across cells", () => {
    const s1 = hexSeed("85a81003fffffff");
    const s2 = hexSeed("85a81003fffffff");
    const s3 = hexSeed("85a81007fffffff");
    expect(s1).toBe(s2);
    expect(s1).not.toBe(s3);
    expect(hashString32("test")).toBe(hashString32("test"));

    const r1 = mulberry32(s1);
    const r2 = mulberry32(s2);
    const seq1 = [r1(), r1(), r1(), r1(), r1()];
    const seq2 = [r2(), r2(), r2(), r2(), r2()];
    expect(seq1).toEqual(seq2);
    for (const v of seq1) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("PR 8 biome terrain classification and LOD", () => {
  it("maps zoom levels monotonically into 4 LOD tiers", () => {
    expect(zoomToLod(0.8)).toBe(0);
    expect(zoomToLod(1.2)).toBe(1);
    expect(zoomToLod(2.2)).toBe(2);
    expect(zoomToLod(4.0)).toBe(3);
  });

  it("classifies regional Brazilian biomes deterministically and marks major hubs as urban", () => {
    const grid = makeGrid(
      "BR",
      [
        [250, 180], // AM
        [720, 260], // CE
        [480, 380], // GO
        [430, 480], // MS (west -> pantanal)
        [520, 640], // RS (south -> pampa)
        [610, 500], // SP (urban hub)
      ],
      [
        {
          cd_mun: "3550308",
          nome: "São Paulo",
          x: 610,
          y: 500,
          pop: 11_451_999,
          pib_mil: 828_980_000,
        },
      ],
    );
    const ufDom = ["AM", "CE", "GO", "MS", "RS", "SP"];

    expect(classifyHexBiome(grid, 0, ufDom)).toBe("floresta");
    expect(classifyHexBiome(grid, 1, ufDom)).toBe("caatinga");
    expect(classifyHexBiome(grid, 2, ufDom)).toBe("cerrado");
    expect(classifyHexBiome(grid, 3, ufDom)).toBe("pantanal");
    expect(classifyHexBiome(grid, 4, ufDom)).toBe("pampa");
    expect(classifyHexBiome(grid, 5, ufDom)).toBe("urbano");

    const lensA = buildTerrainLens(grid, ufDom);
    const lensB = buildTerrainLens(grid, ufDom);
    expect(lensA.values).toEqual(lensB.values);
    expect(lensA.values).toHaveLength(grid.hex_count);
    expect(TERRAIN_LENS_META.id).toBe("terreno");
    for (const biome of BIOME_ORDER) {
      expect(BIOME_STYLES[biome].label.length).toBeGreaterThan(0);
      expect(BIOME_STYLES[biome].base).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("renders every biome across all LOD tiers without error", () => {
    const ctx = makeMockCanvasCtx();
    for (const biome of BIOME_ORDER) {
      for (const lod of [0, 1, 2, 3] as const) {
        drawHexTerrain(ctx, 200, 150, 2.2, HEX_OFFSETS, biome, hexSeed(`${biome}-${lod}`), lod);
      }
    }
    expect(vi.mocked(ctx.fill).mock.calls.length).toBeGreaterThan(0);
  });
});

describe("PR 8 geography topology and borders", () => {
  it("detects outer coastal edges and inter-UF border edges without duplicates", () => {
    // Two adjacent pointy-top hexes separated horizontally by ~17.32 units
    const grid = makeGrid("BR", [
      [100, 100],
      [117.32, 100],
    ]);
    const ufDom = ["SP", "MG"];
    const topo = computeHexTopology(grid, ufDom);

    // 2 adjacent hexes have 12 total edges: 1 shared interior pair -> 10 outer edges + 1 UF border
    expect(topo.coastEdges).toHaveLength(10);
    expect(topo.stateBorderEdges).toHaveLength(1);

    const ctx = makeMockCanvasCtx();
    drawCoastHalo(ctx, topo.coastEdges, (x, y) => [x, y, 1]);
    drawStateBorders(ctx, topo.stateBorderEdges, (x, y) => [x, y, 1]);
    expect(vi.mocked(ctx.stroke).mock.calls.length).toBeGreaterThan(0);
  });
});

describe("PR 8 procedural city and resource sprites", () => {
  it("assigns city tiers by population and draws city and resource sprites", () => {
    expect(hubTierForPopulation(40_000)).toBe(0);
    expect(hubTierForPopulation(220_000)).toBe(1);
    expect(hubTierForPopulation(850_000)).toBe(2);
    expect(hubTierForPopulation(2_500_000)).toBe(3);

    const ctx = makeMockCanvasCtx();
    drawCitySprite(ctx, 300, 200, 3, true, 1.5);
    drawResourceSprite(ctx, 320, 210, "usina", 1.2);
    drawResourceSprite(ctx, 340, 220, "porto", 1.2);
    drawResourceSprite(ctx, 360, 230, "hospital", 1.2);
    expect(vi.mocked(ctx.fill).mock.calls.length).toBeGreaterThan(0);
  });
});
