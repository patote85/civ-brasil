// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderCityView } from "./city-view/cityView";
import type { CityProfile } from "./data";

describe("PR 55 — Invariantes de Navegação", () => {
  it("invariante N1: city-tabs-bar aparece imediatamente após .city-header no City View", () => {
    const container = document.createElement("div");
    const city: CityProfile = {
      cd_mun: "3550308",
      nome: "São Paulo",
      pop: 11451999,
      pib_mil: 829000000,
      vinculos: 5430000,
      estabelecimentos_rais: 1170000,
      x: 500,
      y: 350,
      hex_idx: 0,
      districts: [],
      citizens: [],
      education: {
        escolas: 7304,
        matriculas_basica: 2630000,
        ies: 171,
        matriculas_superior: 477400,
        ideb_ai: 6.2,
        ideb_af: 5.0,
        ideb_em: 4.5,
        ideb_medio: 5.0,
      },
      health: {
        estabelecimentos: 5000,
        hospitais: 120,
        leitos: 30000,
      },
      infra: {
        potencia_mw: 100,
        usinas: 2,
        portos: 0,
      },
    };
    renderCityView(container, city, () => undefined);
    const header = container.querySelector(".city-header");
    const tabsBar = container.querySelector('[data-testid="city-tabs-bar"]');
    expect(header).not.toBeNull();
    expect(tabsBar).not.toBeNull();
    expect(header?.nextElementSibling).toBe(tabsBar);
  });
});
