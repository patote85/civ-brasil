// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { medianOf } from "./advisors/advisorsModal";
import { renderCompareModal } from "./compare/compareModal";
import type { ExplorerRow } from "./data";

describe("PR 61 — Higiene de Arquitetura & Precisão", () => {
  it("propriedade: medianOf calcula média dos dois centrais para listas pares", () => {
    expect(medianOf([])).toBeNull();
    expect(medianOf([42])).toBe(42);
    expect(medianOf([10, 30, 20])).toBe(20);
    expect(medianOf([10, 20, 30, 40])).toBe(25);
    expect(medianOf([40, 10, 30, 20])).toBe(25);
  });

  it("invariante: compareModal filtra por nome + UF com índice pré-computado", () => {
    const modal = document.createElement("div");
    const rows = [
      { cd_mun: "3509502", nome: "Campinas", uf: "SP", pop: 1139047, pib_pc: 64042 },
      { cd_mun: "2611606", nome: "Recife", uf: "PE", pop: 1488920, pib_pc: 36920 },
    ] as unknown as ExplorerRow[];

    renderCompareModal(modal, {
      mode: "mun",
      municipios: rows,
      ufs: [],
      onClose: () => undefined,
    });

    const filterA = modal.querySelector<HTMLInputElement>('[data-testid="compare-filter-a"]');
    expect(filterA).not.toBeNull();
    if (filterA) {
      filterA.value = "Campinas SP";
      filterA.dispatchEvent(new Event("input"));
    }
    const optsA = Array.from(modal.querySelectorAll('[data-testid="compare-select-a"] option'));
    expect(optsA.some((o) => o.textContent?.includes("Campinas (SP)"))).toBe(true);
  });
});
