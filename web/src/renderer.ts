import {
  computeHexTopology,
  drawCoastHalo,
  drawOceanBackground,
  drawStateBorders,
  type HexTopology,
} from "./art/geography";
import {
  BR_RIVERS,
  BR_WONDERS,
  pickBrWonder,
  type BrWonder,
} from "./art/brLandmarks";
import { hexSeed } from "./art/prng";
import {
  drawCityBanner,
  drawCitySprite,
  drawResourceSprite,
  hubTierForPopulation,
} from "./art/sprites";
import {
  BIOME_ORDER,
  BIOME_STYLES,
  classifyHexBiome,
  drawHexTerrain,
  estimateHexRadius,
  zoomToLod,
  type BiomeType,
} from "./art/terrain";
import {
  bucketIndexForValue,
  colorForValue,
  formatPtBrCompact,
  type CityHub,
  type LensMetadata,
  type PointsDataset,
  type PositionalLensData,
  type UfGridDataset,
  type VisualMode,
} from "./data";

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

const HUB_HEX_CACHE = new WeakMap<UfGridDataset, Map<string, number>>();

function resolveHubHexIdx(hub: CityHub, grid: UfGridDataset): number {
  let cache = HUB_HEX_CACHE.get(grid);
  if (!cache) {
    cache = new Map<string, number>();
    HUB_HEX_CACHE.set(grid, cache);
  }
  const hit = cache.get(hub.cd_mun);
  if (hit !== undefined) return hit;

  let hexIdx = -1;
  if (grid.mode === "cartogram-1to1" && grid.cd_muns) {
    hexIdx = grid.cd_muns.indexOf(hub.cd_mun);
  } else {
    let bestD2 = Infinity;
    for (let i = 0; i < grid.hex_count; i++) {
      const cx = grid.cx[i];
      const cy = grid.cy[i];
      if (cx === undefined || cy === undefined) continue;
      const d2 = (cx - hub.x) ** 2 + (cy - hub.y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        hexIdx = i;
      }
    }
  }
  cache.set(hub.cd_mun, hexIdx);
  return hexIdx;
}

export function formatBannerPrimaryValue(
  hub: CityHub,
  grid: UfGridDataset,
  lensMeta: LensMetadata,
  lensData: PositionalLensData,
): string {
  if (lensMeta.id === "terreno") {
    return formatPtBrCompact(hub.pop, "habitantes");
  }
  const hexIdx = resolveHubHexIdx(hub, grid);
  if (lensMeta.id === "cidadaos" || lensMeta.id === "populacao") {
    if (lensMeta.ano_ref === 2010) {
      const v2010 = hexIdx >= 0 ? (lensData.values[hexIdx] ?? null) : null;
      if (grid.mode === "cartogram-1to1" && v2010 !== null) {
        return formatPtBrCompact(v2010, "habitantes");
      }
      if (lensData.total != null && grid.yields.pop > 0) {
        return formatPtBrCompact(Math.round(hub.pop * (lensData.total / grid.yields.pop)), "habitantes");
      }
    }
    return formatPtBrCompact(hub.pop, "habitantes");
  }
  const val = hexIdx >= 0 ? (lensData.values[hexIdx] ?? null) : null;
  if (val !== null && Number.isFinite(val)) {
    return formatPtBrCompact(val, lensMeta.unit);
  }
  return formatPtBrCompact(hub.pop, "habitantes");
}

export function computeContinentalCamera(grid: UfGridDataset): CameraState {
  if (grid.uf === "BR" || grid.cx.length < 3) {
    return { x: 500, y: 350, zoom: 1.0 };
  }
  const sortedX = [...grid.cx].sort((a, b) => a - b);
  const sortedY = [...grid.cy].sort((a, b) => a - b);
  const medX = sortedX[Math.floor(sortedX.length / 2)] ?? 500;
  const medY = sortedY[Math.floor(sortedY.length / 2)] ?? 350;

  const dists = grid.cx.map((x, i) => Math.hypot(x - medX, (grid.cy[i] ?? medY) - medY));
  const sortedDists = [...dists].sort((a, b) => a - b);
  const p95 = sortedDists[Math.min(sortedDists.length - 1, Math.floor(sortedDists.length * 0.95))] ?? 0;
  const maxDist = sortedDists[sortedDists.length - 1] ?? 0;

  // No extreme oceanic island outliers
  if (maxDist <= Math.max(p95 * 1.6, 480)) {
    return { x: 500, y: 350, zoom: 1.0 };
  }

  const threshold = Math.max(p95 * 1.25, 180);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let count = 0;
  for (let i = 0; i < grid.cx.length; i++) {
    if ((dists[i] ?? Infinity) <= threshold) {
      const x = grid.cx[i] ?? medX;
      const y = grid.cy[i] ?? medY;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      count++;
    }
  }
  if (count === 0) {
    return { x: 500, y: 350, zoom: 1.0 };
  }

  const spanX = Math.max(120, maxX - minX);
  const spanY = Math.max(120, maxY - minY);
  const zoom = Math.min(3.5, Math.max(1.0, Math.min(900 / spanX, 620 / spanY)));
  return {
    x: Number(((minX + maxX) / 2).toFixed(2)),
    y: Number(((minY + maxY) / 2).toFixed(2)),
    zoom: Number(zoom.toFixed(2)),
  };
}

export function sortHubsForRender(grid: UfGridDataset): UfGridDataset["hubs"][number][] {
  return [...grid.hubs].sort((a, b) => {
    if (grid.uf !== "BR") {
      const capA = CAPITAL_CDS.has(a.cd_mun) ? 1 : 0;
      const capB = CAPITAL_CDS.has(b.cd_mun) ? 1 : 0;
      if (capA !== capB) return capB - capA;
    }
    return b.pop - a.pop;
  });
}

export function shouldDrawSpPoints(
  gridUf: string,
  showPoints: boolean,
  hasPoints: boolean,
): boolean {
  return gridUf === "SP" && showPoints && hasPoints;
}

export interface RenderOptions {
  readonly grid: UfGridDataset;
  readonly ufDom?: readonly string[];
  readonly lensMeta: LensMetadata;
  readonly lensData: PositionalLensData;
  readonly mode: VisualMode;
  readonly showBanners: boolean;
  readonly showPoints: boolean;
  readonly points: PointsDataset | null;
  readonly camera: CameraState;
  readonly hoverIndex: number | null;
  readonly selectedIndex: number | null;
  readonly filterBucket: number | null;
}

export interface MinimapRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface GridArtCache {
  readonly biomes: readonly BiomeType[];
  readonly seeds: readonly number[];
  readonly topology: HexTopology;
  readonly hexRadius: number;
}

const CAPITAL_CDS = new Set([
  "1100205",
  "1200401",
  "1302603",
  "1400100",
  "1501402",
  "1600303",
  "1721000",
  "2111300",
  "2211001",
  "2304400",
  "2408102",
  "2507507",
  "2611606",
  "2704302",
  "2800308",
  "2927408",
  "3106200",
  "3205309",
  "3304557",
  "3550308",
  "4106902",
  "4205407",
  "4314902",
  "5002704",
  "5103403",
  "5208707",
  "5300108",
]);

export function computeMinimapViewportRect(
  wx0: number,
  wy0: number,
  wx1: number,
  wy1: number,
  mw: number,
  mh: number,
): MinimapRect | null {
  const sx = mw / 1000;
  const sy = mh / 700;
  const x0 = Math.max(0, Math.min(mw, wx0 * sx));
  const y0 = Math.max(0, Math.min(mh, wy0 * sy));
  const x1 = Math.max(0, Math.min(mw, wx1 * sx));
  const y1 = Math.max(0, Math.min(mh, wy1 * sy));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return null;
  return { x: x0, y: y0, w, h };
}

const WORLD_PAD = 80;
const WORLD_W = 1000 + WORLD_PAD * 2;
const WORLD_H = 700 + WORLD_PAD * 2;

export const BR_HUB_CALLOUT_OFFSETS: Readonly<Record<string, readonly [number, number]>> = {
  RJ: [58, 12],
  ES: [56, -8],
  SE: [58, 14],
  AL: [60, 0],
  PB: [58, -14],
  RN: [54, -22],
};

export function resolveBannerPos(
  uf: string,
  cdMun: string,
  bx: number,
  by: number,
): readonly [number, number] {
  if (uf === "BR") {
    const off = BR_HUB_CALLOUT_OFFSETS[cdMun];
    if (off) return [bx + off[0], by + off[1]];
  }
  return [bx, by];
}

export class HexMapRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly minimap: HTMLCanvasElement;
  private readonly mctx: CanvasRenderingContext2D;
  private readonly artCache = new WeakMap<UfGridDataset, GridArtCache>();
  private staticCanvas: HTMLCanvasElement | null = null;
  private staticCtx: CanvasRenderingContext2D | null = null;
  private staticKey = "";
  private staticLensData: PositionalLensData | null = null;
  private minimapBgCanvas: HTMLCanvasElement | null = null;
  private minimapBgCtx: CanvasRenderingContext2D | null = null;
  private minimapBgKey = "";
  private readonly wonderSprites = new Map<string, HTMLImageElement>();

  constructor(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    const mctx = minimap.getContext("2d");
    if (!ctx || !mctx) {
      throw new Error("Contexto Canvas 2D indisponível");
    }
    this.ctx = ctx;
    this.minimap = minimap;
    this.mctx = mctx;
    if (typeof Image !== "undefined") {
      for (const id of [
        "cristo-redentor",
        "cataratas-iguacu",
        "teatro-amazonas",
        "itaipu",
        "fernando-noronha",
      ]) {
        const img = new Image();
        img.src = `assets/wonders/${id}.png`;
        this.wonderSprites.set(id, img);
      }
    }
  }

  public resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public worldToScreen(wx: number, wy: number, camera: CameraState): [number, number, number] {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const baseScale = Math.min(w / 1000, h / 700) * 0.94;
    const s = baseScale * camera.zoom;
    return [(wx - camera.x) * s + w / 2, (wy - camera.y) * s + h / 2, s];
  }

  public screenToWorld(sx: number, sy: number, camera: CameraState): [number, number] {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const baseScale = Math.min(w / 1000, h / 700) * 0.94;
    const s = baseScale * camera.zoom;
    return [(sx - w / 2) / s + camera.x, (sy - h / 2) / s + camera.y];
  }

  public pickHex(sx: number, sy: number, grid: UfGridDataset, camera: CameraState): number | null {
    const [wx, wy] = this.screenToWorld(sx, sy, camera);
    const art = this.getArtCache(grid);
    let bestIdx: number | null = null;
    let bestDist = Math.max(2.2, art.hexRadius * 1.08);
    for (let i = 0; i < grid.hex_count; i++) {
      const cx = grid.cx[i];
      const cy = grid.cy[i];
      if (cx === undefined || cy === undefined) continue;
      const dist = Math.hypot(wx - cx, wy - cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  public pickHubAtScreen(
    sx: number,
    sy: number,
    grid: UfGridDataset,
    camera: CameraState,
  ): CityHub | null {
    const { ctx } = this;
    ctx.save();
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    for (let i = grid.hubs.length - 1; i >= 0; i--) {
      const hub = grid.hubs[i];
      if (!hub) continue;
      const [bx, by] = this.worldToScreen(hub.x, hub.y, camera);
      const [tx, ty] = resolveBannerPos(grid.uf, hub.cd_mun, bx, by);
      const popLabel = formatPtBrCompact(hub.pop, "habitantes");
      const popW = ctx.measureText(popLabel).width + 12;
      const nameW = ctx.measureText(`★ ${hub.nome}`).width + 14;
      const totalW = popW + nameW;
      const rx = tx - totalW / 2;
      const ry = ty - 26;
      const rh = 19;
      if (sx >= rx && sx <= rx + totalW && sy >= ry && sy <= ry + rh) {
        ctx.restore();
        return hub;
      }
      if (Math.hypot(sx - bx, sy - by) <= 10) {
        ctx.restore();
        return hub;
      }
    }
    ctx.restore();
    return null;
  }

  private getArtCache(grid: UfGridDataset, ufDom?: readonly string[]): GridArtCache {
    const existing = this.artCache.get(grid);
    if (existing) return existing;

    const biomes: BiomeType[] = new Array(grid.hex_count);
    const seeds: number[] = new Array(grid.hex_count);
    for (let i = 0; i < grid.hex_count; i++) {
      biomes[i] = classifyHexBiome(grid, i, ufDom);
      seeds[i] = hexSeed(grid.h3[i] ?? String(i));
    }
    const topology = computeHexTopology(grid, ufDom);
    const hexRadius = estimateHexRadius(grid.hex_offsets);
    const created: GridArtCache = { biomes, seeds, topology, hexRadius };
    this.artCache.set(grid, created);
    return created;
  }

  public render(opts: RenderOptions): number {
    const t0 = performance.now();
    const { ctx } = this;
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const {
      grid,
      ufDom,
      lensMeta,
      lensData,
      mode,
      showBanners,
      showPoints,
      points,
      camera,
      hoverIndex,
      selectedIndex,
      filterBucket,
    } = opts;

    const project = (wx: number, wy: number): [number, number, number] =>
      this.worldToScreen(wx, wy, camera);

    const art = this.getArtCache(grid, ufDom);
    const [, , scale] = project(0, 0);
    const offsets = grid.hex_offsets;
    const lod = zoomToLod(camera.zoom);
    const isTerrainLens = lensMeta.id === "terreno";

    drawOceanBackground(ctx, w, h, project, mode);

    const nextKey = [
      grid.uf,
      grid.hex_count,
      lensMeta.id,
      mode,
      filterBucket ?? "all",
      lod,
    ].join("|");

    if (!this.staticCanvas) {
      this.staticCanvas = document.createElement("canvas");
      this.staticCtx = this.staticCanvas.getContext("2d");
    }

    const sctx = this.staticCtx;
    if (this.staticCanvas && sctx) {
      if (this.staticKey !== nextKey || this.staticLensData !== lensData) {
        const worldScale = lod === 0 ? 1.25 : lod === 1 ? 1.65 : lod === 2 ? 2.2 : 2.8;
        this.staticCanvas.width = Math.max(1, Math.round(WORLD_W * worldScale));
        this.staticCanvas.height = Math.max(1, Math.round(WORLD_H * worldScale));
        sctx.setTransform(1, 0, 0, 1, 0, 0);

        const worldProject = (wx: number, wy: number): [number, number, number] => [
          (wx + WORLD_PAD) * worldScale,
          (wy + WORLD_PAD) * worldScale,
          worldScale,
        ];

        if (mode === "civ") {
          drawCoastHalo(sctx, art.topology.coastEdges, worldProject);
        }

        for (let i = 0; i < grid.hex_count; i++) {
          const cx = grid.cx[i];
          const cy = grid.cy[i];
          if (cx === undefined || cy === undefined) continue;
          const [ox, oy] = worldProject(cx, cy);

          const value = lensData.values[i] ?? null;
          const biome = art.biomes[i] ?? "cerrado";
          const bucket = isTerrainLens
            ? BIOME_ORDER.indexOf(biome)
            : bucketIndexForValue(value, lensData.breaks);
          const dimmed = filterBucket !== null && bucket !== filterBucket;

          if (mode === "civ") {
            const seed = art.seeds[i] ?? i;
            sctx.globalAlpha = isTerrainLens ? 1 : 0.32;
            drawHexTerrain(sctx, ox, oy, worldScale, offsets, biome, seed, lod, art.hexRadius);

            if (!isTerrainLens) {
              this.traceHex(sctx, ox, oy, worldScale * 1.015, offsets);
              sctx.fillStyle = colorForValue(value, lensData.breaks, lensMeta.palette, mode);
              sctx.globalAlpha = dimmed ? 0.16 : 0.72;
              sctx.fill();
            }

            if (dimmed) {
              this.traceHex(sctx, ox, oy, worldScale * 1.015, offsets);
              sctx.fillStyle = "rgba(7, 19, 32, 0.72)";
              sctx.globalAlpha = 1;
              sctx.fill();
            }

            sctx.globalAlpha = dimmed ? 0.18 : 0.9;
            this.traceHex(sctx, ox, oy, worldScale * 1.015, offsets);
            sctx.lineWidth = Math.max(0.55, 0.7 * Math.min(worldScale, 1.8));
            sctx.strokeStyle = "rgba(22, 18, 12, 0.42)";
            sctx.stroke();
          } else {
            this.traceHex(sctx, ox, oy, worldScale * 1.015, offsets);
            sctx.fillStyle = isTerrainLens
              ? BIOME_STYLES[biome].base
              : colorForValue(value, lensData.breaks, lensMeta.palette, mode);
            sctx.globalAlpha = dimmed ? 0.16 : 0.94;
            sctx.fill();

            sctx.globalAlpha = dimmed ? 0.12 : 1;
            sctx.lineWidth = Math.max(0.6, 0.75 * Math.min(worldScale, 1.8));
            sctx.strokeStyle = "rgba(16, 26, 38, 0.8)";
            sctx.stroke();
          }
        }
        sctx.globalAlpha = 1;

        if (mode === "civ" && art.topology.stateBorderEdges.length > 0) {
          drawStateBorders(sctx, art.topology.stateBorderEdges, worldProject);
        }
        this.staticKey = nextKey;
        this.staticLensData = lensData;
      }

      const [sx0, sy0] = project(-WORLD_PAD, -WORLD_PAD);
      ctx.drawImage(this.staticCanvas, sx0, sy0, WORLD_W * scale, WORLD_H * scale);
    }

    for (const idx of [hoverIndex, selectedIndex]) {
      if (idx === null || idx < 0 || idx >= grid.hex_count) continue;
      const cx = grid.cx[idx];
      const cy = grid.cy[idx];
      if (cx === undefined || cy === undefined) continue;
      const [sx, sy] = project(cx, cy);
      ctx.globalAlpha = 1;
      this.traceHex(ctx, sx, sy, scale * 1.03, offsets);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = selectedIndex === idx ? "#facc15" : "#ffffff";
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (grid.uf === "BR" && mode === "civ") {
      this.drawBrRivers(ctx, camera);
    }

    if (shouldDrawSpPoints(grid.uf, showPoints, points !== null) && points) {
      this.drawPoints(ctx, points, lensMeta.id, camera, mode, w, h);
    } else if (showPoints && grid.uf === "BR") {
      this.drawBrWonders(ctx, camera, w, h);
    }

    if (showBanners && grid.hubs.length > 0) {
      this.drawHubs(ctx, grid, camera, mode, w, h, lensMeta, lensData);
    }

    this.drawMinimap(grid, art.biomes, camera, mode);
    return performance.now() - t0;
  }

  private traceHex(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    scale: number,
    offsets: readonly (readonly [number, number])[],
  ): void {
    ctx.beginPath();
    for (let i = 0; i < offsets.length; i++) {
      const pair = offsets[i];
      if (!pair) continue;
      const vx = sx + pair[0] * scale;
      const vy = sy + pair[1] * scale;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
  }

  private drawPoints(
    ctx: CanvasRenderingContext2D,
    points: PointsDataset,
    lensId: string,
    camera: CameraState,
    mode: VisualMode,
    w: number,
    h: number,
  ): void {
    ctx.save();
    const showHosp = lensId === "saude";
    const showEnergyAndPorts = lensId !== "saude";

    if (showEnergyAndPorts) {
      for (const u of points.usinas) {
        const [sx, sy] = this.worldToScreen(u.x, u.y, camera);
        if (sx < -16 || sx > w + 16 || sy < -16 || sy > h + 16) continue;
        if (mode === "civ") {
          const rScale = 0.72 + Math.min(0.65, Math.log10(Math.max(1, u.val)) * 0.2);
          drawResourceSprite(ctx, sx, sy, "usina", rScale);
        } else {
          const r = Math.max(2.6, Math.min(7.5, 2.2 + Math.log10(Math.max(1, u.val)) * 1.4));
          ctx.fillStyle = "#facc15";
          ctx.strokeStyle = "#0a1019";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx, sy - r);
          ctx.lineTo(sx + r * 0.9, sy + r * 0.8);
          ctx.lineTo(sx - r * 0.9, sy + r * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      for (const p of points.portos) {
        const [sx, sy] = this.worldToScreen(p.x, p.y, camera);
        if (sx < -16 || sx > w + 16 || sy < -16 || sy > h + 16) continue;
        if (mode === "civ") {
          drawResourceSprite(ctx, sx, sy, "porto", 1.15);
        } else {
          const r = 5.5;
          ctx.fillStyle = "#22d3ee";
          ctx.strokeStyle = "#0a1019";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy - r);
          ctx.lineTo(sx + r, sy);
          ctx.lineTo(sx, sy + r);
          ctx.lineTo(sx - r, sy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    if (showHosp) {
      for (const hosp of points.hospitais) {
        const [sx, sy] = this.worldToScreen(hosp.x, hosp.y, camera);
        if (sx < -12 || sx > w + 12 || sy < -12 || sy > h + 12) continue;
        if (mode === "civ") {
          const rScale = 0.68 + Math.min(0.55, Math.log10(Math.max(1, hosp.val)) * 0.18);
          drawResourceSprite(ctx, sx, sy, "hospital", rScale);
        } else {
          const r = Math.max(2.2, Math.min(6.0, 2.0 + Math.log10(Math.max(1, hosp.val)) * 1.2));
          ctx.fillStyle = "#fb7185";
          ctx.strokeStyle = "#0a1019";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    if (points.maravilhas && points.maravilhas.length > 0) {
      for (const wPt of points.maravilhas) {
        const [sx, sy] = this.worldToScreen(wPt.x, wPt.y, camera);
        if (sx < -16 || sx > w + 16 || sy < -16 || sy > h + 16) continue;
        if (mode === "civ") {
          drawResourceSprite(ctx, sx, sy, "maravilha", 1.25);
        } else {
          ctx.fillStyle = "#facc15";
          ctx.strokeStyle = "#0a1019";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(sx, sy, 5.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  private drawHubs(
    ctx: CanvasRenderingContext2D,
    grid: UfGridDataset,
    camera: CameraState,
    mode: VisualMode,
    w: number,
    h: number,
    lensMeta: LensMetadata,
    lensData: PositionalLensData,
  ): void {
    ctx.save();
    const showYieldBadge = camera.zoom >= 1.5;

    const sortedHubs = sortHubsForRender(grid);

    for (let i = sortedHubs.length - 1; i >= 0; i--) {
      const hub = sortedHubs[i];
      if (!hub) continue;
      const [bx, by, scale] = this.worldToScreen(hub.x, hub.y, camera);
      if (bx < -100 || bx > w + 100 || by < -50 || by > h + 50) continue;

      const isCapital = CAPITAL_CDS.has(hub.cd_mun);
      const tier = hubTierForPopulation(hub.pop);

      if (mode === "civ") {
        drawCitySprite(ctx, bx, by, tier, isCapital, Math.min(1.6, Math.max(0.75, scale * 0.85)));
      } else {
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#0a1019";
        ctx.stroke();
      }
    }

    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];

    for (const hub of sortedHubs) {
      const [bx, by] = this.worldToScreen(hub.x, hub.y, camera);
      if (bx < -100 || bx > w + 100 || by < -50 || by > h + 50) continue;

      const [tx, ty] = resolveBannerPos(grid.uf, hub.cd_mun, bx, by);
      const isCapital = CAPITAL_CDS.has(hub.cd_mun);
      const popLabel = formatBannerPrimaryValue(hub, grid, lensMeta, lensData);
      const pibLabel = hub.pib_mil > 0 ? formatPtBrCompact(hub.pib_mil, "R$ mil") : null;
      const displayName = isCapital && mode === "civ" ? `★ ${hub.nome}` : hub.nome;
      const estW =
        ctx.measureText(popLabel).width +
        ctx.measureText(displayName).width +
        28 +
        (showYieldBadge && pibLabel ? ctx.measureText(pibLabel).width + 10 : 0);
      const rect = {
        x0: tx - estW / 2 - 2,
        y0: ty - 27,
        x1: tx + estW / 2 + 2,
        y1: ty - 6,
      };

      const collides = placed.some(
        (p) => rect.x0 < p.x1 && rect.x1 > p.x0 && rect.y0 < p.y1 && rect.y1 > p.y0,
      );
      if (collides) {
        continue;
      }

      placed.push(rect);
      if (tx !== bx || ty !== by) {
        ctx.save();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(bx, by - 4);
        ctx.lineTo(tx, ty - 14);
        ctx.stroke();
        ctx.restore();
      }
      drawCityBanner(ctx, tx, ty, hub.nome, popLabel, pibLabel, isCapital, mode, showYieldBadge);
    }
    ctx.restore();
  }

  private drawMinimap(
    grid: UfGridDataset,
    biomes: readonly BiomeType[],
    camera: CameraState,
    mode: VisualMode,
  ): void {
    const mw = this.minimap.width;
    const mh = this.minimap.height;
    const { mctx } = this;
    const nextMinimapKey = `${grid.uf}|${grid.hex_count}|${mode}|${mw}|${mh}`;

    if (!this.minimapBgCanvas) {
      this.minimapBgCanvas = document.createElement("canvas");
      this.minimapBgCtx = this.minimapBgCanvas.getContext("2d");
    }

    const bgCtx = this.minimapBgCtx;
    if (this.minimapBgCanvas && bgCtx) {
      if (this.minimapBgKey !== nextMinimapKey) {
        this.minimapBgCanvas.width = mw;
        this.minimapBgCanvas.height = mh;
        bgCtx.fillStyle = mode === "civ" ? "#081928" : "#0b1422";
        bgCtx.fillRect(0, 0, mw, mh);

        const sx = mw / 1000;
        const sy = mh / 700;
        for (let i = 0; i < grid.hex_count; i++) {
          const cx = grid.cx[i];
          const cy = grid.cy[i];
          if (cx === undefined || cy === undefined) continue;
          bgCtx.fillStyle = mode === "civ" ? BIOME_STYLES[biomes[i] ?? "cerrado"].base : "#38bdf8";
          bgCtx.fillRect(cx * sx, cy * sy, 1.9, 1.9);
        }
        this.minimapBgKey = nextMinimapKey;
      }
      mctx.drawImage(this.minimapBgCanvas, 0, 0, mw, mh);
    }

    const [wx0, wy0] = this.screenToWorld(0, 0, camera);
    const [wx1, wy1] = this.screenToWorld(this.canvas.clientWidth, this.canvas.clientHeight, camera);
    const rect = computeMinimapViewportRect(wx0, wy0, wx1, wy1, mw, mh);
    if (rect) {
      mctx.strokeStyle = "#facc15";
      mctx.lineWidth = 1.4;
      mctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    }
  }

  public pickBrWonderAtScreen(sx: number, sy: number, camera: CameraState): BrWonder | null {
    const [wx, wy] = this.screenToWorld(sx, sy, camera);
    return pickBrWonder(wx, wy, 12 / camera.zoom);
  }

  private drawBrRivers(ctx: CanvasRenderingContext2D, camera: CameraState): void {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const river of BR_RIVERS) {
      if (river.points.length < 2) continue;
      ctx.beginPath();
      river.points.forEach(([wx, wy], i) => {
        const [sx, sy] = this.worldToScreen(wx, wy, camera);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.strokeStyle = "rgba(56, 189, 248, 0.34)";
      ctx.lineWidth = Math.max(2.0, 2.8 * Math.sqrt(camera.zoom));
      ctx.stroke();

      ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
      ctx.lineWidth = Math.max(0.9, 1.1 * Math.sqrt(camera.zoom));
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBrWonders(
    ctx: CanvasRenderingContext2D,
    camera: CameraState,
    w: number,
    h: number,
  ): void {
    ctx.save();
    ctx.font = "600 10px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    for (const wonder of BR_WONDERS) {
      const [sx, sy] = this.worldToScreen(wonder.x, wonder.y, camera);
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

      const color =
        wonder.kind === "natural"
          ? "#34d399"
          : wonder.kind === "engenharia"
            ? "#38bdf8"
            : "#facc15";

      const sprite = this.wonderSprites.get(wonder.id);
      const r = Math.min(7, Math.max(4.5, 5.2 * Math.sqrt(camera.zoom)));
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const size = Math.min(34, Math.max(20, 22 * Math.sqrt(camera.zoom)));
        ctx.drawImage(sprite, sx - size / 2, sy - size / 2, size, size);
      } else {
        // Diamond wonder marker fallback
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.lineTo(sx + r, sy);
        ctx.lineTo(sx, sy + r);
        ctx.lineTo(sx - r, sy);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = "#0a1019";
        ctx.stroke();
      }

      if (camera.zoom >= 1.35) {
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(`✦ ${wonder.name}`, sx, sy - r - 10);
      }
    }
    ctx.restore();
  }
}
