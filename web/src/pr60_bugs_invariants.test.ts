// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderCityView } from "./city-view/cityView";
import { formatPtBrCompact, type CityProfile, type ExplorerRow } from "./data";
import { buildFeedbackMailtoUrl } from "./feedback/feedbackModal";
import { attachCitySealsAndHome, attachTurnTimeline, renderDailyChallengeModal } from "./game/cityGame";

describe("PR 60 — Correções de Bugs Críticos & Property Tests", () => {
  it("invariante B2: city-tabs-bar permanece logo após .city-header e abas ocultam selos/KPIs/timeline", () => {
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
      education: { escolas: 1, matriculas_basica: 1, ies: 1, matriculas_superior: 1, ideb_ai: 6, ideb_af: 5, ideb_em: 4.5, ideb_medio: 5 },
      health: { estabelecimentos: 1, hospitais: 1, leitos: 1 },
      infra: { potencia_mw: 1, usinas: 1, portos: 0 },
    };
    const row = {
      cd_mun: "3550308",
      nome: "São Paulo",
      uf: "SP",
      pop: 11451999,
      pib_pc: 72387,
      ideb_medio: 6.2,
      crescimento_2010_2022_pct: 0.15,
      caged_saldo_12m: 63135,
    } as unknown as ExplorerRow;

    renderCityView(container, city, () => undefined);
    attachCitySealsAndHome(container, row, "SP");
    attachTurnTimeline(container, row);

    const header = container.querySelector(".city-header");
    const tabsBar = container.querySelector('[data-testid="city-tabs-bar"]');
    expect(header?.nextElementSibling).toBe(tabsBar);

    const econBtn = container.querySelector<HTMLButtonElement>('[data-testid="city-tab-econ"]');
    econBtn?.click();
    expect(container.querySelector('[data-testid="city-seals-bar"]')?.classList.contains("hidden")).toBe(true);
    expect(container.querySelector('[data-testid="turn-timeline"]')?.classList.contains("hidden")).toBe(true);
  });

  it("propriedade B5: formatPtBrCompact(-v, u) === '-' + formatPtBrCompact(v, u) para magnitudes >= 1000", () => {
    const mags = [1000, 3822, 121540, 2500000, 1500000000];
    const units = ["vagas", "R$ mil", "R$/hab", "MW"];
    for (const u of units) {
      for (const m of mags) {
        const pos = formatPtBrCompact(m, u).replace(/^\+/, "");
        expect(formatPtBrCompact(-m, u)).toBe(`-${pos}`);
      }
    }
    expect(formatPtBrCompact(-3822, "vagas")).toBe("-3.822 vagas");
  });

  it("invariante B7: buildFeedbackMailtoUrl usa %20 em vez de '+' para espaços", () => {
    const url = buildFeedbackMailtoUrl({
      name: "Maria Silva",
      email: "maria@example.com",
      rating: 5,
      category: "Sugestão",
      message: "Excelente mapa do Brasil",
      context: "SP",
    });
    expect(url).toContain("Maria%20Silva");
    expect(url).not.toContain("Maria+Silva");
  });

  it("invariante B8: renderDailyChallengeModal escapa HTML nos nomes de cidades", () => {
    const modal = document.createElement("div");
    const rows = [
      { cd_mun: "1", nome: "<img src=x onerror=alert(1)>", uf: "SP", pop: 50000, pib_pc: 10000 },
      { cd_mun: "2", nome: "Cidade Segura", uf: "RJ", pop: 60000, pib_pc: 20000 },
    ] as unknown as ExplorerRow[];
    renderDailyChallengeModal(modal, rows, () => undefined, () => undefined);
    expect(modal.querySelector("img")).toBeNull();
  });
});
