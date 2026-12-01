import { describe, expect, it } from "vitest";
import spExplorer from "../public/data/sp/explorer.json";
import spGrid from "../public/data/sp/grid.json";
import { rankHexMunicipalities, type ExplorerRow } from "./data";

describe("PR 19: Hex-to-city spatial picking and 100% SP coverage", () => {
  const rows = spExplorer.municipios as unknown as ExplorerRow[];

  it("resolves at least one municipality for 100% of SP hexes (zero dead hexes)", () => {
    let resolvedCount = 0;
    for (let hi = 0; hi < spGrid.hex_count; hi++) {
      const munIds = spGrid.mun_idx[hi] ?? [];
      const munNames = munIds.map((idx) => spGrid.municipios[idx] ?? "").filter(Boolean);
      const ranked = rankHexMunicipalities(spGrid.cx[hi] ?? 500, spGrid.cy[hi] ?? 350, munNames, rows);
      if (ranked.length > 0) resolvedCount++;
    }
    expect(resolvedCount).toBe(spGrid.hex_count);
  });

  it("picks nearest municipality in Baixada Santista instead of distant high-pop capital", () => {
    // Hex 374: ['Itanhaém', 'Mongaguá', 'São Paulo'] -> must pick Itanhaém, not São Paulo
    const h374Names = (spGrid.mun_idx[374] ?? []).map((i) => spGrid.municipios[i] ?? "");
    const r374 = rankHexMunicipalities(spGrid.cx[374] ?? 0, spGrid.cy[374] ?? 0, h374Names, rows);
    expect(r374[0]?.nome).toBe("Itanhaém");
    expect(r374.map((r) => r.nome)).toContain("Mongaguá");

    // Hex 380: ['Itanhaém', 'Mongaguá', 'Praia Grande'] -> must pick Mongaguá
    const h380Names = (spGrid.mun_idx[380] ?? []).map((i) => spGrid.municipios[i] ?? "");
    const r380 = rankHexMunicipalities(spGrid.cx[380] ?? 0, spGrid.cy[380] ?? 0, h380Names, rows);
    expect(r380[0]?.nome).toBe("Mongaguá");

    // Hex 529: ['Peruíbe'] -> previously dead hex, must now resolve Peruíbe
    const h529Names = (spGrid.mun_idx[529] ?? []).map((i) => spGrid.municipios[i] ?? "");
    const r529 = rankHexMunicipalities(spGrid.cx[529] ?? 0, spGrid.cy[529] ?? 0, h529Names, rows);
    expect(r529[0]?.nome).toBe("Peruíbe");

    // Hex 531: ['Itanhaém', 'Itariri', 'Peruíbe'] -> must pick Peruíbe, not repeat Itanhaém
    const h531Names = (spGrid.mun_idx[531] ?? []).map((i) => spGrid.municipios[i] ?? "");
    const r531 = rankHexMunicipalities(spGrid.cx[531] ?? 0, spGrid.cy[531] ?? 0, h531Names, rows);
    expect(r531[0]?.nome).toBe("Peruíbe");
  });
});
