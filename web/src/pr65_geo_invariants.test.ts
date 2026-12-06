import { describe, expect, it } from "vitest";
import brRes3 from "../public/data/br/br_res3.json";
import esCartogram from "../public/data/br/cartogram/es.json";
import esGrid from "../public/data/br/es_grid.json";
import peGrid from "../public/data/br/pe_grid.json";

describe("PR 65 geographic & cartographic contiguity invariants", () => {
  it("br_res3.json has no uninhabited Trindade oceanic hex and anchors ES & DF accurately", () => {
    expect(brRes3.h3).not.toContain("83a402fffffffff");
    const esHub = brRes3.hubs.find((h) => h.cd_mun === "ES");
    expect(esHub).toBeDefined();
    expect(esHub?.x).toBeLessThan(720);

    const dfHub = brRes3.hubs.find((h) => h.cd_mun === "DF");
    expect(dfHub).toBeDefined();
    // DF must be anchored at Brasilia, not the (500, 350) fallback
    expect(dfHub?.x).toBeGreaterThan(550);
    expect(dfHub?.y).toBeGreaterThan(360);
  });

  it("es_grid.json and cartogram/es.json keep ES & Vitória on the continent without oceanic distortion", () => {
    expect(esGrid.h3).not.toContain("85a402dbfffffff");
    const minCx = Math.min(...esGrid.cx);
    const maxCx = Math.max(...esGrid.cx);
    expect(minCx).toBeGreaterThan(250);
    expect(maxCx).toBeLessThan(750);

    const vitIdx = esCartogram.cd_muns.indexOf("3205309");
    expect(vitIdx).toBeGreaterThanOrEqual(0);
    const vitCx = esCartogram.cx[vitIdx] ?? 0;
    // Vitória must sit next to Serra (605.1) / Vila Velha (581.7), not isolated at 745+
    expect(vitCx).toBeLessThan(670);
  });

  it("pe_grid.json expands continental Pernambuco across the canvas with Noronha inset", () => {
    const continentalCx = peGrid.cx.filter((x) => x < 900);
    expect(Math.min(...continentalCx)).toBeLessThan(80);
    expect(Math.max(...continentalCx)).toBeGreaterThan(850);
  });
});
