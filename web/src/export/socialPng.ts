export interface SocialPngMeta {
  readonly scopeLabel: string;
  readonly lensCivName: string;
  readonly lensBrName: string;
  readonly sourceLabel: string;
  readonly anoRef: number;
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
