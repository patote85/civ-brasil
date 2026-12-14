import { describe, expect, it, vi } from "vitest";
import { renderGlobalAdvisors } from "./advisors/advisorsModal";
import type { ExplorerRow } from "./data";

describe("PR 71 Nano Banana 3 assets integration", () => {
  it("renderGlobalAdvisors renders advisor portrait avatars", () => {
    const rows: ExplorerRow[] = [
      {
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
      },
    ];
    const container = document.createElement("div");
    renderGlobalAdvisors(container, "ES", rows, vi.fn(), vi.fn());
    const imgs = container.querySelectorAll("img.advisor-avatar");
    expect(imgs.length).toBe(6);
    const srcs = Array.from(imgs).map((el) => el.getAttribute("src"));
    expect(new Set(srcs)).toEqual(
      new Set([
        "assets/advisors/econ.png",
        "assets/advisors/territory.png",
        "assets/advisors/culture.png",
        "assets/advisors/science.png",
        "assets/advisors/health.png",
        "assets/advisors/security.png",
      ]),
    );
    for (const img of imgs) {
      expect(img.getAttribute("style")).toBeNull();
    }
  });
});
