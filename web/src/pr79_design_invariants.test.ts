// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderGlobalAdvisors } from "./advisors/advisorsModal";
import { renderBrMunView } from "./city-view/arranjoView";
import { renderCityView } from "./city-view/cityView";
import type { CityProfile, ExplorerDataset, ExplorerRow } from "./data";
import { mountExplorer } from "./explorer/explorer";
import { renderWelcomeCard } from "./onboarding/welcomeCard";

function sampleRow(
  cd_mun: string,
  nome: string,
  homicidio_100k: number | null,
  pop = 120_000,
): ExplorerRow {
  return {
    cd_mun,
    uf: "PE",
    regiao: "NE",
    nome,
    pop,
    pib_mil: 4_500_000,
    pib_pc: 37_500,
    vinculos: 45_000,
    ideb_medio: 5.4,
    leitos: 320,
    idhm: 0.742,
    gini: 0.51,
    participacao_pct: 79.1,
    homicidio_100k,
    roubo_100k: null,
    baixa_populacao: pop < 20_000,
    saneamento_pct: 78.5,
    agua_rede_pct: 94.0,
    receita_pc: 4_100,
    autonomia_fiscal_pct: 41.0,
    banda_larga_dens: 28.0,
    caged_saldo_12m: 950,
    ciencia_tec_pc: 18,
    mortalidade_infantil: 12.1,
    focos_calor: 2,
    aerodromos_publicos: 1,
    bf_familias: 12_500,
    arranjo: null,
    x: 0,
    y: 0,
    hex_idx: 0,
  };
}

const SAMPLE_CITY: CityProfile = {
  cd_mun: "2611606",
  nome: "Recife",
  pop: 1_488_920,
  pib_mil: 54_900_000,
  vinculos: 620_000,
  estabelecimentos_rais: 52_000,
  x: 0,
  y: 0,
  hex_idx: 0,
  districts: [],
  citizens: [],
  education: {
    escolas: 610,
    matriculas_basica: 240_000,
    ies: 28,
    matriculas_superior: 140_000,
    ideb_ai: 5.8,
    ideb_af: 5.1,
    ideb_em: 4.7,
    ideb_medio: 5.2,
  },
  health: {
    estabelecimentos: 890,
    hospitais: 42,
    leitos: 6_400,
  },
  infra: {
    usinas: 1,
    potencia_mw: 40,
    portos: 1,
  },
};

describe("PR 79 — Design & UX behavioral invariants", () => {
  it("Advisors renders 6 cards with 6 unique portraits and zero inline style attribute", () => {
    const host = document.createElement("div");
    renderGlobalAdvisors(host, "Brasil", [sampleRow("2611606", "Recife", 29.4)], vi.fn(), vi.fn());

    const cards = host.querySelectorAll('[data-testid="advisor-card"]');
    const imgs = host.querySelectorAll("img.advisor-avatar");
    expect(cards).toHaveLength(6);
    expect(imgs).toHaveLength(6);

    const srcs = Array.from(imgs).map((img) => img.getAttribute("src"));
    expect(new Set(srcs)).toEqual(
      new Set([
        "assets/advisors/econ.png",
        "assets/advisors/territory.png",
        "assets/advisors/culture.png",
        "assets/advisors/science.png",
        "assets/advisors/health.png",
        "assets/advisors/security.png",
      ]),
    );
    for (const img of imgs) {
      expect(img.getAttribute("style")).toBeNull();
    }
  });

  it("Explorer exposes 5 ranking presets and always pushes null metrics to the bottom when sorting ascending", () => {
    const dataset: ExplorerDataset = {
      uf: "BR",
      municipios: [
        sampleRow("2600001", "SemDado", null, 80_000),
        sampleRow("2600002", "MaisSeguro", 8.4, 60_000),
        sampleRow("2600003", "MaisViolento", 52.1, 70_000),
      ],
    };
    const host = document.createElement("div");
    mountExplorer(host, dataset, vi.fn(), vi.fn());

    const presetBtns = host.querySelectorAll('[data-testid="explorer-presets"] .explorer-preset-btn');
    expect(presetBtns).toHaveLength(5);

    host.querySelector<HTMLButtonElement>('[data-preset="homicidio_100k"]')?.click();
    const names = Array.from(host.querySelectorAll('[data-testid="explorer-row"]')).map(
      (r) => r.firstElementChild?.textContent,
    );
    expect(names).toEqual(["MaisSeguro (PE)", "MaisViolento (PE)", "SemDado (PE)"]);
  });

  it("City drawer renders human subtitle, preserves Fechar City View aria-label, and fires btn-city-card-png", () => {
    const topHost = document.createElement("div");
    const onShareTop = vi.fn();
    renderCityView(topHost, SAMPLE_CITY, vi.fn(), undefined, null, vi.fn(), null, onShareTop);
    expect(topHost.querySelector(".city-subtitle")?.textContent).toContain("Painel do município");
    expect(topHost.querySelector('[aria-label="Fechar City View"]')).not.toBeNull();
    topHost.querySelector<HTMLButtonElement>('[data-testid="btn-city-card-png"]')?.click();
    expect(onShareTop).toHaveBeenCalledTimes(1);

    const brHost = document.createElement("div");
    const onShareBr = vi.fn();
    renderBrMunView(
      brHost,
      sampleRow("2611606", "Recife", 29.4),
      null,
      vi.fn(),
      vi.fn(),
      undefined,
      null,
      vi.fn(),
      onShareBr,
    );
    expect(brHost.querySelector(".city-subtitle")?.textContent).toContain("Painel do município");
    expect(brHost.querySelector('[aria-label="Fechar City View"]')).not.toBeNull();
    brHost.querySelector<HTMLButtonElement>('[data-testid="btn-city-card-png"]')?.click();
    expect(onShareBr).toHaveBeenCalledTimes(1);
  });

  it("Welcome card renders single primary CTA (#btn-welcome-dismiss) and secondary text links", () => {
    const host = document.createElement("div");
    renderWelcomeCard(host, {
      onExploreLenses: vi.fn(),
      onOpenSearch: vi.fn(),
      onOpenTours: vi.fn(),
      onDismiss: vi.fn(),
    });

    const primaryButtons = host.querySelectorAll(".welcome-actions .action-btn");
    const secondaryLinks = host.querySelectorAll(".welcome-secondary-actions .welcome-secondary-link");
    expect(primaryButtons).toHaveLength(1);
    expect(primaryButtons[0]?.id).toBe("btn-welcome-dismiss");
    expect(secondaryLinks).toHaveLength(3);
  });
});
