// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderBrMunView } from "./city-view/arranjoView";
import { formatPtBrCompact, type ExplorerRow, type LensMetadata, type PositionalLensData, type UfGridDataset } from "./data";
import { formatBannerPrimaryValue } from "./renderer";

describe("PR 53 — Poteto Endgame Property Tests", () => {
  it("propriedade: formatPtBrCompact(n, 'anos') nunca emite ',0' para inteiros 0..100", () => {
    for (let n = 0; n <= 100; n++) {
      const out = formatPtBrCompact(n, "anos");
      expect(out).toBe(`${n} anos`);
      expect(out).not.toContain(",0");
    }
  });

  it("propriedade: cache O(1) de formatBannerPrimaryValue é determinístico e diferencia 2010 de 2022", () => {
    const grid = {
      uf: "SP",
      resolution: 5,
      mode: "cartogram-1to1",
      hex_count: 2,
      mun_count: 2,
      total_area_km2: 100,
      hex_offsets: [[0, 0]],
      yields: { pop: 44_411_238, pib_mil: 1, vab_ind_mil: 1, vab_agro_mil: 1 },
      hubs: [
        { cd_mun: "3550308", nome: "São Paulo", x: 10, y: 10, pop: 11_451_999, capital: true },
        { cd_mun: "3509502", nome: "Campinas", x: 20, y: 20, pop: 1_139_047, capital: false },
      ],
      cd_muns: ["3550308", "3509502"],
      municipios: ["São Paulo", "Campinas"],
      h3: ["a", "b"],
      cx: [10, 20],
      cy: [10, 20],
      area_km2: [50, 50],
      mun_idx: [[0], [1]],
    } as unknown as UfGridDataset;

    const meta2010: LensMetadata = {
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
    const meta2022: LensMetadata = { ...meta2010, ano_ref: 2022 };
    const lens2010: PositionalLensData = {
      id: "populacao",
      kind: "sum",
      unit: "hab",
      total: 12_000_000,
      min: 1_000_000,
      max: 11_000_000,
      breaks: [1_000_000, 3_000_000, 6_000_000, 11_000_000],
      values: [11_000_000, 1_000_000],
    };

    for (const hub of grid.hubs) {
      const a = formatBannerPrimaryValue(hub, grid, meta2010, lens2010);
      const b = formatBannerPrimaryValue(hub, grid, meta2010, lens2010);
      const c2022 = formatBannerPrimaryValue(hub, grid, meta2022, lens2010);
      expect(a).toBe(b);
      expect(a).not.toBe(c2022);
    }
  });

  it("propriedade: municípios com pop < 5000 exibem '(base pequena)' em Mort. Infantil", () => {
    const bora: ExplorerRow = {
      cd_mun: "3507209",
      nome: "Borá",
      uf: "SP",
      regiao: "Sudeste",
      hex_idx: 0,
      x: 0,
      y: 0,
      pop: 907,
      area_km2: 118.9,
      densidade_hab_km2: 7.6,
      pib_mil: 50_000,
      pib_pc: 55_000,
      vinculos: 200,
      mat_superior: null,
      ideb_medio: 6.0,
      leitos: 0,
      idhm: 0.746,
      gini: 0.42,
      participacao_pct: 80,
      homicidio_100k: 0,
      roubo_100k: 0,
      baixa_populacao: true,
      saneamento_pct: 90,
      bf_familias: 50,
      receita_pc: 9000,
      autonomia_fiscal_pct: 30,
      banda_larga_dens: 20,
      banda_larga_acessos: 180,
      focos_calor: 0,
      mortalidade_infantil: 250.0,
      agua_rede_pct: 95,
      aerodromos_publicos: 0,
      caged_admissoes_12m: 50,
      caged_saldo_12m: 5,
      ciencia_tec_pc: null,
    };
    const container = document.createElement("div");
    renderBrMunView(container, bora, null, () => undefined, () => undefined, []);
    expect(container.textContent).toContain("250,0 por mil (base pequena)");
  });
});
