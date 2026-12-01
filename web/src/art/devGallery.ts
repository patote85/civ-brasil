import { hexSeed } from "./prng";
import {
  drawCityBanner,
  drawCitySprite,
  drawResourceSprite,
  type CityTier,
  type ResourceKind,
} from "./sprites";
import { BIOME_ORDER, BIOME_STYLES, drawHexTerrain, type LodTier } from "./terrain";

const HEX_OFFSETS: readonly (readonly [number, number])[] = [
  [0, -10],
  [8.66, -5],
  [8.66, 5],
  [0, 10],
  [-8.66, 5],
  [-8.66, -5],
];

function renderGallery(): void {
  const canvas = document.getElementById("art-gallery");
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#081928";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#f8d86c";
  ctx.font = "700 18px Georgia, serif";
  ctx.fillText("civ-brasil · Galeria Procedural 4X (Biomas × LOD, Cidades e Recursos)", 24, 34);

  const lods: readonly LodTier[] = [0, 1, 2, 3];
  const scales = [1.4, 2.0, 2.8, 3.6];

  BIOME_ORDER.forEach((biome, row) => {
    const y = 84 + row * 74;
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText(BIOME_STYLES[biome].label, 24, y + 4);

    lods.forEach((lod, col) => {
      const x = 230 + col * 110;
      drawHexTerrain(ctx, x, y, scales[col] ?? 2.2, HEX_OFFSETS, biome, hexSeed(`${biome}-${col}`), lod);
    });
  });

  const rightX = 700;
  ctx.fillStyle = "#f8d86c";
  ctx.font = "700 15px Georgia, serif";
  ctx.fillText("Cidades & Banners (Portes 0–3)", rightX, 82);

  const citySpecs: readonly [CityTier, string, string, string, boolean][] = [
    [0, "Vila Interior", "38k", "R$ 1,2 bi", false],
    [1, "Ribeirão Preto", "698k", "R$ 42 bi", false],
    [2, "Campinas", "1,1M", "R$ 76 bi", false],
    [3, "São Paulo", "11,5M", "R$ 829 bi", true],
  ];
  citySpecs.forEach(([tier, nome, pop, pib, isCap], idx) => {
    const y = 140 + idx * 82;
    drawHexTerrain(ctx, rightX + 90, y, 2.8, HEX_OFFSETS, "urbano", hexSeed(nome), 2);
    drawCitySprite(ctx, rightX + 90, y, tier, isCap, 1.35);
    drawCityBanner(ctx, rightX + 90, y - 6, nome, pop, pib, isCap, "civ", tier >= 2);
  });

  ctx.fillStyle = "#f8d86c";
  ctx.font = "700 15px Georgia, serif";
  ctx.fillText("Recursos & Maravilhas", rightX, 490);

  const resources: readonly [ResourceKind, string][] = [
    ["usina", "Usina (ANEEL)"],
    ["porto", "Porto (ANTAQ)"],
    ["hospital", "Hospital (CNES)"],
    ["maravilha", "Maravilha (ICMBio)"],
  ];
  resources.forEach(([kind, label], idx) => {
    const x = rightX + 36 + (idx % 2) * 190;
    const y = 532 + Math.floor(idx / 2) * 58;
    drawResourceSprite(ctx, x, y, kind, 1.4);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText(label, x + 20, y + 4);
  });
}

renderGallery();
