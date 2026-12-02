// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import brCartogramMt from "../public/data/br/cartogram/mt.json";
import brCartogramSp from "../public/data/br/cartogram/sp.json";
import brExplorerRaw from "../public/data/br/explorer_br.json";
import brLensesIndex from "../public/data/br/lenses_index.json";
import spCitiesRaw from "../public/data/sp/cities.json";
import { buildCartogramLens } from "./cartogram/cartogramLens";
import {
  buildLegendBuckets,
  parseExplorerDataset,
  parseLensIndex,
  parseUfGridDataset,
  type ExplorerRow,
  type LensIndex,
  type LensMetadata,
} from "./data";
import { buildTooltipHtml } from "./ui";

function requireLens(idx: LensIndex, id: string): LensMetadata {
  const found = idx.lenses.find((l) => l.id === id);
  if (!found) throw new Error(`Lente ausente: ${id}`);
  return found;
}

describe("PR 35 — Correções de confiança (lentes UF, legenda, link ?cidade= e textos)", () => {
  it("maps every BR UF lens to its exact metric and produces 4 quantile breaks (5 non-duplicated legend buckets)", () => {
    const mtGrid = parseUfGridDataset(brCartogramMt);
    const explorer = parseExplorerDataset(brExplorerRaw);
    const rowsByCd = new Map<string, ExplorerRow>();
    for (const r of explorer.municipios) rowsByCd.set(r.cd_mun, r);

    const idx = parseLensIndex(brLensesIndex);
    const cuiabaIdx = mtGrid.cd_muns?.indexOf("5103403") ?? -1;
    expect(cuiabaIdx).toBeGreaterThanOrEqual(0);
    const cuiabaRow = rowsByCd.get("5103403");
    expect(cuiabaRow).toBeDefined();

    const ouroMeta = requireLens(idx, "ouro");
    const ouroLens = buildCartogramLens("ouro", ouroMeta, mtGrid, rowsByCd);
    expect(ouroMeta.unit).toBe("R$/hab");
    expect(ouroLens.values[cuiabaIdx]).toBe(cuiabaRow?.pib_pc);
    expect(ouroLens.breaks.length).toBe(4);
    const ouroBuckets = buildLegendBuckets(ouroLens, ouroMeta.palette, "civ");
    expect(ouroBuckets.length).toBe(5);
    expect(ouroBuckets[4]?.label).not.toContain(
      ouroBuckets[0]?.label.split("–")[0]?.trim() ?? "",
    );

    const prodMeta = requireLens(idx, "producao");
    const prodLens = buildCartogramLens("producao", prodMeta, mtGrid, rowsByCd);
    expect(prodMeta.unit).toBe("R$ mil");
    expect(prodLens.values[cuiabaIdx]).toBe(cuiabaRow?.pib_mil);

    const dinMeta = requireLens(idx, "dinamismo");
    const dinLens = buildCartogramLens("dinamismo", dinMeta, mtGrid, rowsByCd);
    expect(dinMeta.unit).toBe("admissões");
    expect(dinLens.values[cuiabaIdx]).toBe(cuiabaRow?.caged_admissoes_12m);

    const cienMeta = requireLens(idx, "ciencia");
    const cienLens = buildCartogramLens("ciencia", cienMeta, mtGrid, rowsByCd);
    expect(cienMeta.unit).toBe("matrículas");
    expect(cienLens.values[cuiabaIdx]).toBe(cuiabaRow?.mat_superior);
  });

  it("hides internal H3 c1: prefix in cartogram tooltip and resolves all SP CNAE 53 districts", () => {
    const spGrid = parseUfGridDataset(brCartogramSp);
    const idx = parseLensIndex(brLensesIndex);
    const ouroMeta = requireLens(idx, "ouro");
    const explorer = parseExplorerDataset(brExplorerRaw);
    const rowsByCd = new Map<string, ExplorerRow>();
    for (const r of explorer.municipios) rowsByCd.set(r.cd_mun, r);

    const lens = buildCartogramLens("ouro", ouroMeta, spGrid, rowsByCd);
    const santosIdx = spGrid.cd_muns?.indexOf("3548500") ?? 0;
    const html = buildTooltipHtml(spGrid, santosIdx, ouroMeta, lens);
    expect(html).not.toContain("c1:");
    expect(html).toContain("Santos");
    expect(html).toContain("1 Hex = 1 Município");

    const hasRawCnae = spCitiesRaw.cities.some((c) =>
      c.districts.some((d) => d.name.startsWith("CNAE ")),
    );
    expect(hasRawCnae).toBe(false);
  });
});
