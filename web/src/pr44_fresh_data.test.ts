// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { renderBrMunView } from "./city-view/arranjoView";
import { parseExplorerDataset, type ArranjoProfile } from "./data";

describe("PR 44: Fresh Censo 2022 data and zero vs Sem dado audit", () => {
  it("parses crescimento_2010_2022_pct, idade_mediana, alfabetizacao_pct and renders Sem dado for null ciencia_tec_pc", () => {
    const parsed = parseExplorerDataset({
      uf: "AM",
      format: "columnar",
      cols: {
        cd_mun: ["1302603"],
        uf: ["AM"],
        regiao: ["Norte"],
        nome: ["Manaus"],
        x: [300],
        y: [200],
        hex_idx: [0],
        pop: [2063689],
        area_km2: [11401.1],
        densidade_hab_km2: [181.0],
        pib_mil: [103281000],
        pib_pc: [50046],
        ciencia_tec_pc: [null],
        crescimento_2010_2022_pct: [1.14],
        idade_mediana: [29.0],
        alfabetizacao_pct: [96.8],
      },
    });

    const row = parsed.municipios[0];
    expect(row?.crescimento_2010_2022_pct).toBe(1.14);
    expect(row?.idade_mediana).toBe(29.0);
    expect(row?.alfabetizacao_pct).toBe(96.8);
    expect(row?.ciencia_tec_pc).toBeNull();

    const container = document.createElement("div");
    const arranjo = {
      id: "arr-mao",
      nome: "Manaus",
      ufs: ["AM"],
      pop_total: 2063689,
      pib_total_mil: 103281000,
      municipios: [],
      top_lenses: [],
    } as unknown as ArranjoProfile;

    if (!row) throw new Error("Missing parsed row");
    renderBrMunView(container, row, arranjo, () => {}, () => {});

    expect(container.textContent).toContain("Crescimento 2010–22");
    expect(container.textContent).toContain("1,14% a.a.");
    expect(container.textContent).toContain("Idade Mediana");
    expect(container.textContent).toContain("29,0 anos");
    expect(container.textContent).toContain("Alfabetização (15+)");
    expect(container.textContent).toContain("96,8%");
    expect(container.textContent).toContain("C&T / hab (STN)");
    expect(container.textContent).toContain("—");
    expect(container.textContent).not.toContain("R$ 0");
  });
});
