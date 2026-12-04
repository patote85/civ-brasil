// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { extractMunMetric, scaleBrPopForTurno } from "./cartogram/cartogramLens";
import { buildLegendBuckets, type ExplorerRow, type PositionalLensData } from "./data";
import { todayIsoDate } from "./game/cityGame";
import { parseUrlState, serializeUrlState, type MapTurno, type PointsMode } from "./url-state/urlState";

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

describe("PR 51 — Poteto Property Tests & Invariantes", () => {
  it("propriedade: legenda com faixa Zero nunca gera '0 –' na faixa seguinte", () => {
    const rand = lcg(42);
    for (const unit of ["R$/hab", "matrículas", "km²", "leitos", "%"]) {
      for (let i = 0; i < 20; i++) {
        const b1 = Math.round(5 + rand() * 500);
        const b2 = b1 + Math.round(10 + rand() * 500);
        const b3 = b2 + Math.round(10 + rand() * 500);
        const max = b3 + Math.round(10 + rand() * 500);
        const lens: PositionalLensData = {
          id: "test",
          kind: "rate",
          unit,
          total: null,
          min: 0,
          max,
          breaks: [0, b1, b2, b3],
          values: [],
        };
        const stops = buildLegendBuckets(lens, "science", "atlas");
        expect(stops[0]?.label).toBe("Zero");
        expect(stops[1]?.label.startsWith("0 –")).toBe(false);
        expect(stops[1]?.label.startsWith("R$ 0 –")).toBe(false);
      }
    }
  });

  it("propriedade: todayIsoDate mantém data de America/Sao_Paulo às 21h30 BRT ao longo de 365 dias", () => {
    const baseUtc = Date.UTC(2026, 0, 2, 0, 30, 0); // 21:30 BRT do dia anterior
    for (let d = 0; d < 365; d++) {
      const dt = new Date(baseUtc + d * 86_400_000);
      const expectedPrev = new Date(dt.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
      expect(todayIsoDate(dt)).toBe(expectedPrev);
    }
  });

  it("propriedade: round-trip de parseUrlState/serializeUrlState preserva estado e omite padrões", () => {
    const ufs = ["BR", "SP", "AM", "PA", "MT", "PE"] as const;
    const modes = ["civ", "atlas"] as const;
    const pts: readonly PointsMode[] = ["auto", "on", "off"];
    const turnos: readonly MapTurno[] = ["2010", "2022"];

    for (const uf of ufs) {
      for (const mode of modes) {
        for (const pointsMode of pts) {
          for (const turno of turnos) {
            const href = serializeUrlState("https://civ-brasil.vercel.app/", {
              uf,
              lensId: "populacao",
              mode,
              pointsMode,
              turno,
              cityCd: null,
              camX: null,
              camY: null,
              camZ: null,
            });
            const parsed = parseUrlState(new URL(href).search);
            expect(parsed.uf ?? "BR").toBe(uf);
            expect(parsed.mode).toBe(mode);
            expect(parsed.pointsMode ?? "auto").toBe(pointsMode);
            expect(parsed.turno ?? "2022").toBe(turno);
            if (turno === "2022") expect(href).not.toContain("turno=");
            if (pointsMode === "auto") expect(href).not.toContain("pontos=");
            if (uf === "BR") expect(href).not.toContain("uf=");
          }
        }
      }
    }
  });

  it("propriedade: extractMunMetric e scaleBrPopForTurno nunca retornam NaN/Infinity e são monotônicos", () => {
    const rand = lcg(99);
    const lenses = [
      "ouro",
      "populacao",
      "densidade",
      "crescimento",
      "alfabetizacao",
      "idade_mediana",
      "desmatamento",
      "saude_preventiva",
    ];
    for (let i = 0; i < 50; i++) {
      const growth = -5 + rand() * 15;
      const pop = Math.round(1_000 + rand() * 5_000_000);
      const row: ExplorerRow = {
        cd_mun: "3550308",
        nome: "Teste",
        uf: "SP",
        regiao: "Sudeste",
        hex_idx: 0,
        x: 0,
        y: 0,
        pop,
        area_km2: 100 + rand() * 1000,
        densidade_hab_km2: pop / 500,
        pib_mil: pop * 30,
        pib_pc: 30_000,
        vinculos: pop * 0.3,
        mat_superior: null,
        ideb_medio: 5.5,
        leitos: 100,
        idhm: 0.75,
        gini: 0.45,
        participacao_pct: 70,
        homicidio_100k: 10,
        roubo_100k: 80,
        baixa_populacao: false,
        saneamento_pct: 80,
        bf_familias: 1000,
        receita_pc: 5000,
        autonomia_fiscal_pct: 40,
        banda_larga_dens: 30,
        banda_larga_acessos: 10_000,
        focos_calor: 10,
        mortalidade_infantil: 12.3,
        agua_rede_pct: 90,
        aerodromos_publicos: 0,
        caged_admissoes_12m: 5000,
        caged_saldo_12m: 200,
        ciencia_tec_pc: null,
        crescimento_2010_2022_pct: growth,
        idade_mediana: 33.5,
        alfabetizacao_pct: 95.0,
        desmatamento_prodes_km2: rand() * 50,
      };
      for (const lid of lenses) {
        const v = extractMunMetric(lid, { unit: "hab" }, row, 500, "2010");
        expect(v === null || Number.isFinite(v)).toBe(true);
      }

      const pop2010 = extractMunMetric("populacao", { unit: "hab" }, row, 500, "2010") ?? 0;
      if (growth > 0.2) expect(pop2010).toBeLessThan(pop);
      if (growth < -0.2) expect(pop2010).toBeGreaterThan(pop);

      const scaled = scaleBrPopForTurno(
        { id: "populacao", kind: "sum", unit: "hab", total: pop, min: pop, max: pop, breaks: [pop, pop, pop, pop], values: [pop] },
        { id: "crescimento", kind: "rate", unit: "% a.a.", total: null, min: growth, max: growth, breaks: [growth, growth, growth, growth], values: [growth] },
        "2010",
      );
      expect(Number.isFinite(scaled.values[0] ?? NaN)).toBe(true);
    }
  });
});
