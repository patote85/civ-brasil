import { describe, expect, it } from "vitest";
import { computeCivicRadar } from "./city-view/civicRadar";
import { renderBrMunView } from "./city-view/arranjoView";
import type { ExplorerRow } from "./data";

describe("PR 68 Civic Radar 5-dimension thermometer", () => {
  const sampleRow: ExplorerRow = {
    cd_mun: "3205309",
    uf: "ES",
    nome: "Vitória",
    pop: 322869,
    pib_mil: 31400000,
    pib_pc: 97250,
    vinculos: 200000,
    mat_superior: 35000,
    ideb_medio: 5.9,
    leitos: 1200,
    idhm: 0.845,
    gini: 0.56,
    participacao_pct: 79,
    homicidio_100k: 20,
    roubo_100k: null,
    baixa_populacao: false,
    saneamento_pct: 96,
    bf_familias: 12000,
    x: 160,
    y: 405,
    hex_idx: 1,
  };

  it("computeCivicRadar returns 5 bounded 0..100 axes", () => {
    const axes = computeCivicRadar(sampleRow);
    expect(axes).toHaveLength(5);
    for (const ax of axes) {
      expect(ax.score).toBeGreaterThanOrEqual(0);
      expect(ax.score).toBeLessThanOrEqual(100);
    }
    expect(axes.map((a) => a.label)).toEqual([
      "Economia",
      "Educação",
      "Saúde",
      "Saneamento",
      "Segurança",
    ]);
  });

  it("renderBrMunView mounts Termômetro Cívico in Resumo", () => {
    const container = document.createElement("div");
    renderBrMunView(container, sampleRow, null, () => undefined, () => undefined);
    expect(container.textContent).toContain("Termômetro Cívico (0–100)");
  });
});
