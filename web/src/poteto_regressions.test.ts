import { describe, expect, it, vi } from "vitest";
import { TERRAIN_LENS_META, buildTerrainLens } from "./art/terrain";
import type { UfGridDataset } from "./data";
import { HexMapRenderer } from "./renderer";
import { parseUrlState } from "./url-state/urlState";

function makeCanvasWithSpy() {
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

describe("Poteto Axis 1 & 4: Offscreen cache blit and adversarial URL parsing", () => {
  it("reuses offscreen static layer via drawImage on hover without redrawing hexes", () => {
    const origCreate = document.createElement.bind(document);
    const { canvas: offscreenCanvas, ctx: offCtx } = makeCanvasWithSpy();
    const spyCreate = vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      if (tag === "canvas") return offscreenCanvas;
      return origCreate(tag);
    });

    const { canvas, ctx } = makeCanvasWithSpy();
    const { canvas: minimap } = makeCanvasWithSpy();
    const renderer = new HexMapRenderer(canvas, minimap);

    const grid: UfGridDataset = {
      uf: "SP",
      resolution: 5,
      hex_count: 50,
      mun_count: 10,
      total_area_km2: 1000,
      hex_offsets: [
        [0, -10],
        [8.66, -5],
        [8.66, 5],
        [0, 10],
        [-8.66, 5],
        [-8.66, -5],
      ],
      yields: { pop: 1000, pib_mil: 1000, vab_ind_mil: 100, vab_agro_mil: 100, vab_serv_mil: 500, vab_adm_mil: 300 },
      hubs: [],
      municipios: ["A"],
      h3: Array.from({ length: 50 }, (_, i) => `85a8100${i.toString(16).padStart(2, "0")}ffffff`),
      cx: Array.from({ length: 50 }, (_, i) => 100 + i * 15),
      cy: Array.from({ length: 50 }, () => 300),
      area_km2: Array.from({ length: 50 }, () => 20),
      mun_idx: Array.from({ length: 50 }, () => [0]),
    };
    const lensData = buildTerrainLens(grid);

    // Frame 1: builds offscreen static canvas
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
    const fillsAfterFrame1 = vi.mocked(offCtx.fill).mock.calls.length;
    expect(fillsAfterFrame1).toBeGreaterThan(50);

    // Frame 2 (hover change only): must hit offscreen cache with zero extra offscreen fills
    renderer.render({
      grid,
      lensMeta: TERRAIN_LENS_META,
      lensData,
      mode: "civ",
      showBanners: false,
      showPoints: false,
      points: null,
      camera: { x: 500, y: 350, zoom: 1.0 },
      hoverIndex: 3,
      selectedIndex: null,
      filterBucket: null,
    });
    expect(vi.mocked(offCtx.fill).mock.calls.length).toBe(fillsAfterFrame1);
    expect(vi.mocked(ctx.drawImage).mock.calls.length).toBe(2);

    spyCreate.mockRestore();
  });

  it("rejects malformed, out-of-bounds, and path-traversal URL parameters", () => {
    const parsed = parseUrlState(
      "?uf=123&x=NaN&y=Infinity&z=-99&cidade=abc&arranjo=../../etc/passwd&modo=hack&pontos=xyz",
    );
    expect(parsed.uf).toBeNull();
    expect(parsed.camX).toBeNull();
    expect(parsed.camY).toBeNull();
    expect(parsed.camZ).toBe(0.75);
    expect(parsed.cityCd).toBeNull();
    expect(parsed.arranjoSlug).toBeUndefined();
    expect(parsed.mode).toBeNull();
    expect(parsed.pointsMode).toBeNull();
  });
});
