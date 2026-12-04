// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { formatPtBrCompact, type LensMetadata, type PositionalLensData, type UfGridDataset } from "./data";
import { formatBannerPrimaryValue } from "./renderer";
import { renderYieldsBar } from "./ui";

describe("PR 52 — Turno 2010 em banners/totais, idade sem ,0", () => {
  it("formata idade mediana inteira sem ,0 e mantém decimais quando não inteira", () => {
    expect(formatPtBrCompact(37.0, "anos")).toBe("37 anos");
    expect(formatPtBrCompact(35.8, "anos")).toBe("35,8 anos");
  });

  it("atualiza formatBannerPrimaryValue e renderYieldsBar para população de 2010", () => {
    const grid = {
      uf: "BR",
      resolution: 3,
      mode: "h3",
      hex_count: 1,
      mun_count: 1,
      total_area_km2: 100,
      hex_offsets: [[0, 0]],
      yields: { pop: 203_080_756, pib_mil: 1, vab_ind_mil: 1, vab_agro_mil: 1 },
      hubs: [{ cd_mun: "3550308", nome: "SP", x: 0, y: 0, pop: 44_411_238, capital: true }],
      municipios: ["SP"],
      h3: ["83a800fffffffff"],
      cx: [0],
      cy: [0],
      area_km2: [100],
      mun_idx: [[0]],
    } as unknown as UfGridDataset;

    const meta: LensMetadata = {
      id: "populacao",
      civ_name: "Cidadãos",
      br_name: "População",
      source_id: "ibge",
      source_label: "IBGE",
      ano_ref: 2010,
      kind: "sum",
      unit: "hab",
      scale: "quantile",
      palette: "pop",
      note: "",
    };
    const lens: PositionalLensData = {
      id: "populacao",
      kind: "sum",
      unit: "hab",
      total: 185_000_000,
      min: 185_000_000,
      max: 185_000_000,
      breaks: [185_000_000, 185_000_000, 185_000_000, 185_000_000],
      values: [185_000_000],
    };

    const spHub = grid.hubs[0];
    expect(spHub).toBeDefined();
    if (spHub) {
      const banner2010 = formatBannerPrimaryValue(spHub, grid, meta, lens);
      expect(banner2010).not.toContain("44,41M");
    }

    const yieldsEl = document.createElement("div");
    renderYieldsBar(yieldsEl, grid, 185_000_000);
    expect(yieldsEl.textContent).toContain("185,00M");
    expect(yieldsEl.textContent).not.toContain("203,08M");
  });
});
