import { describe, expect, it, vi } from "vitest";
import { renderStateView, searchUfs } from "./br/stateView";
import type { BrUfSummary } from "./br/brData";
import type { ExplorerRow } from "./data";

describe("PR 67 State View & Universal UF Search", () => {
  it("searchUfs finds states by UF code, full name, and accent-insensitive prefix", () => {
    expect(searchUfs("ES")[0]).toEqual({ uf: "ES", name: "Espírito Santo" });
    expect(searchUfs("espirito santo")[0]).toEqual({ uf: "ES", name: "Espírito Santo" });
    expect(searchUfs("minas")[0]).toEqual({ uf: "MG", name: "Minas Gerais" });
    expect(searchUfs("")).toEqual([]);
  });

  it("renderStateView renders state KPIs, BR rank badge, and clickable top cities", () => {
    const ufs: BrUfSummary[] = [
      { uf: "SP", nome: "São Paulo", pop: 44411238, pib_mil: 2719751231, mun_count: 645, hex_count: 645, area_km2: 248219, cx: 552, cy: 485 },
      { uf: "ES", nome: "Espírito Santo", pop: 3833712, pib_mil: 186336507, mun_count: 78, hex_count: 210, area_km2: 46074, cx: 706, cy: 444 },
    ];
    const rows: ExplorerRow[] = [
      { cd_mun: "3205002", uf: "ES", nome: "Serra", pop: 520653, pib_mil: 37279144, pib_pc: 71600, vinculos: 150000, mat_superior: 10000, ideb_medio: 5.5, leitos: 500, idhm: 0.739, gini: 0.49, participacao_pct: 76, homicidio_100k: 25, roubo_100k: null, baixa_populacao: false, saneamento_pct: 85, bf_familias: 20000, x: 162, y: 392, hex_idx: 0 },
      { cd_mun: "3205309", uf: "ES", nome: "Vitória", pop: 322869, pib_mil: 31400000, pib_pc: 97250, vinculos: 200000, mat_superior: 35000, ideb_medio: 5.9, leitos: 1200, idhm: 0.845, gini: 0.56, participacao_pct: 79, homicidio_100k: 20, roubo_100k: null, baixa_populacao: false, saneamento_pct: 96, bf_familias: 12000, x: 160, y: 405, hex_idx: 1 },
    ];
    const container = document.createElement("div");
    const onSelectCity = vi.fn();
    renderStateView(container, "ES", ufs, rows, onSelectCity, vi.fn());

    expect(container.textContent).toContain("Espírito Santo (ES)");
    expect(container.textContent).toContain("#2 de 27 no BR (Pop.)");
    expect(container.textContent).toContain("Serra");
    expect(container.textContent).toContain("Vitória");

    const firstJump = container.querySelector<HTMLButtonElement>(".state-city-jump");
    firstJump?.click();
    expect(onSelectCity).toHaveBeenCalledWith(expect.objectContaining({ cd_mun: "3205002" }));
  });
});
