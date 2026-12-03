import { describe, expect, it } from "vitest";
import { getPaletteColors, type CityHub, type LensMetadata, type PositionalLensData, type UfGridDataset } from "./data";
import { composeSocialPng } from "./export/socialPng";
import { formatBannerPrimaryValue } from "./renderer";

describe("PR 43: Perceptual ramps, dynamic lens banner, and PNG legend", () => {
  it("unrest palette progresses monotonically to intense red without pale pink", () => {
    for (const mode of ["civ", "atlas"] as const) {
      const colors = getPaletteColors("unrest", mode);
      expect(colors).toHaveLength(5);
      expect(colors[4]).toBe("#dc2626");
      expect(colors).not.toContain("#ffd6d6");
      expect(colors).not.toContain("#fecaca");
    }
  });

  it("formatBannerPrimaryValue shows active lens value on thematic lenses and population on terrain/cidadaos", () => {
    const hub: CityHub = {
      cd_mun: "5103403",
      nome: "Cuiabá",
      x: 420,
      y: 310,
      pop: 650912,
      pib_mil: 29700000,
    };
    const grid = {
      uf: "MT",
      resolution: 5,
      hex_count: 1,
      mun_count: 1,
      total_area_km2: 3266,
      hex_offsets: [[0, 0]],
      yields: { pop: 650912, pib_mil: 29700000, vab_ind_mil: 0, vab_agro_mil: 0, vab_serv_mil: 0, vab_adm_mil: 0 },
      hubs: [hub],
      municipios: ["Cuiabá"],
      h3: ["h1"],
      cx: [420],
      cy: [310],
      area_km2: [3266],
      mun_idx: [[0]],
      mode: "cartogram-1to1",
      cd_muns: ["5103403"],
    } as unknown as UfGridDataset;

    const ouroMeta = { id: "ouro", unit: "R$/hab" } as LensMetadata;
    const ouroData = { values: [45700] } as unknown as PositionalLensData;
    expect(formatBannerPrimaryValue(hub, grid, ouroMeta, ouroData)).toBe("R$ 45,7k");

    const terrainMeta = { id: "terreno", unit: "bioma" } as LensMetadata;
    expect(formatBannerPrimaryValue(hub, grid, terrainMeta, ouroData)).toBe("650,9k");
  });

  it("composeSocialPng draws legend stops and direction badge inside exported PNG", () => {
    const drawnTexts: string[] = [];
    const mockCtx = {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textAlign: "left",
      fillRect: () => {},
      strokeRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      drawImage: () => {},
      fillText: (txt: string) => drawnTexts.push(txt),
    } as unknown as CanvasRenderingContext2D;

    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => mockCtx,
    } as unknown as HTMLCanvasElement;

    const srcCanvas = { width: 800, height: 600 } as unknown as HTMLCanvasElement;

    composeSocialPng(
      srcCanvas,
      {
        scopeLabel: "Mato Grosso · 1 Hex = 1 Município",
        lensCivName: "Ouro",
        lensBrName: "PIB per capita",
        sourceLabel: "IBGE",
        anoRef: 2021,
        directionLabel: "▲ Maior é melhor",
        legendStops: [
          { label: "R$ 15,5k – R$ 28,0k", color: "#293845" },
          { label: "R$ 45,7k – R$ 377,3k", color: "#ffe066" },
        ],
      },
      () => mockCanvas,
    );

    expect(drawnTexts).toContain("▲ Maior é melhor");
    expect(drawnTexts).toContain("R$ 15,5k – R$ 28,0k");
    expect(drawnTexts).toContain("R$ 45,7k – R$ 377,3k");
  });
});
