// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { extractMunMetric } from "./cartogram/cartogramLens";
import { renderBrMunView } from "./city-view/arranjoView";
import { computeLensPercentile, type ExplorerRow, type LensMetadata } from "./data";
import { renderLensButtons } from "./ui";

describe("PR 56 — Invariantes de Dados & Novas Lentes", () => {
  it("propriedade D4: computeLensPercentile é monotônico e limitado a [1, 99]", () => {
    const vals = [10, 20, 30, 40, 50, null, 60, 70, 80, 90, 100];
    let prev = 0;
    for (const v of [10, 20, 30, 50, 80, 100]) {
      const p = computeLensPercentile(vals, v);
      expect(p).not.toBeNull();
      if (p === null) throw new Error("unexpected null");
      expect(p).toBeGreaterThanOrEqual(1);
      expect(p).toBeLessThanOrEqual(99);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    expect(computeLensPercentile(vals, null)).toBeNull();
  });

  it("invariante D1: extractMunMetric extrai autonomia_fiscal e caged_saldo", () => {
    const row = {
      cd_mun: "3550308",
      autonomia_fiscal_pct: 48.2,
      caged_saldo_12m: 63135,
    } as unknown as ExplorerRow;
    expect(extractMunMetric("autonomia_fiscal", { unit: "%" }, row, 100)).toBe(48.2);
    expect(extractMunMetric("caged_saldo", { unit: "vagas" }, row, 100)).toBe(63135);
  });

  it("invariante D2: seletor de lentes sinaliza ano 2010 em amenidades/desigualdade", () => {
    const container = document.createElement("div");
    const mk = (id: string, civ: string, ano = 2023): LensMetadata => ({
      id,
      civ_name: civ,
      br_name: civ,
      source_id: "src",
      source_label: "Src",
      ano_ref: ano,
      kind: "rate",
      unit: "índice",
      scale: "linear",
      palette: "gold",
      note: civ,
    });
    const lenses: LensMetadata[] = [
      mk("terreno", "Terreno"),
      mk("ouro", "Ouro"),
      mk("producao", "Produção"),
      mk("cidadaos", "Cidadãos"),
      mk("educacao", "Educação"),
      { ...mk("amenidades", "Amenidades", 2010), br_name: "IDHM" },
    ];
    renderLensButtons(container, lenses, "terreno", () => undefined);
    expect(container.textContent).toContain("Amenidades (IDHM) · 2010");
  });

  it("invariante D3: City View BR exibe 'Sem dado oficial' quando IDEB ou Saneamento é null", () => {
    const container = document.createElement("div");
    const row = {
      cd_mun: "1500107",
      nome: "Abaetetuba",
      uf: "PA",
      regiao: "Norte",
      pop: 158188,
      pib_mil: 2000000,
      pib_pc: 12643,
      vinculos: 12000,
      idhm: 0.628,
      gini: 0.54,
      baixa_populacao: false,
      ideb_medio: null,
      saneamento_pct: null,
    } as unknown as ExplorerRow;
    renderBrMunView(container, row, null, () => undefined, () => undefined);
    expect(container.textContent).toContain("Sem dado oficial");
  });
});
