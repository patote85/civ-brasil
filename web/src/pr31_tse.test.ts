// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  formatVotePct,
  populateTseElectionsSection,
  type TseElectionsDataset,
} from "./city-view/eleicoesSection";

const SAMPLE_DATASET: TseElectionsDataset = {
  fonte: "TSE — Repositório de Dados Eleitorais (2024/2026)",
  anos: { pf: 2024, gv: 2026, pr: 2026 },
  mun_count: 2,
  m: {
    "3550308": {
      pf: {
        t: 2,
        c: [
          ["Ricardo Nunes", "MDB", 59.35],
          ["Guilherme Boulos", "PSOL", 40.65],
        ],
      },
      gv: {
        t: 1,
        c: [
          ["Tarcísio", "REPUBLICANOS", 52.76],
          ["Fernando Haddad", "PT", 46.09],
          ["Vivian Mendes", "UP", 0.46],
        ],
      },
      pr: {
        t: 2,
        c: [
          ["Lula", "PT", 55.5],
          ["Flavio Bolsonaro", "PL", 44.5],
        ],
      },
    },
    "5300108": {
      gv: {
        t: 2,
        c: [
          ["Celina Leão", "PP", 57.18],
          ["Leandro Grass", "PT", 42.82],
        ],
      },
      pr: {
        t: 2,
        c: [
          ["Flavio Bolsonaro", "PL", 54.28],
          ["Lula", "PT", 45.72],
        ],
      },
    },
  },
};

describe("PR 31 — Eleições Executivo (TSE)", () => {
  it("formats vote percentages in pt-BR with 2 decimals", () => {
    expect(formatVotePct(59.35)).toBe("59,35%");
    expect(formatVotePct(55.5)).toBe("55,50%");
    expect(formatVotePct(0.46)).toBe("0,46%");
  });

  it("renders Prefeito, Governador and Presidente with top 3 candidates, party and percentage", () => {
    const section = document.createElement("section");
    populateTseElectionsSection(section, "3550308", SAMPLE_DATASET);

    const pf = section.querySelector('[data-testid="tse-race-pf"]');
    const gv = section.querySelector('[data-testid="tse-race-gv"]');
    const pr = section.querySelector('[data-testid="tse-race-pr"]');

    expect(pf?.textContent).toContain("Prefeito (2024)");
    expect(pf?.textContent).toContain("2º turno");
    expect(pf?.textContent).toContain("Ricardo Nunes");
    expect(pf?.textContent).toContain("MDB");
    expect(pf?.textContent).toContain("59,35%");

    expect(gv?.textContent).toContain("Governador (2026)");
    expect(gv?.textContent).toContain("1º turno");
    expect(gv?.querySelectorAll(".tse-cand-item").length).toBe(3);
    expect(gv?.textContent).toContain("Vivian Mendes");

    expect(pr?.textContent).toContain("Presidente (2026)");
    expect(pr?.textContent).toContain("2º turno");
    expect(pr?.textContent).toContain("55,50%");
  });

  it("handles Brasília (DF) without municipal Prefeito race gracefully", () => {
    const section = document.createElement("section");
    populateTseElectionsSection(section, "5300108", SAMPLE_DATASET);

    const pf = section.querySelector('[data-testid="tse-race-pf"]');
    const gv = section.querySelector('[data-testid="tse-race-gv"]');

    expect(pf?.textContent).toContain("Não aplicável");
    expect(gv?.textContent).toContain("Celina Leão");
    expect(gv?.textContent).toContain("PP");
  });
});
