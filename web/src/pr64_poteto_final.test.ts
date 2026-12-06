import { describe, expect, it } from "vitest";
import brExplorer from "../public/data/br/explorer_br.json";
import lensesIndex from "../public/data/br/lenses_index.json";
import { medianOf } from "./advisors/advisorsModal";
import { formatPtBrCompact, getPaletteColors, parseExplorerDataset } from "./data";
import { BR_HUB_CALLOUT_OFFSETS, resolveBannerPos } from "./renderer";
import { escapeHtml } from "./ui";
import { parseUrlState, serializeUrlState, type UrlAppState } from "./url-state/urlState";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VALID_UFS = new Set([
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT",
  "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
]);

describe("PR 64 @poteto property tests & exhaustive invariants", () => {
  it("property: formatPtBrCompact preserves negative signs and never emits NaN/undefined", () => {
    const rng = mulberry32(6401);
    for (let i = 0; i < 200; i += 1) {
      const exp = rng() * 13 - 2;
      const mag = Math.pow(10, exp);
      const val = (rng() < 0.5 ? -1 : 1) * mag;
      const out = formatPtBrCompact(val, "");
      expect(out).not.toContain("NaN");
      expect(out).not.toContain("undefined");
      if (val <= -0.05) {
        expect(out.startsWith("-")).toBe(true);
      }
    }
    expect(formatPtBrCompact(0, "")).toBe("0");
  });

  it("property: escapeHtml neutralizes all HTML metacharacters across random inputs", () => {
    const rng = mulberry32(6402);
    const alphabet = `abcXYZ019<>&"'/ `;
    for (let i = 0; i < 100; i += 1) {
      let s = "";
      const len = 1 + Math.floor(rng() * 40);
      for (let j = 0; j < len; j += 1) {
        s += alphabet[Math.floor(rng() * alphabet.length)] ?? "";
      }
      const escaped = escapeHtml(s);
      expect(escaped).not.toContain("<");
      expect(escaped).not.toContain(">");
      expect(escaped).not.toContain('"');
    }
  });

  it("property: medianOf satisfies order-statistic invariants for odd, even, and empty arrays", () => {
    expect(medianOf([])).toBeNull();
    const rng = mulberry32(6403);
    for (let i = 0; i < 100; i += 1) {
      const n = 1 + Math.floor(rng() * 30);
      const arr = Array.from({ length: n }, () => Math.round((rng() - 0.5) * 10000) / 10);
      const med = medianOf(arr);
      expect(med).not.toBeNull();
      const sorted = [...arr].sort((a, b) => a - b);
      const expected =
        n % 2 === 1
          ? (sorted[(n - 1) / 2] ?? 0)
          : ((sorted[n / 2 - 1] ?? 0) + (sorted[n / 2] ?? 0)) / 2;
      expect(med).toBeCloseTo(expected, 9);
    }
  });

  it("property: parseUrlState/serializeUrlState round-trip is idempotent", () => {
    const rng = mulberry32(6404);
    const ufs = [null, "SP", "RJ", "MG", "BA", "AM"];
    const lenses = ["ouro", "pop", "crescimento", "caged_saldo"];
    for (let i = 0; i < 50; i += 1) {
      const state: UrlAppState = {
        uf: ufs[Math.floor(rng() * ufs.length)] ?? null,
        lensId: lenses[Math.floor(rng() * lenses.length)] ?? "ouro",
        mode: rng() < 0.5 ? "civ" : "atlas",
        pointsMode: rng() < 0.33 ? "on" : rng() < 0.5 ? "off" : "auto",
        turno: rng() < 0.5 ? "2010" : "2022",
        cityCd: rng() < 0.4 ? "3550308" : null,
        arranjoSlug: null,
        compareIds: rng() < 0.25 ? ["3550308", "3304557"] : null,
        camX: null,
        camY: null,
        camZ: null,
      };
      const href1 = serializeUrlState("http://localhost/", state);
      const parsed = parseUrlState(href1.split("?")[1] ?? "");
      const href2 = serializeUrlState("http://localhost/", parsed);
      expect(href2).toBe(href1);
    }
  });

  it("exhaustive: all 5,570 municipalities and 27 UFs in explorer_br.json satisfy structural & coordinate invariants", () => {
    const muns = parseExplorerDataset(brExplorer).municipios;
    expect(muns.length).toBe(5570);
    const seenUfs = new Set<string>();
    const seenCds = new Set<string>();
    for (const m of muns) {
      expect(m.cd_mun).toMatch(/^\d{7}$/);
      expect(seenCds.has(m.cd_mun)).toBe(false);
      seenCds.add(m.cd_mun);
      expect(m.uf).toBeDefined();
      expect(VALID_UFS.has(m.uf ?? "")).toBe(true);
      if (m.uf) seenUfs.add(m.uf);
      expect(Number.isFinite(m.x)).toBe(true);
      expect(Number.isFinite(m.y)).toBe(true);
      expect(Number.isFinite(m.pop) && m.pop > 0).toBe(true);
    }
    expect(seenUfs.size).toBe(27);
  });

  it("exhaustive: all 34 lenses in br/lenses_index.json resolve to 5 distinct colors and BR callouts stay finite", () => {
    expect(lensesIndex.lenses.length).toBe(34);
    for (const lens of lensesIndex.lenses) {
      for (const mode of ["atlas", "civ"] as const) {
        const colors = getPaletteColors(lens.palette, mode);
        expect(colors).toHaveLength(5);
        expect(new Set(colors).size).toBe(5);
      }
    }
    for (const uf of VALID_UFS) {
      const [rx, ry] = resolveBannerPos("BR", uf, 500, 400);
      expect(Number.isFinite(rx) && Number.isFinite(ry)).toBe(true);
      if (uf in BR_HUB_CALLOUT_OFFSETS) {
        expect(rx).not.toBe(500);
      }
    }
  });
});
