import { describe, expect, it, vi } from "vitest";
import { renderAlmanac } from "./almanac/almanac";
import { TERRAIN_LENS_META, buildTerrainLens } from "./art/terrain";
import {
  parseConselheirosUfDataset,
  parseExplorerDataset,
  type UfGridDataset,
} from "./data";
import { HexMapRenderer } from "./renderer";

function makeCanvasSpy() {
  const grad = { addColorStop: vi.fn() };
  const ctx = {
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
    measureText: vi.fn(() => ({ width: 40 })),
    setLineDash: vi.fn(),
    setTransform: vi.fn(),
    drawImage: vi.fn(),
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
  } as unknown as CanvasRenderingContext2D;

  const canvas = {
    width: 1280,
    height: 720,
    clientWidth: 1280,
    clientHeight: 720,
    getBoundingClientRect: () => ({ width: 1280, height: 720, left: 0, top: 0 }),
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;

  return { canvas, ctx };
}

function makeScaledGrid(uf: string, radius: number, count: number): UfGridDataset {
  const offsets: [number, number][] = [
    [0, -radius],
    [radius * 0.866, -radius * 0.5],
    [radius * 0.866, radius * 0.5],
    [0, radius],
    [-radius * 0.866, radius * 0.5],
    [-radius * 0.866, -radius * 0.5],
  ];
  return {
    uf,
    resolution: 5,
    hex_count: count,
    mun_count: 1,
    total_area_km2: 5000,
    hex_offsets: offsets,
    yields: { pop: 1000, pib_mil: 1000, vab_ind_mil: 100, vab_agro_mil: 100, vab_serv_mil: 500, vab_adm_mil: 300 },
    hubs: [],
    municipios: ["Brasília"],
    h3: Array.from({ length: count }, (_, i) => `85a8100${i.toString(16).padStart(2, "0")}ffffff`),
    cx: Array.from({ length: count }, (_, i) => 500 + i * radius * 1.8),
    cy: Array.from({ length: count }, () => 350),
    area_km2: Array.from({ length: count }, () => 150),
    mun_idx: Array.from({ length: count }, () => [0]),
  };
}

describe("PR 13 Poteto Hardening: dynamic hexRadius, world-space pan cache, compact formats, Almanac safety", () => {
  it("picks DF-scale hexes (radius 71.78) at 50 world units and rejects AM ocean misses (radius 1.01)", () => {
    const { canvas } = makeCanvasSpy();
    const { canvas: minimap } = makeCanvasSpy();
    const renderer = new HexMapRenderer(canvas, minimap);
    const cam = { x: 500, y: 350, zoom: 1.0 };

    const dfGrid = makeScaledGrid("DF", 71.78, 1);
    const [sxDf, syDf] = renderer.worldToScreen(550, 350, cam);
    expect(renderer.pickHex(sxDf, syDf, dfGrid, cam)).toBe(0);

    const amGrid = makeScaledGrid("AM", 1.01, 1);
    const [sxOcean, syOcean] = renderer.worldToScreen(506, 350, cam);
    expect(renderer.pickHex(sxOcean, syOcean, amGrid, cam)).toBeNull();
  });

  it("hits world-space offscreen cache across pan frames with zero extra hex redraws", () => {
    const origCreate = document.createElement.bind(document);
    const offscreens: ReturnType<typeof makeCanvasSpy>[] = [];
    const spyCreate = vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      if (tag === "canvas") {
        const pair = makeCanvasSpy();
        offscreens.push(pair);
        return pair.canvas;
      }
      return origCreate(tag);
    });

    const { canvas, ctx } = makeCanvasSpy();
    const { canvas: minimap } = makeCanvasSpy();
    const renderer = new HexMapRenderer(canvas, minimap);
    const grid = makeScaledGrid("SP", 9.8, 40);
    const lensData = buildTerrainLens(grid);

    renderer.render({
      grid,
      lensMeta: TERRAIN_LENS_META,
      lensData,
      mode: "civ",
      showBanners: false,
      showPoints: false,
      points: null,
      camera: { x: 500, y: 350, zoom: 1.0 },
      hoverIndex: null,
      selectedIndex: null,
      filterBucket: null,
    });

    const staticOff = offscreens[0];
    if (!staticOff) throw new Error("staticOff não foi criado");
    const fillsAfterInit = vi.mocked(staticOff.ctx.fill).mock.calls.length;
    expect(fillsAfterInit).toBeGreaterThan(40);

    // Pan across 4 different camera positions at the same zoom/LOD: must NOT redraw static offscreen!
    for (let step = 1; step <= 4; step++) {
      renderer.render({
        grid,
        lensMeta: TERRAIN_LENS_META,
        lensData,
        mode: "civ",
        showBanners: false,
        showPoints: false,
        points: null,
        camera: { x: 500 + step * 15, y: 350 + step * 8, zoom: 1.0 },
        hoverIndex: null,
        selectedIndex: null,
        filterBucket: null,
      });
    }

    expect(vi.mocked(staticOff.ctx.fill).mock.calls.length).toBe(fillsAfterInit);
    expect(vi.mocked(ctx.drawImage).mock.calls.length).toBe(5);
    spyCreate.mockRestore();
  });

  it("parses compact v2 Conselheiros and columnar Explorer BR datasets", () => {
    const cons = parseConselheirosUfDataset({
      uf: "SP",
      schema_version: 2,
      count: 1,
      templates: [
        {
          conselheiro: "economia",
          titulo: "Conselheiro de Economia",
          regra: "pib_pc_acima_uf",
          fonte: "IBGE · PIB dos Municípios",
          ano: 2021,
          media_uf: "R$ 44.452",
          template:
            "{municipio} registra PIB per capita de {valor} (média estadual de {media_uf}), segundo {fonte} ({ano}).",
        },
      ],
      by_mun: {
        "3550308": ["São Paulo", [0, "R$ 72.387"]],
      },
    });
    expect(cons.by_mun["3550308"]).toHaveLength(1);
    expect(cons.by_mun["3550308"]?.[0]?.texto).toBe(
      "São Paulo registra PIB per capita de R$ 72.387 (média estadual de R$ 44.452), segundo IBGE · PIB dos Municípios (2021).",
    );

    const exp = parseExplorerDataset({
      uf: "BR",
      format: "columnar",
      mun_count: 2,
      arranjos_dict: ["São Paulo/SP"],
      cols: {
        cd_mun: ["3550308", "1302603"],
        uf: ["SP", "AM"],
        regiao: ["SE", "N"],
        nome: ["São Paulo", "Manaus"],
        pop: [11451999, 2063689],
        pib_mil: [828980000, 103281000],
        pib_pc: [72387.4, 50046.8],
        vinculos: [5100000, 520000],
        ideb_medio: [5.4, 4.9],
        leitos: [32000, 4200],
        idhm: [0.805, 0.737],
        gini: [0.645, 0.634],
        participacao_pct: [72.6, 78.1],
        homicidio_100k: [6.2, 41.5],
        baixa_populacao: [0, 0],
        saneamento_pct: [94.5, 42.1],
        bf_familias: [620000, 210000],
        arranjo_idx: [0, -1],
      },
    });
    expect(exp.municipios).toHaveLength(2);
    expect(exp.municipios[0]?.arranjo).toBe("São Paulo/SP");
    expect(exp.municipios[1]?.arranjo).toBeNull();
  });

  it("blocks unsafe URL schemes in Almanac source links", () => {
    const host = document.createElement("div");
    const grid = makeScaledGrid("BR", 7, 1);
    renderAlmanac(
      host,
      grid,
      {
        uf: "BR",
        source_count: 1,
        lens_count: 15,
        sources: [
          {
            key: "bad/source",
            orgao: "Test",
            licenca: "MIT",
            url: "javascript:alert(1)",
            ano_ref: 2024,
            cobertura: "BR",
            fetched_at: "2026-12-01T00:00:00Z",
            sha256: "a".repeat(64),
          },
        ],
      },
      () => {},
    );
    expect(host.querySelector("a[href^='javascript:']")).toBeNull();
  });
});
