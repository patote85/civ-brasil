import type { UfGridDataset, VisualMode } from "../data";

export interface EdgeSegment {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface HexTopology {
  readonly coastEdges: readonly EdgeSegment[];
  readonly stateBorderEdges: readonly EdgeSegment[];
}

export type WorldToScreenFn = (wx: number, wy: number) => [number, number, number];

function estimateHexRadius(offsets: readonly (readonly [number, number])[]): number {
  let sum = 0;
  let count = 0;
  for (const pair of offsets) {
    if (!pair) continue;
    sum += Math.hypot(pair[0], pair[1]);
    count++;
  }
  return count > 0 ? sum / count : 10;
}

export function computeHexTopology(
  grid: UfGridDataset,
  ufDom?: readonly string[],
): HexTopology {
  const offsets = grid.hex_offsets;
  const nVerts = offsets.length;
  if (nVerts < 3 || grid.hex_count === 0) {
    return { coastEdges: [], stateBorderEdges: [] };
  }

  const radius = estimateHexRadius(offsets);
  const maxNeighborDist = radius * 2.25;
  const cellSize = maxNeighborDist;

  const buckets = new Map<string, number[]>();
  for (let i = 0; i < grid.hex_count; i++) {
    const cx = grid.cx[i];
    const cy = grid.cy[i];
    if (cx === undefined || cy === undefined) continue;
    const gx = Math.floor(cx / cellSize);
    const gy = Math.floor(cy / cellSize);
    const key = `${gx}:${gy}`;
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }

  const coastEdges: EdgeSegment[] = [];
  const stateBorderEdges: EdgeSegment[] = [];

  for (let i = 0; i < grid.hex_count; i++) {
    const cx = grid.cx[i];
    const cy = grid.cy[i];
    if (cx === undefined || cy === undefined) continue;
    const ufI = ufDom?.[i] ?? grid.uf;
    const gx = Math.floor(cx / cellSize);
    const gy = Math.floor(cy / cellSize);

    const neighbors: { idx: number; dx: number; dy: number; dist: number }[] = [];
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const list = buckets.get(`${gx + ox}:${gy + oy}`);
        if (!list) continue;
        for (const j of list) {
          if (j === i) continue;
          const nx = grid.cx[j];
          const ny = grid.cy[j];
          if (nx === undefined || ny === undefined) continue;
          const dx = nx - cx;
          const dy = ny - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.1 && dist <= maxNeighborDist) {
            neighbors.push({ idx: j, dx: dx / dist, dy: dy / dist, dist });
          }
        }
      }
    }

    for (let k = 0; k < nVerts; k++) {
      const p0 = offsets[k];
      const p1 = offsets[(k + 1) % nVerts];
      if (!p0 || !p1) continue;

      const mx = (p0[0] + p1[0]) * 0.5;
      const my = (p0[1] + p1[1]) * 0.5;
      const mLen = Math.hypot(mx, my);
      if (mLen < 1e-6) continue;
      const enx = mx / mLen;
      const eny = my / mLen;

      let bestNeighbor = -1;
      let bestDot = 0.72;
      for (const nb of neighbors) {
        const dot = nb.dx * enx + nb.dy * eny;
        if (dot > bestDot) {
          bestDot = dot;
          bestNeighbor = nb.idx;
        }
      }

      const seg: EdgeSegment = {
        x0: cx + p0[0],
        y0: cy + p0[1],
        x1: cx + p1[0],
        y1: cy + p1[1],
      };

      if (bestNeighbor < 0) {
        coastEdges.push(seg);
      } else {
        const ufJ = ufDom?.[bestNeighbor] ?? grid.uf;
        if (ufI !== ufJ && i < bestNeighbor) {
          stateBorderEdges.push(seg);
        }
      }
    }
  }

  return { coastEdges, stateBorderEdges };
}

export function drawOceanBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  worldToScreen: WorldToScreenFn,
  mode: VisualMode,
): void {
  if (mode === "civ") {
    const grad = ctx.createRadialGradient(
      w * 0.52,
      h * 0.48,
      30,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.82,
    );
    grad.addColorStop(0, "#173852");
    grad.addColorStop(0.55, "#0e263b");
    grad.addColorStop(1, "#071522");
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = "#0a1019";
  }
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle =
    mode === "civ" ? "rgba(186, 224, 248, 0.08)" : "rgba(148, 184, 218, 0.06)";
  ctx.lineWidth = 1;
  if (mode === "civ") {
    ctx.setLineDash([4, 6]);
  }
  for (let gx = 0; gx <= 1000; gx += 125) {
    const [sx] = worldToScreen(gx, 0);
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy <= 700; gy += 125) {
    const [, sy] = worldToScreen(0, gy);
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(w, sy);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCoastHalo(
  ctx: CanvasRenderingContext2D,
  coastEdges: readonly EdgeSegment[],
  worldToScreen: WorldToScreenFn,
): void {
  if (coastEdges.length === 0) return;
  const [, , scale] = worldToScreen(0, 0);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  for (const e of coastEdges) {
    const [sx0, sy0] = worldToScreen(e.x0, e.y0);
    const [sx1, sy1] = worldToScreen(e.x1, e.y1);
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
  }

  ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
  ctx.lineWidth = Math.max(4.5, 5.2 * scale);
  ctx.stroke();

  ctx.strokeStyle = "rgba(125, 211, 252, 0.36)";
  ctx.lineWidth = Math.max(2.0, 2.2 * scale);
  ctx.stroke();

  ctx.strokeStyle = "rgba(226, 212, 168, 0.55)";
  ctx.lineWidth = Math.max(0.9, 1.0 * scale);
  ctx.stroke();

  ctx.restore();
}

export function drawStateBorders(
  ctx: CanvasRenderingContext2D,
  borderEdges: readonly EdgeSegment[],
  worldToScreen: WorldToScreenFn,
): void {
  if (borderEdges.length === 0) return;
  const [, , scale] = worldToScreen(0, 0);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  for (const e of borderEdges) {
    const [sx0, sy0] = worldToScreen(e.x0, e.y0);
    const [sx1, sy1] = worldToScreen(e.x1, e.y1);
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
  }

  ctx.strokeStyle = "rgba(15, 23, 42, 0.78)";
  ctx.lineWidth = Math.max(2.6, 2.4 * scale);
  ctx.stroke();

  ctx.strokeStyle = "rgba(244, 208, 98, 0.85)";
  ctx.lineWidth = Math.max(1.2, 1.1 * scale);
  ctx.stroke();

  ctx.restore();
}
