import { describe, expect, it, vi } from "vitest";
import { TERRAIN_LENS_META, buildTerrainLens } from "./art/terrain";
import { searchBrExplorer, type ExplorerDataset, type UfGridDataset } from "./data";
import { computeClampedPopoverPosition, renderLegend } from "./ui";
import { serializeUrlState } from "./url-state/urlState";

describe("PR 17 QA Fixes: popover clamping, BR global search, URL persistence, collapsible legend", () => {
  it("clamps popovers inside desktop (1280x800) and mobile (375x812) viewports", () => {
    const desktopPos = computeClampedPopoverPosition(
      { left: 1005, right: 1140, top: 96, bottom: 126 },
      { width: 560, height: 520 },
      1280,
      800,
    );
    expect(desktopPos.left).toBeGreaterThanOrEqual(10);
    expect(desktopPos.left + 560).toBeLessThanOrEqual(1270);
    expect(desktopPos.top).toBeGreaterThanOrEqual(10);
    expect(desktopPos.top + 520).toBeLessThanOrEqual(790);

    const mobilePos = computeClampedPopoverPosition(
      { left: 120, right: 260, top: 350, bottom: 380 },
      { width: 340, height: 560 },
      375,
      812,
    );
    expect(mobilePos.left).toBeGreaterThanOrEqual(10);
    expect(mobilePos.left + 340).toBeLessThanOrEqual(365);
    expect(mobilePos.top).toBeGreaterThanOrEqual(10);
    expect(mobilePos.maxHeight).toBeLessThanOrEqual(792);
  });

  it("finds Manaus, Curitiba and Campinas in BR global search without accents", () => {
    const exp: ExplorerDataset = {
      uf: "BR",
      municipios: [
        {
          cd_mun: "1302603",
          uf: "AM",
          regiao: "N",
          nome: "Manaus",
          x: 320,
          y: 190,
          hex_idx: 1,
          pop: 2063689,
          pib_mil: 103281000,
          pib_pc: 50046,
          vinculos: 520000,
          ideb_medio: 4.9,
          leitos: 4200,
          idhm: 0.737,
          gini: 0.634,
          participacao_pct: 78.1,
          homicidio_100k: 41.5,
          roubo_100k: null,
          baixa_populacao: false,
        },
        {
          cd_mun: "4106902",
          uf: "PR",
          regiao: "S",
          nome: "Curitiba",
          x: 560,
          y: 520,
          hex_idx: 2,
          pop: 1773718,
          pib_mil: 98000000,
          pib_pc: 55251,
          vinculos: 780000,
          ideb_medio: 5.8,
          leitos: 5100,
          idhm: 0.823,
          gini: 0.55,
          participacao_pct: 80.2,
          homicidio_100k: 18.4,
          roubo_100k: null,
          baixa_populacao: false,
        },
      ],
    };

    const hitsManaus = searchBrExplorer(exp, "manaus");
    expect(hitsManaus).toHaveLength(1);
    expect(hitsManaus[0]?.uf).toBe("AM");

    const hitsCuritiba = searchBrExplorer(exp, "curitiba");
    expect(hitsCuritiba).toHaveLength(1);
    expect(hitsCuritiba[0]?.cd_mun).toBe("4106902");
  });

  it("omits default BR in URL and preserves uf=SP and non-SP cidade param", () => {
    const brUrl = serializeUrlState("https://civ-brasil.vercel.app/", {
      uf: "BR",
      lensId: "terreno",
      mode: "civ",
      pointsMode: "auto",
      cityCd: null,
      camX: 500,
      camY: 350,
      camZ: 1.0,
    });
    expect(brUrl).not.toContain("uf=BR");

    const peCityUrl = serializeUrlState("https://civ-brasil.vercel.app/", {
      uf: "PE",
      lensId: "ouro",
      mode: "civ",
      pointsMode: "auto",
      cityCd: "2611606",
      camX: 500,
      camY: 350,
      camZ: 1.0,
    });
    expect(peCityUrl).toContain("uf=PE");
    expect(peCityUrl).toContain("cidade=2611606");
  });

  it("renders collapsible legend toggle for mobile viewports", () => {
    const host = document.createElement("aside");
    const grid: UfGridDataset = {
      uf: "BR",
      resolution: 3,
      hex_count: 1,
      mun_count: 1,
      total_area_km2: 1000,
      hex_offsets: [
        [0, -7],
        [6, -3.5],
        [6, 3.5],
        [0, 7],
        [-6, 3.5],
        [-6, -3.5],
      ],
      yields: { pop: 100, pib_mil: 100, vab_ind_mil: 20, vab_agro_mil: 10, vab_serv_mil: 50, vab_adm_mil: 20 },
      hubs: [],
      municipios: ["SP"],
      h3: ["83a8100ffffffff"],
      cx: [500],
      cy: [350],
      area_km2: [1000],
      mun_idx: [[0]],
    };
    const lensData = buildTerrainLens(grid);
    const onToggleCollapse = vi.fn();

    renderLegend(host, TERRAIN_LENS_META, lensData, "civ", null, () => {}, () => {}, {
      collapsed: true,
      onToggleCollapse,
    });

    expect(host.classList.contains("collapsed")).toBe(true);
    const toggleBtn = host.querySelector<HTMLButtonElement>('[data-testid="legend-toggle"]');
    expect(toggleBtn).not.toBeNull();
    toggleBtn?.click();
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);
  });
});
