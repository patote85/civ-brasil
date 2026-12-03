// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { attachCityTabs } from "./city-view/cityTabs";
import { renderBrMunView } from "./city-view/arranjoView";
import type { ArranjoProfile, ExplorerRow } from "./data";

function buildContainerWithSections(): HTMLElement {
  const container = document.createElement("div");
  const hero = document.createElement("div");
  hero.id = "hero";
  container.appendChild(hero);

  const tabs: Array<{ id: string; tab: string }> = [
    { id: "sec-econ", tab: "econ" },
    { id: "sec-social", tab: "social" },
    { id: "sec-civic", tab: "civic" },
  ];
  for (const item of tabs) {
    const sec = document.createElement("section");
    sec.className = "city-section";
    sec.id = item.id;
    sec.dataset.cityTab = item.tab;
    container.appendChild(sec);
  }
  return container;
}

describe("PR 38: City View tabs", () => {
  it("attachCityTabs shows all sections by default and filters by econ, social, civic", () => {
    const container = buildContainerWithSections();
    const hero = container.querySelector("#hero");
    attachCityTabs(container, hero);

    const bar = container.querySelector('[data-testid="city-tabs-bar"]');
    expect(bar).not.toBeNull();

    const econ = container.querySelector("#sec-econ");
    const social = container.querySelector("#sec-social");
    const civic = container.querySelector("#sec-civic");

    expect(econ?.classList.contains("hidden")).toBe(false);
    expect(social?.classList.contains("hidden")).toBe(false);
    expect(civic?.classList.contains("hidden")).toBe(false);

    container.querySelector<HTMLButtonElement>('[data-testid="city-tab-econ"]')?.click();
    expect(econ?.classList.contains("hidden")).toBe(false);
    expect(social?.classList.contains("hidden")).toBe(true);
    expect(civic?.classList.contains("hidden")).toBe(true);

    container.querySelector<HTMLButtonElement>('[data-testid="city-tab-social"]')?.click();
    expect(econ?.classList.contains("hidden")).toBe(true);
    expect(social?.classList.contains("hidden")).toBe(false);
    expect(civic?.classList.contains("hidden")).toBe(true);

    container.querySelector<HTMLButtonElement>('[data-testid="city-tab-civic"]')?.click();
    expect(econ?.classList.contains("hidden")).toBe(true);
    expect(social?.classList.contains("hidden")).toBe(true);
    expect(civic?.classList.contains("hidden")).toBe(false);

    container.querySelector<HTMLButtonElement>('[data-testid="city-tab-all"]')?.click();
    expect(econ?.classList.contains("hidden")).toBe(false);
    expect(social?.classList.contains("hidden")).toBe(false);
    expect(civic?.classList.contains("hidden")).toBe(false);
  });

  it("renderBrMunView mounts tabs and filters sections cleanly", () => {
    const container = document.createElement("div");
    const mun = {
      cd_mun: "3531100",
      nome: "Mongaguá",
      uf: "SP",
      pop: 61951,
      area_km2: 142.7,
      densidade_hab_km2: 434.1,
      pib_mil: 1850000,
      pib_pc: 29862,
      receita_pc: 6200,
      autonomia_fiscal_pct: 42.1,
      banda_larga_dens: 35.2,
      vinculos: 12000,
      ideb_medio: 5.8,
      leitos: 45,
      idhm: 0.754,
      gini: 0.48,
      homicidio_100k: 11.2,
      mortalidade_infantil: 9.8,
      focos_calor: 1,
      agua_rede_pct: 94.5,
      aerodromos_publicos: 0,
      caged_saldo_12m: 320,
      ciencia_tec_pc: 12.5,
      arranjo_nome: "Baixada Santista",
    } as unknown as ExplorerRow;

    const arranjo = {
      id: "arr-bs",
      nome: "Baixada Santista",
      ufs: ["SP"],
      pop_total: 1800000,
      pib_total_mil: 85000000,
      municipios: [],
      top_lenses: [],
    } as unknown as ArranjoProfile;

    renderBrMunView(
      container,
      mun,
      arranjo,
      () => {},
      () => {},
      [{
        conselheiro: "Educação",
        regra: "ideb_acima_media",
        titulo: "Educação",
        texto: "IDEB acima da média estadual.",
        fonte: "INEP",
        ano: 2023,
      }],
    );

    expect(container.querySelector('[data-testid="city-tabs-bar"]')).not.toBeNull();
    const econSections = container.querySelectorAll('.city-section[data-city-tab="econ"]');
    const socialSections = container.querySelectorAll('.city-section[data-city-tab="social"]');
    const civicSections = container.querySelectorAll('.city-section[data-city-tab="civic"]');
    expect(econSections.length).toBeGreaterThan(0);
    expect(socialSections.length).toBeGreaterThan(0);
    expect(civicSections.length).toBeGreaterThan(0);

    container.querySelector<HTMLButtonElement>('[data-testid="city-tab-econ"]')?.click();
    expect(econSections[0]?.classList.contains("hidden")).toBe(false);
    expect(socialSections[0]?.classList.contains("hidden")).toBe(true);
    expect(civicSections[0]?.classList.contains("hidden")).toBe(true);
  });
});
