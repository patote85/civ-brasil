import type { LensMetadata, PositionalLensData, UfGridDataset } from "../data";
import { hexSeed, mulberry32 } from "./prng";

export type BiomeType =
  | "floresta"
  | "mata_atlantica"
  | "cerrado"
  | "caatinga"
  | "pantanal"
  | "pampa"
  | "agro"
  | "urbano";

export type LodTier = 0 | 1 | 2 | 3;

export interface BiomeStyle {
  readonly id: BiomeType;
  readonly label: string;
  readonly base: string;
  readonly highlight: string;
  readonly shadow: string;
  readonly accent: string;
  readonly detail: string;
}

export const BIOME_ORDER: readonly BiomeType[] = [
  "floresta",
  "mata_atlantica",
  "cerrado",
  "caatinga",
  "pantanal",
  "pampa",
  "agro",
  "urbano",
];

export const BIOME_STYLES: Readonly<Record<BiomeType, BiomeStyle>> = {
  floresta: {
    id: "floresta",
    label: "Amazônia / Floresta",
    base: "#2d5a36",
    highlight: "#4b8750",
    shadow: "#1b3a22",
    accent: "#3d7443",
    detail: "#60a15f",
  },
  mata_atlantica: {
    id: "mata_atlantica",
    label: "Mata Atlântica / Serra",
    base: "#3a6b3f",
    highlight: "#5b9454",
    shadow: "#234628",
    accent: "#4a804b",
    detail: "#77b068",
  },
  cerrado: {
    id: "cerrado",
    label: "Cerrado / Savana",
    base: "#7a8744",
    highlight: "#9ea85a",
    shadow: "#525e2c",
    accent: "#5d6e35",
    detail: "#c4be6e",
  },
  caatinga: {
    id: "caatinga",
    label: "Caatinga / Semiárido",
    base: "#a87e4d",
    highlight: "#c99f6b",
    shadow: "#785732",
    accent: "#6e7a42",
    detail: "#d9b886",
  },
  pantanal: {
    id: "pantanal",
    label: "Pantanal / Alagado",
    base: "#487c67",
    highlight: "#639e85",
    shadow: "#2c5445",
    accent: "#3b8da6",
    detail: "#7ec8db",
  },
  pampa: {
    id: "pampa",
    label: "Pampa / Campos",
    base: "#6a944a",
    highlight: "#89b562",
    shadow: "#4a6e32",
    accent: "#7ea859",
    detail: "#b0cc76",
  },
  agro: {
    id: "agro",
    label: "Lavoura / Pastagem",
    base: "#8fa146",
    highlight: "#bdba55",
    shadow: "#63732c",
    accent: "#d4c35d",
    detail: "#5e7d34",
  },
  urbano: {
    id: "urbano",
    label: "Área Urbana / Metrópole",
    base: "#6e7178",
    highlight: "#9fa4ad",
    shadow: "#45484f",
    accent: "#d4a226",
    detail: "#c8cdd6",
  },
};

export const TERRAIN_LENS_META: LensMetadata = {
  id: "terreno",
  civ_name: "Terreno",
  br_name: "Biomas & Relevo",
  source_id: "ibge_biomas",
  source_label: "IBGE Biomas & Censo 2022",
  ano_ref: 2022,
  kind: "rate",
  unit: "bioma",
  scale: "linear",
  palette: "terrain",
  note: "Visualização 4X por bioma regional, áreas urbanas dos polos e relevo estilizado.",
};

const AMAZON_UFS = new Set(["AC", "AM", "AP", "PA", "RO", "RR"]);
const CAATINGA_UFS = new Set(["AL", "BA", "CE", "PB", "PE", "PI", "RN", "SE"]);
const CERRADO_UFS = new Set(["DF", "GO", "MA", "MT", "TO"]);
const MATA_AGRO_UFS = new Set(["ES", "MG", "PR", "RJ", "SC", "SP"]);

export function zoomToLod(zoom: number): LodTier {
  if (zoom < 1.05) return 0;
  if (zoom < 1.85) return 1;
  if (zoom < 3.2) return 2;
  return 3;
}

export function mapBiomasClassToBiome(rawClass: string): BiomeType | null {
  const key = rawClass.trim().toLowerCase();
  if (key === "floresta" || key === "silvicultura") return "floresta";
  if (key === "savana") return "cerrado";
  if (key === "campo") return "pampa";
  if (key === "pantanal") return "pantanal";
  if (key === "pastagem" || key === "lavoura" || key === "mosaico_agro") return "agro";
  if (key === "urbano") return "urbano";
  return null;
}

export function classifyHexBiome(
  grid: UfGridDataset,
  hexIndex: number,
  ufDom?: readonly string[],
): BiomeType {
  const cx = grid.cx[hexIndex] ?? 500;
  const cy = grid.cy[hexIndex] ?? 350;
  const h3Cell = grid.h3[hexIndex] ?? String(hexIndex);
  const rand = mulberry32(hexSeed(h3Cell));
  const noise = rand();

  const urbanRadius = grid.resolution <= 3 ? 16 : 19;
  for (const hub of grid.hubs) {
    if (hub.pop >= 250_000) {
      const dist = Math.hypot(cx - hub.x, cy - hub.y);
      const radius = hub.pop >= 1_500_000 ? urbanRadius * 1.45 : urbanRadius;
      if (dist <= radius) {
        return "urbano";
      }
    }
  }

  const uf = ufDom?.[hexIndex] ?? grid.uf;

  if (AMAZON_UFS.has(uf)) {
    return noise > 0.92 ? "agro" : "floresta";
  }

  if (uf === "MS") {
    if (cx < 470 && cy > 430) return "pantanal";
    return noise < 0.45 ? "agro" : "cerrado";
  }

  if (uf === "MT") {
    if (cx < 445 && cy > 405 && cy < 470) return "pantanal";
    if (cy < 290) return "floresta";
    return noise < 0.42 ? "agro" : "cerrado";
  }

  if (uf === "RS") {
    if (cy > 560 || (grid.uf === "RS" && cy > 340)) return "pampa";
    return noise < 0.55 ? "agro" : "mata_atlantica";
  }

  if (CAATINGA_UFS.has(uf)) {
    const isCoast = grid.uf === "BR" ? cx > 760 || (uf === "BA" && cx > 725) : cx > 660;
    if (isCoast && noise > 0.25) return "mata_atlantica";
    return noise > 0.88 ? "cerrado" : "caatinga";
  }

  if (CERRADO_UFS.has(uf)) {
    if (uf === "MA" && cx < 610 && cy < 210) return "floresta";
    return noise < 0.35 ? "agro" : "cerrado";
  }

  if (MATA_AGRO_UFS.has(uf)) {
    if (grid.uf === "SP") {
      if (cx > 590 && cy > 360) return "mata_atlantica";
      if (cx < 470 && cy < 320) return noise < 0.62 ? "agro" : "cerrado";
      return noise < 0.48 ? "agro" : noise < 0.78 ? "cerrado" : "mata_atlantica";
    }
    if (uf === "RJ" || uf === "ES" || uf === "SC") {
      return noise < 0.25 ? "agro" : "mata_atlantica";
    }
    if (uf === "PR") {
      return noise < 0.58 ? "agro" : "mata_atlantica";
    }
    return noise < 0.42 ? "cerrado" : noise < 0.76 ? "agro" : "mata_atlantica";
  }

  return "cerrado";
}

export function buildTerrainLens(
  grid: UfGridDataset,
  ufDom?: readonly string[],
): PositionalLensData {
  const values: number[] = new Array(grid.hex_count);
  for (let i = 0; i < grid.hex_count; i++) {
    const biome = classifyHexBiome(grid, i, ufDom);
    values[i] = BIOME_ORDER.indexOf(biome);
  }
  return {
    id: TERRAIN_LENS_META.id,
    unit: TERRAIN_LENS_META.unit,
    kind: "rate",
    total: null,
    min: 0,
    max: BIOME_ORDER.length - 1,
    breaks: [0, 1, 2, 3, 4, 5, 6],
    values,
  };
}

function traceHexPath(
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

function drawTreeCluster(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  r: number,
  style: BiomeStyle,
  rand: () => number,
  count: number,
): void {
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * r * 0.52;
    const tx = sx + Math.cos(angle) * dist;
    const ty = sy + Math.sin(angle) * dist;
    const cr = r * (0.19 + rand() * 0.13);

    ctx.fillStyle = style.shadow;
    ctx.beginPath();
    ctx.arc(tx + cr * 0.25, ty + cr * 0.28, cr, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = i % 2 === 0 ? style.accent : style.highlight;
    ctx.beginPath();
    ctx.arc(tx, ty, cr, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = style.detail;
    ctx.beginPath();
    ctx.arc(tx - cr * 0.28, ty - cr * 0.28, cr * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  lightColor: string,
  shadowColor: string,
): void {
  ctx.beginPath();
  ctx.moveTo(cx - w, cy + h * 0.45);
  ctx.quadraticCurveTo(cx - w * 0.2, cy - h, cx, cy - h * 0.65);
  ctx.lineTo(cx, cy + h * 0.45);
  ctx.closePath();
  ctx.fillStyle = lightColor;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.65);
  ctx.quadraticCurveTo(cx + w * 0.35, cy - h * 0.75, cx + w, cy + h * 0.45);
  ctx.lineTo(cx, cy + h * 0.45);
  ctx.closePath();
  ctx.fillStyle = shadowColor;
  ctx.fill();
}

export function drawHexTerrain(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  offsets: readonly (readonly [number, number])[],
  biome: BiomeType,
  seed: number,
  lod: LodTier,
): void {
  const style = BIOME_STYLES[biome];
  const rand = mulberry32(seed);
  const r = Math.max(3, 10 * scale);

  ctx.save();
  traceHexPath(ctx, sx, sy, scale * 1.018, offsets);

  const grad = ctx.createLinearGradient(sx - r, sy - r, sx + r, sy + r);
  grad.addColorStop(0, style.highlight);
  grad.addColorStop(0.52, style.base);
  grad.addColorStop(1, style.shadow);
  ctx.fillStyle = grad;
  ctx.fill();

  if (r >= 5.5) {
    ctx.clip();

    const hasHill =
      (biome === "mata_atlantica" && rand() > 0.55) ||
      (biome === "cerrado" && rand() > 0.78) ||
      (biome === "caatinga" && rand() > 0.8);

    if (hasHill && lod >= 1) {
      drawHill(
        ctx,
        sx + (rand() - 0.5) * r * 0.3,
        sy + r * 0.12,
        r * 0.48,
        r * 0.36,
        style.highlight,
        style.shadow,
      );
    }

    if (biome === "floresta") {
      const count = lod === 0 ? 2 : lod === 1 ? 4 : lod === 2 ? 6 : 8;
      drawTreeCluster(ctx, sx, sy, r, style, rand, count);
    } else if (biome === "mata_atlantica") {
      const count = lod === 0 ? 2 : lod === 1 ? 3 : 5;
      drawTreeCluster(ctx, sx, sy, r, style, rand, count);
    } else if (biome === "cerrado") {
      const tufts = lod === 0 ? 2 : lod === 1 ? 3 : 5;
      ctx.strokeStyle = style.detail;
      ctx.lineWidth = Math.max(0.7, r * 0.06);
      for (let i = 0; i < tufts; i++) {
        const gx = sx + (rand() - 0.5) * r * 1.1;
        const gy = sy + (rand() - 0.5) * r * 0.9;
        ctx.beginPath();
        ctx.moveTo(gx - r * 0.1, gy);
        ctx.lineTo(gx - r * 0.05, gy - r * 0.14);
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + r * 0.06, gy - r * 0.16);
        ctx.stroke();
      }
      if (lod >= 1) {
        drawTreeCluster(ctx, sx, sy, r * 0.82, style, rand, lod >= 2 ? 2 : 1);
      }
    } else if (biome === "caatinga") {
      const ridges = lod === 0 ? 1 : 3;
      ctx.strokeStyle = style.detail;
      ctx.lineWidth = Math.max(0.7, r * 0.065);
      for (let i = 0; i < ridges; i++) {
        const rx = sx + (rand() - 0.5) * r * 0.85;
        const ry = sy + (rand() - 0.5) * r * 0.85;
        ctx.beginPath();
        ctx.moveTo(rx - r * 0.24, ry);
        ctx.quadraticCurveTo(rx, ry - r * 0.1, rx + r * 0.24, ry + r * 0.04);
        ctx.stroke();
      }
      if (lod >= 1) {
        ctx.fillStyle = style.accent;
        const scrubCount = lod >= 2 ? 3 : 2;
        for (let i = 0; i < scrubCount; i++) {
          const cx = sx + (rand() - 0.5) * r * 0.95;
          const cy = sy + (rand() - 0.5) * r * 0.85;
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.09, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (biome === "pantanal") {
      const pools = lod === 0 ? 1 : lod === 1 ? 2 : 3;
      for (let i = 0; i < pools; i++) {
        const px = sx + (rand() - 0.5) * r * 0.75;
        const py = sy + (rand() - 0.5) * r * 0.65;
        ctx.fillStyle = style.accent;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 0.28, r * 0.14, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = style.detail;
        ctx.beginPath();
        ctx.ellipse(px - r * 0.05, py - r * 0.03, r * 0.12, r * 0.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome === "pampa") {
      ctx.strokeStyle = style.detail;
      ctx.lineWidth = Math.max(0.65, r * 0.06);
      const strokes = lod === 0 ? 2 : 4;
      for (let i = 0; i < strokes; i++) {
        const px = sx + (rand() - 0.5) * r * 0.9;
        const py = sy + (rand() - 0.5) * r * 0.8;
        ctx.beginPath();
        ctx.moveTo(px - r * 0.22, py);
        ctx.quadraticCurveTo(px, py - r * 0.08, px + r * 0.22, py);
        ctx.stroke();
      }
    } else if (biome === "agro") {
      const rows = lod === 0 ? 3 : lod === 1 ? 4 : 6;
      const spacing = (r * 1.35) / rows;
      ctx.lineWidth = Math.max(0.8, spacing * 0.42);
      for (let i = 0; i < rows; i++) {
        const yOff = -r * 0.62 + i * spacing;
        ctx.strokeStyle = i % 2 === 0 ? style.accent : style.detail;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.85, sy + yOff);
        ctx.lineTo(sx + r * 0.85, sy + yOff + r * 0.12);
        ctx.stroke();
      }
    } else if (biome === "urbano") {
      const blocks = lod === 0 ? 3 : lod === 1 ? 5 : 8;
      for (let i = 0; i < blocks; i++) {
        const bx = sx + (rand() - 0.5) * r * 0.95;
        const by = sy + (rand() - 0.5) * r * 0.85;
        const bw = r * (0.14 + rand() * 0.12);
        const bh = r * (0.14 + rand() * 0.16);
        ctx.fillStyle = style.shadow;
        ctx.fillRect(bx + 1, by + 1, bw, bh);
        ctx.fillStyle = i % 3 === 0 ? style.detail : style.highlight;
        ctx.fillRect(bx, by, bw, bh);
      }
    }
  }

  ctx.restore();
}
