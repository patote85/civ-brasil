import { describe, expect, it, vi } from "vitest";
import type { BrUfSummary } from "./br/brData";
import { compareMunicipalities, compareUfs, computeCityRanks } from "./compare/compare";
import { renderCompareModal } from "./compare/compareModal";
import type { ExplorerRow } from "./data";
import { parseUrlState, serializeUrlState } from "./url-state/urlState";

function makeMun(overrides: Partial<ExplorerRow>): ExplorerRow {
  return {
    cd_mun: "3500000",
    uf: "SP",
    regiao: "SE",
    nome: "Cidade",
    x: 500,
    y: 350,
    hex_idx: 0,
    pop: 100000,
    pib_mil: 5000000,
    pib_pc: 50000,
    vinculos: 25000,
    ideb_medio: 5.5,
    leitos: 200,
    idhm: 0.78,
    gini: 0.5,
    participacao_pct: 78,
    homicidio_100k: 12,
    roubo_100k: null,
    baixa_populacao: false,
    ...overrides,
  };
}

describe("PR 20: Versus Comparator, City Ranking & ?comparar= URL state", () => {
  it("computes deterministic UF and BR rankings for a municipality", () => {
    const rows = [
      makeMun({ cd_mun: "3550308", uf: "SP", nome: "São Paulo", pop: 11451999, pib_pc: 72000 }),
      makeMun({ cd_mun: "3548500", uf: "SP", nome: "Santos", pop: 418608, pib_pc: 60000 }),
      makeMun({ cd_mun: "3541000", uf: "SP", nome: "Praia Grande", pop: 349935, pib_pc: 28000 }),
      makeMun({ cd_mun: "3304557", uf: "RJ", nome: "Rio de Janeiro", pop: 6211223, pib_pc: 58000 }),
    ];

    const ranksSantos = computeCityRanks("3548500", rows);
    expect(ranksSantos).not.toBeNull();
    expect(ranksSantos?.rankPopUf).toBe(2);
    expect(ranksSantos?.totalUf).toBe(3);
    expect(ranksSantos?.rankPopBr).toBe(3);
    expect(ranksSantos?.totalBr).toBe(4);
    expect(ranksSantos?.rankPibPcUf).toBe(2);
  });

  it("compares two municipalities across metrics respecting lower-is-better for Gini and Homicide", () => {
    const santos = makeMun({
      cd_mun: "3548500",
      nome: "Santos",
      pop: 418608,
      pib_pc: 60000,
      gini: 0.54,
      homicidio_100k: 10.2,
    });
    const pg = makeMun({
      cd_mun: "3541000",
      nome: "Praia Grande",
      pop: 349935,
      pib_pc: 28000,
      gini: 0.48,
      homicidio_100k: 14.5,
    });

    const result = compareMunicipalities(santos, pg);
    const popMetric = result.metrics.find((m) => m.key === "pop");
    const giniMetric = result.metrics.find((m) => m.key === "gini");
    const homMetric = result.metrics.find((m) => m.key === "homicidio_100k");

    expect(popMetric?.winner).toBe("A");
    expect(giniMetric?.winner).toBe("B");
    expect(homMetric?.winner).toBe("A");
    expect(result.winsA).toBeGreaterThan(result.winsB);
  });

  it("compares two UFs accurately", () => {
    const sp: BrUfSummary = {
      uf: "SP",
      nome: "São Paulo",
      mun_count: 645,
      hex_count: 1091,
      pop: 44411238,
      pib_mil: 2719751231,
      area_km2: 248200.4,
      cx: 610,
      cy: 520,
    };
    const rj: BrUfSummary = {
      uf: "RJ",
      nome: "Rio de Janeiro",
      mun_count: 92,
      hex_count: 420,
      pop: 16054524,
      pib_mil: 949301000,
      area_km2: 43750.4,
      cx: 690,
      cy: 505,
    };
    const res = compareUfs(sp, rj);
    expect(res.winsA).toBeGreaterThan(0);
    expect(res.metrics.find((m) => m.key === "pib_pc")?.winner).toBe("A");
  });

  it("roundtrips ?comparar= for cities and UFs in URL state", () => {
    const urlCity = serializeUrlState("https://civ-brasil.vercel.app/", {
      uf: "BR",
      lensId: "terreno",
      mode: "civ",
      pointsMode: "auto",
      cityCd: null,
      compareIds: ["3548500", "3541000"],
      camX: 500,
      camY: 350,
      camZ: 1,
    });
    expect(urlCity).toContain("comparar=3548500%2C3541000");
    expect(parseUrlState(new URL(urlCity).search).compareIds).toEqual(["3548500", "3541000"]);

    expect(parseUrlState("?comparar=sp,rj").compareIds).toEqual(["SP", "RJ"]);
    expect(parseUrlState("?comparar=invalid").compareIds).toBeUndefined();
  });

  it("renders Compare Modal with swap button and metric comparison table", () => {
    const host = document.createElement("div");
    const rows = [
      makeMun({ cd_mun: "3548500", nome: "Santos", pop: 418608 }),
      makeMun({ cd_mun: "3541000", nome: "Praia Grande", pop: 349935 }),
    ];
    const onStateChange = vi.fn();
    renderCompareModal(host, {
      mode: "mun",
      municipios: rows,
      ufs: [],
      initialA: "3548500",
      initialB: "3541000",
      onStateChange,
      onClose: () => {},
    });

    expect(host.textContent).toContain("Santos");
    expect(host.textContent).toContain("Praia Grande");
    expect(host.querySelectorAll('[data-testid="compare-metric-row"]').length).toBeGreaterThanOrEqual(6);
    host.querySelector<HTMLButtonElement>('[data-testid="compare-swap-btn"]')?.click();
    expect(onStateChange).toHaveBeenCalledWith(["3541000", "3548500"]);
  });
});
