import { describe, expect, it, vi } from "vitest";
import { renderGlobalAdvisors } from "./advisors/advisorsModal";
import type { ExplorerRow, LensMetadata } from "./data";
import { renderLensButtons } from "./ui";

const SAMPLE_ROWS: readonly ExplorerRow[] = [
  {
    cd_mun: "3550308",
    uf: "SP",
    regiao: "SE",
    nome: "São Paulo",
    x: 610,
    y: 420,
    hex_idx: 10,
    pop: 11451999,
    pib_mil: 828980000,
    pib_pc: 72387,
    vinculos: 5100000,
    ideb_medio: 5.4,
    leitos: 32000,
    idhm: 0.805,
    gini: 0.645,
    participacao_pct: 72.6,
    homicidio_100k: 6.2,
    roubo_100k: 450,
    baixa_populacao: false,
    saneamento_pct: 94.5,
  },
  {
    cd_mun: "3536505",
    uf: "SP",
    regiao: "SE",
    nome: "Paulínia",
    x: 590,
    y: 400,
    hex_idx: 12,
    pop: 110537,
    pib_mil: 42000000,
    pib_pc: 379963,
    vinculos: 55000,
    ideb_medio: 6.1,
    leitos: 180,
    idhm: 0.795,
    gini: 0.51,
    participacao_pct: 79.1,
    homicidio_100k: 4.1,
    roubo_100k: 200,
    baixa_populacao: false,
    saneamento_pct: 97.2,
  },
];

function makeLenses(n: number): LensMetadata[] {
  const ids = [
    "terreno",
    "ouro",
    "producao",
    "cidadaos",
    "educacao",
    "saude",
    "saneamento",
    "descontentamento",
  ];
  return ids.slice(0, n).map((id, idx) => ({
    id,
    group: idx < 3 ? "Economia" : "Sociedade",
    civ_name: id.toUpperCase(),
    br_name: `Nome ${id}`,
    source_id: "ibge",
    source_label: "IBGE",
    ano_ref: 2022,
    kind: "rate",
    unit: "un",
    scale: "quantile",
    palette: "gold",
    note: `Nota explicativa de ${id}`,
  }));
}

describe("PR 16 Global Advisors & usaciv-style Lens Selector", () => {
  it("renders 6 global advisor briefings and triggers jump callback on city click", () => {
    const host = document.createElement("div");
    const onSelect = vi.fn();
    const onClose = vi.fn();

    renderGlobalAdvisors(host, "SP", SAMPLE_ROWS, onSelect, onClose);
    const cards = host.querySelectorAll('[data-testid="advisor-card"]');
    expect(cards.length).toBe(6);
    expect(host.textContent).toContain("Economia");
    expect(host.textContent).toContain("Paulínia");

    const jumpBtn = host.querySelector<HTMLButtonElement>('[data-testid="advisor-jump-3536505"]');
    expect(jumpBtn).not.toBeNull();
    jumpBtn?.click();
    expect(onSelect).toHaveBeenCalledWith(SAMPLE_ROWS[1]);
  });

  it("renders 5 quick lens buttons and groups all lenses inside 'Mais lentes ▾' popover", () => {
    const host = document.createElement("div");
    const onSelect = vi.fn();
    const lenses = makeLenses(8);

    renderLensButtons(host, lenses, "saneamento", onSelect);
    const quickBtns = host.querySelectorAll(".lens-btn");
    expect(quickBtns.length).toBe(5);

    const moreBtn = host.querySelector<HTMLButtonElement>('[data-testid="lens-more-btn"]');
    expect(moreBtn).not.toBeNull();
    expect(moreBtn?.textContent).toContain("SANEAMENTO");

    const popover = host.querySelector<HTMLElement>('[data-testid="lens-popover"]');
    expect(popover?.classList.contains("hidden")).toBe(true);

    moreBtn?.click();
    expect(popover?.classList.contains("hidden")).toBe(false);

    const menuItems = host.querySelectorAll('[data-testid="lens-popover"] [data-lens-id]');
    expect(menuItems.length).toBe(8);

    host.querySelector<HTMLButtonElement>('[data-testid="lens-popover"] [data-lens-id="descontentamento"]')?.click();
    expect(onSelect).toHaveBeenCalledWith("descontentamento");
  });
});
