import type { VisualMode } from "../data";

export type CityTier = 0 | 1 | 2 | 3;
export type ResourceKind = "usina" | "porto" | "hospital" | "maravilha";

export function hubTierForPopulation(pop: number): CityTier {
  if (pop >= 1_500_000) return 3;
  if (pop >= 400_000) return 2;
  if (pop >= 100_000) return 1;
  return 0;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawCitySprite(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tier: CityTier,
  isCapital: boolean,
  scale: number,
): void {
  const s = Math.max(0.75, Math.min(2.1, scale));
  ctx.save();

  const baseR = (4.5 + tier * 1.4) * s;
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2 * s, baseR * 1.15, baseR * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  if (tier >= 2) {
    ctx.strokeStyle = "#d4a226";
    ctx.lineWidth = Math.max(1, 1.1 * s);
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1.2 * s, baseR, baseR * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const buildings: readonly (readonly [number, number, number])[] =
    tier === 3
      ? [
          [-5.2, 3.0, 6.2],
          [-2.8, 3.4, 9.6],
          [0.0, 3.8, 12.2],
          [3.1, 3.2, 8.4],
          [5.4, 2.8, 5.6],
        ]
      : tier === 2
        ? [
            [-3.8, 2.8, 5.5],
            [-1.2, 3.2, 9.0],
            [1.6, 3.0, 7.2],
            [4.0, 2.5, 4.8],
          ]
        : tier === 1
          ? [
              [-2.8, 2.6, 5.2],
              [0.0, 3.0, 7.2],
              [2.6, 2.4, 4.6],
            ]
          : [
              [-1.8, 2.5, 4.4],
              [1.2, 2.5, 5.4],
            ];

  for (const [ox, bw, bh] of buildings) {
    const x = sx + ox * s - (bw * s) / 2;
    const y = sy + 1.5 * s - bh * s;
    const w = bw * s;
    const h = bh * s;

    ctx.fillStyle = "#334155";
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(x, y, w * 0.55, h);

    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, y, w, Math.max(1.2, 1.3 * s));

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x, y, w, h);
  }

  if (isCapital) {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1;
    drawStar(ctx, sx, sy - (6.5 + tier * 2.1) * s, 4.2 * s, 1.8 * s);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawCityBanner(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  nome: string,
  popLabel: string,
  pibLabel: string | null,
  isCapital: boolean,
  mode: VisualMode,
  showYieldBadge: boolean,
): void {
  ctx.save();
  ctx.font = "600 11px system-ui, -apple-system, sans-serif";

  const displayName = isCapital && mode === "civ" ? `★ ${nome}` : nome;
  const popW = ctx.measureText(popLabel).width + 12;
  const nameW = ctx.measureText(displayName).width + 14;
  const yieldText = showYieldBadge && pibLabel ? pibLabel : "";
  const yieldW = yieldText ? ctx.measureText(yieldText).width + 10 : 0;
  const totalW = popW + nameW + yieldW;
  const rx = bx - totalW / 2;
  const ry = by - 26;
  const rh = 19;

  if (mode === "civ") {
    ctx.fillStyle = "rgba(10, 16, 26, 0.92)";
    ctx.strokeStyle = isCapital ? "#facc15" : "#d4a226";
    ctx.lineWidth = isCapital ? 1.4 : 1.05;
    ctx.fillRect(rx, ry, totalW, rh);
    ctx.strokeRect(rx, ry, totalW, rh);

    const badgeGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    badgeGrad.addColorStop(0, "#f3c94b");
    badgeGrad.addColorStop(1, "#b8861b");
    ctx.fillStyle = badgeGrad;
    ctx.fillRect(rx, ry, popW, rh);

    ctx.fillStyle = "#111827";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(popLabel, rx + popW / 2, ry + rh / 2 + 0.5);

    ctx.fillStyle = "#f8fafc";
    ctx.fillText(displayName, rx + popW + nameW / 2, ry + rh / 2 + 0.5);

    if (yieldText) {
      ctx.fillStyle = "rgba(212, 162, 38, 0.16)";
      ctx.fillRect(rx + popW + nameW, ry + 1, yieldW - 1, rh - 2);
      ctx.fillStyle = "#fde047";
      ctx.fillText(yieldText, rx + popW + nameW + yieldW / 2, ry + rh / 2 + 0.5);
    }
  } else {
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    ctx.fillRect(rx, ry, popW + nameW, rh);
    ctx.strokeRect(rx, ry, popW + nameW, rh);

    ctx.fillStyle = "#0284c7";
    ctx.fillRect(rx, ry, popW, rh);

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(popLabel, rx + popW / 2, ry + rh / 2 + 0.5);
    ctx.fillText(nome, rx + popW + nameW / 2, ry + rh / 2 + 0.5);
  }

  ctx.restore();
}

export function drawResourceSprite(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  kind: ResourceKind,
  radiusScale = 1,
): void {
  const r = Math.max(4.5, Math.min(9.5, 6.2 * radiusScale));
  ctx.save();

  ctx.beginPath();
  ctx.arc(sx, sy, r + 1.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(9, 15, 25, 0.88)";
  ctx.fill();

  const fillMap: Record<ResourceKind, string> = {
    usina: "#d97706",
    porto: "#0891b2",
    hospital: "#be123c",
    maravilha: "#ca8a04",
  };
  const strokeMap: Record<ResourceKind, string> = {
    usina: "#fde047",
    porto: "#67e8f9",
    hospital: "#fda4af",
    maravilha: "#fef08a",
  };

  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fillStyle = fillMap[kind];
  ctx.fill();
  ctx.strokeStyle = strokeMap[kind];
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(1.1, r * 0.2);

  if (kind === "usina") {
    ctx.beginPath();
    ctx.moveTo(sx + r * 0.12, sy - r * 0.58);
    ctx.lineTo(sx - r * 0.34, sy + r * 0.05);
    ctx.lineTo(sx + r * 0.02, sy + r * 0.05);
    ctx.lineTo(sx - r * 0.12, sy + r * 0.58);
    ctx.lineTo(sx + r * 0.36, sy - r * 0.06);
    ctx.lineTo(sx, sy - r * 0.06);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "porto") {
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 0.45);
    ctx.lineTo(sx, sy + r * 0.42);
    ctx.moveTo(sx - r * 0.32, sy - r * 0.15);
    ctx.lineTo(sx + r * 0.32, sy - r * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy + r * 0.1, r * 0.36, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (kind === "hospital") {
    const t = r * 0.22;
    const l = r * 0.52;
    ctx.fillRect(sx - t, sy - l, t * 2, l * 2);
    ctx.fillRect(sx - l, sy - t, l * 2, t * 2);
  } else {
    drawStar(ctx, sx, sy, r * 0.58, r * 0.26);
    ctx.fill();
  }

  ctx.restore();
}
