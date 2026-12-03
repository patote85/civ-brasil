// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { computeLensHistogram, getLensDirection, type LensMetadata, type PositionalLensData } from "./data";
import { renderLegend } from "./ui";

describe("PR 36 — Legenda v2 (histograma e direção do indicador)", () => {
  it("classifies indicator direction accurately (higher vs lower vs neutral)", () => {
    expect(getLensDirection("ouro").kind).toBe("higher");
    expect(getLensDirection("descontentamento").kind).toBe("lower");
    expect(getLensDirection("saude_preventiva").kind).toBe("lower");
    expect(getLensDirection("terreno").kind).toBe("neutral");
  });

  it("computes exact bucket histogram counts and renders direction badge + bars in legend", () => {
    const lensData: PositionalLensData = {
      id: "descontentamento",
      unit: "/100k",
      kind: "rate",
      total: null,
      min: 0,
      max: 50,
      breaks: [10, 20, 30, 40],
      values: [5, 15, 25, 28, 35, 45, null],
    };
    const hist = computeLensHistogram(lensData, 5);
    expect(hist.counts).toEqual([1, 1, 2, 1, 1]);
    expect(hist.nullCount).toBe(1);
    expect(hist.maxCount).toBe(2);

    const meta: LensMetadata = {
      id: "descontentamento",
      civ_name: "Descontentamento",
      br_name: "Homicídios por 100 mil hab.",
      source_id: "atlas",
      source_label: "Atlas",
      ano_ref: 2023,
      kind: "rate",
      unit: "/100k",
      scale: "quantile",
      palette: "unrest",
      note: "Teste",
    };

    const container = document.createElement("div");
    renderLegend(container, meta, lensData, "civ", null, vi.fn());
    expect(container.querySelector('[data-testid="legend-direction"]')?.textContent).toContain(
      "Menor é melhor",
    );
    expect(container.querySelectorAll(".legend-hist-bar").length).toBe(5);
    expect(container.textContent).toContain("Sem dado");
  });
});
