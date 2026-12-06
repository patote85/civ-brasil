import { describe, expect, it, vi } from "vitest";
import { extractMunMetric, isCartogramLensSupported } from "./cartogram/cartogramLens";
import { formatPtBrCompact, getLensDirection, type ExplorerRow } from "./data";
import { attachTurnTimeline } from "./game/cityGame";

const BASE_ROW: ExplorerRow = {
  cd_mun: "3550308",
  nome: "São Paulo",
  uf: "SP",
  regiao: "Sudeste",
  hex_idx: 0,
  x: 0,
  y: 0,
  pop: 11_451_999,
  area_km2: 1521.1,
  densidade_hab_km2: 7528.8,
  pib_mil: 828_980_000,
  pib_pc: 72387,
  vinculos: 5_000_000,
  mat_superior: 700_000,
  ideb_medio: 5.5,
  leitos: 30_000,
  idhm: 0.805,
  gini: 0.62,
  participacao_pct: 68,
  homicidio_100k: 6.2,
  roubo_100k: 120,
  baixa_populacao: false,
  saneamento_pct: 92,
  bf_familias: 500_000,
  receita_pc: 7500,
  autonomia_fiscal_pct: 60,
  banda_larga_dens: 40,
  banda_larga_acessos: 4_500_000,
  focos_calor: 5,
  mortalidade_infantil: 10.5,
  agua_rede_pct: 99,
  aerodromos_publicos: 2,
  caged_admissoes_12m: 1_000_000,
  caged_saldo_12m: 50_000,
  ciencia_tec_pc: 45,
  crescimento_2010_2022_pct: 0.15,
  idade_mediana: 35.8,
  alfabetizacao_pct: 97.1,
};

describe("PR 46 — Lentes Censo 2022 e Linha do Tempo de Turnos", () => {
  it("suporta extração das 3 novas lentes no cartograma 1:1", () => {
    expect(isCartogramLensSupported("crescimento")).toBe(true);
    expect(isCartogramLensSupported("alfabetizacao")).toBe(true);
    expect(isCartogramLensSupported("idade_mediana")).toBe(true);
    expect(extractMunMetric("crescimento", { unit: "% a.a." }, BASE_ROW, 1521)).toBe(0.15);
    expect(extractMunMetric("alfabetizacao", { unit: "%" }, BASE_ROW, 1521)).toBe(97.1);
    expect(extractMunMetric("idade_mediana", { unit: "anos" }, BASE_ROW, 1521)).toBe(35.8);
  });

  it("formata % a.a. e anos e define direções corretas", () => {
    expect(formatPtBrCompact(0.15, "% a.a.")).toBe("+0,15% a.a.");
    expect(formatPtBrCompact(35.8, "anos")).toBe("35,8 anos");
    expect(getLensDirection("crescimento").kind).toBe("neutral");
    expect(getLensDirection("idade_mediana").kind).toBe("neutral");
    expect(getLensDirection("alfabetizacao").kind).toBe("higher");
  });

  it("renderiza linha do tempo 2010 -> 2022 -> 2026 e dispara ação de lente", () => {
    const container = document.createElement("div");
    const footer = document.createElement("div");
    footer.className = "city-footer";
    container.appendChild(footer);

    const onGrowth = vi.fn();
    attachTurnTimeline(container, BASE_ROW, onGrowth);

    const timeline = container.querySelector('[data-testid="turn-timeline"]');
    expect(timeline).not.toBeNull();
    expect(timeline?.textContent).toContain("2010");
    expect(timeline?.textContent).toContain("2022");
    expect(timeline?.textContent).toContain("2024–2026");
    expect(timeline?.textContent).toContain("+0,15% a.a.");
    expect(timeline?.textContent).toContain("35,8 anos");

    container.querySelector<HTMLButtonElement>('[data-testid="btn-timeline-growth"]')?.click();
    expect(onGrowth).toHaveBeenCalledTimes(1);
  });
});
