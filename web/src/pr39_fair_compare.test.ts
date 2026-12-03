// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { compareMunicipalities, findSimilarCities } from "./compare/compare";
import { renderCompareModal } from "./compare/compareModal";
import type { ExplorerRow } from "./data";

function makeCity(overrides: Partial<ExplorerRow>): ExplorerRow {
  return {
    cd_mun: "3500000",
    nome: "Cidade Base",
    uf: "SP",
    pop: 100000,
    area_km2: 200,
    densidade_hab_km2: 500,
    pib_mil: 5000000,
    pib_pc: 50000,
    receita_pc: 5000,
    autonomia_fiscal_pct: 35,
    banda_larga_dens: 30,
    vinculos: 25000,
    ideb_medio: 6.0,
    leitos: 200,
    idhm: 0.78,
    gini: 0.45,
    homicidio_100k: 8.0,
    mortalidade_infantil: 9.0,
    focos_calor: 2,
    agua_rede_pct: 95,
    aerodromos_publicos: 0,
    caged_saldo_12m: 500,
    ciencia_tec_pc: 15,
    ...overrides,
  } as unknown as ExplorerRow;
}

describe("PR 39: Fair per-capita comparison & similar cities", () => {
  it("excludes raw size totals from winsA/winsB while keeping them visible in metrics", () => {
    const mediumHighQuality = makeCity({
      cd_mun: "3549805",
      nome: "São José do Rio Preto",
      pop: 480000,
      area_km2: 431,
      pib_mil: 24000000,
      vinculos: 150000,
      leitos: 1400,
      aerodromos_publicos: 1,
      focos_calor: 3,
      pib_pc: 75000,
      ideb_medio: 6.8,
      idhm: 0.82,
      homicidio_100k: 5.5,
      agua_rede_pct: 99,
      caged_saldo_12m: 2000,
    });

    const megaLowerQuality = makeCity({
      cd_mun: "3550308",
      nome: "Metrópole Gigante",
      pop: 12000000,
      area_km2: 1521,
      pib_mil: 800000000,
      vinculos: 4500000,
      leitos: 35000,
      aerodromos_publicos: 3,
      focos_calor: 50,
      pib_pc: 60000,
      ideb_medio: 5.2,
      idhm: 0.75,
      homicidio_100k: 16.0,
      agua_rede_pct: 91,
      caged_saldo_12m: 1500,
    });

    const res = compareMunicipalities(mediumHighQuality, megaLowerQuality);
    expect(res.winsA).toBeGreaterThan(res.winsB);

    const popRow = res.metrics.find((m) => m.key === "pop");
    const pibRow = res.metrics.find((m) => m.key === "pib_mil");
    expect(popRow?.winner).toBe("B");
    expect(pibRow?.winner).toBe("B");

    const pibPcRow = res.metrics.find((m) => m.key === "pib_pc");
    expect(pibPcRow?.winner).toBe("A");
  });

  it("findSimilarCities returns closest population peers without matching huge outliers", () => {
    const target = makeCity({ cd_mun: "1", nome: "Alvo", uf: "SP", pop: 60000 });
    const rows = [
      target,
      makeCity({ cd_mun: "2", nome: "Gigante", uf: "SP", pop: 5000000 }),
      makeCity({ cd_mun: "3", nome: "Par SP 1", uf: "SP", pop: 62000 }),
      makeCity({ cd_mun: "4", nome: "Par SP 2", uf: "SP", pop: 55000 }),
      makeCity({ cd_mun: "5", nome: "Par MG", uf: "MG", pop: 60500 }),
    ];

    const similar = findSimilarCities(target, rows, 3);
    expect(similar.map((r) => r.cd_mun)).not.toContain("2");
    expect(new Set(similar.map((r) => r.cd_mun))).toEqual(new Set(["3", "4", "5"]));
  });

  it("renderCompareModal renders fair note and allows jumping City B via similar chip", () => {
    const cityA = makeCity({ cd_mun: "3531100", nome: "Mongaguá", uf: "SP", pop: 61951 });
    const cityB = makeCity({ cd_mun: "3550308", nome: "São Paulo", uf: "SP", pop: 11451999 });
    const cityPeer = makeCity({ cd_mun: "3522109", nome: "Itanhaém", uf: "SP", pop: 112476 });

    const container = document.createElement("div");
    let latestPair: [string, string] | null = null;
    renderCompareModal(container, {
      mode: "mun",
      municipios: [cityA, cityB, cityPeer],
      ufs: [],
      initialA: "3531100",
      initialB: "3550308",
      onStateChange: (pair) => {
        latestPair = pair;
      },
      onClose: () => {},
    });

    expect(container.querySelector('[data-testid="compare-fair-note"]')).not.toBeNull();
    const similarBar = container.querySelector('[data-testid="compare-similar-bar"]');
    expect(similarBar).not.toBeNull();

    const peerChip = container.querySelector<HTMLButtonElement>('[data-cd="3522109"]');
    expect(peerChip).not.toBeNull();
    peerChip?.click();
    expect(latestPair).toEqual(["3531100", "3522109"]);
  });
});
