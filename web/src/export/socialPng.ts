import type { PaletteStop } from "../data";

export interface SocialPngMeta {
  readonly scopeLabel: string;
  readonly lensCivName: string;
  readonly lensBrName: string;
  readonly sourceLabel: string;
  readonly anoRef: number;
  readonly legendStops?: readonly PaletteStop[];
  readonly directionLabel?: string;
}

export function composeSocialPng(
  sourceCanvas: HTMLCanvasElement,
  meta: SocialPngMeta,
  createCanvas: () => HTMLCanvasElement = () => document.createElement("canvas"),
): HTMLCanvasElement {
  const W = 1600;
  const H = 900;
  const HEADER_H = 74;
  const FOOTER_H = 54;

  const out = createCanvas();
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d");
  if (!ctx) return out;

  // Background
  ctx.fillStyle = "#0a1019";
  ctx.fillRect(0, 0, W, H);

  // Map area
  const mapTop = HEADER_H;
  const mapH = H - HEADER_H - FOOTER_H;
  const srcW = Math.max(1, sourceCanvas.width);
  const srcH = Math.max(1, sourceCanvas.height);
  const scale = Math.min(W / srcW, mapH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const dx = (W - drawW) / 2;
  const dy = mapTop + (mapH - drawH) / 2;
  ctx.drawImage(sourceCanvas, dx, dy, drawW, drawH);

  // Legend overlay inside PNG
  if (meta.legendStops && meta.legendStops.length > 0) {
    const stops = meta.legendStops.slice(0, 8);
    const hasDir = Boolean(meta.directionLabel);
    const boxW = 320;
    const rowH = 24;
    const boxH = 38 + (hasDir ? 20 : 0) + stops.length * rowH + 12;
    const bx = 24;
    const by = H - FOOTER_H - boxH - 18;

    ctx.fillStyle = "rgba(10, 16, 25, 0.90)";
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = "#263b54";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.textAlign = "left";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${meta.lensCivName} · ${meta.lensBrName}`, bx + 14, by + 24);

    let y = by + 44;
    if (meta.directionLabel) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 12px system-ui, -apple-system, sans-serif";
      ctx.fillText(meta.directionLabel, bx + 14, y);
      y += 20;
    }

    for (const stop of stops) {
      ctx.fillStyle = stop.color;
      ctx.fillRect(bx + 14, y - 12, 14, 14);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(stop.label, bx + 36, y);
      y += rowH;
    }
  }

  // Editorial Header
  ctx.fillStyle = "#0f1826";
  ctx.fillRect(0, 0, W, HEADER_H);
  ctx.strokeStyle = "#263b54";
  ctx.beginPath();
  ctx.moveTo(0, HEADER_H);
  ctx.lineTo(W, HEADER_H);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#f6e05e";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText("civ-brasil", 28, 34);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "500 16px system-ui, -apple-system, sans-serif";
  ctx.fillText(meta.scopeLabel, 28, 58);

  ctx.textAlign = "right";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 20px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${meta.lensCivName} · ${meta.lensBrName}`, W - 28, 45);

  // Editorial Footer
  ctx.fillStyle = "#0f1826";
  ctx.fillRect(0, H - FOOTER_H, W, FOOTER_H);
  ctx.strokeStyle = "#263b54";
  ctx.beginPath();
  ctx.moveTo(0, H - FOOTER_H);
  ctx.lineTo(W, H - FOOTER_H);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Fonte: ${meta.sourceLabel} (${meta.anoRef})`, 28, H - 21);

  ctx.textAlign = "right";
  ctx.fillStyle = "#f6e05e";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("civ-brasil.vercel.app", W - 28, H - 21);

  return out;
}

export interface CityCardMeta {
  readonly nome: string;
  readonly uf: string;
  readonly pop: number;
  readonly pibMil: number;
  readonly pibPc: number | null;
  readonly axes: readonly { readonly label: string; readonly score: number }[];
}

export function composeCityCardPng(
  meta: CityCardMeta,
  createCanvas: () => HTMLCanvasElement = () => document.createElement("canvas"),
): HTMLCanvasElement {
  const W = 1200;
  const H = 630;
  const out = createCanvas();
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d");
  if (!ctx) return out;

  ctx.fillStyle = "#08111b";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "#e5b94c";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  ctx.strokeStyle = "#1b2d44";
  ctx.lineWidth = 1;
  ctx.strokeRect(30, 30, W - 60, H - 60);

  ctx.textAlign = "left";
  ctx.fillStyle = "#e5b94c";
  ctx.font = "600 20px 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
  ctx.fillText("Retrato municipal · civ-brasil", 60, 76);

  ctx.fillStyle = "#f1f5f9";
  ctx.font = "700 48px 'Fraunces', Georgia, serif";
  ctx.fillText(`${meta.nome} (${meta.uf})`, 60, 136);

  ctx.fillStyle = "#b6c4d6";
  ctx.font = "500 22px 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
  const pibBi = (meta.pibMil / 1e6).toFixed(2).replace(".", ",");
  const pibPcStr = meta.pibPc != null ? `R$ ${Math.round(meta.pibPc).toLocaleString("pt-BR")}` : "—";
  ctx.fillText(
    `População: ${meta.pop.toLocaleString("pt-BR")} hab · PIB: R$ ${pibBi} bi · PIB/hab: ${pibPcStr}`,
    60,
    182,
  );

  let y = 252;
  for (const ax of meta.axes.slice(0, 5)) {
    const clamped = Math.min(100, Math.max(0, ax.score));
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 20px 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(ax.label, 60, y);

    ctx.fillStyle = "#142234";
    ctx.fillRect(240, y - 17, 760, 20);
    ctx.fillStyle = clamped >= 70 ? "#34d399" : clamped >= 40 ? "#e5b94c" : "#f87171";
    ctx.fillRect(240, y - 17, Math.max(12, (760 * clamped) / 100), 20);
    ctx.fillStyle = "rgba(241, 245, 249, 0.45)";
    ctx.fillRect(240 + 380 - 1, y - 20, 2, 26);

    ctx.fillStyle = "#f1f5f9";
    ctx.textAlign = "right";
    ctx.fillText(`${ax.score}/100`, 1090, y);
    y += 58;
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#9db0c7";
  ctx.font = "500 17px 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
  ctx.fillText("civ-brasil.vercel.app · Dados Públicos Oficiais (IBGE, INEP, CNES, RAIS, TSE)", 60, H - 52);
  return out;
}
