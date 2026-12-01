import { describe, expect, it, vi } from "vitest";
import { renderAlmanac } from "./almanac/almanac";
import { TERRAIN_LENS_META } from "./art/terrain";
import type { UfGridDataset } from "./data";

function makeGrid(): UfGridDataset {
  return {
    uf: "BR",
    resolution: 3,
    hex_count: 1,
    mun_count: 5570,
    total_area_km2: 8515767,
    hex_offsets: [
      [0, -7],
      [6, -3.5],
      [6, 3.5],
      [0, 7],
      [-6, 3.5],
      [-6, -3.5],
    ],
    yields: {
      pop: 203080756,
      pib_mil: 9012142000,
      vab_ind_mil: 1800000000,
      vab_agro_mil: 600000000,
      vab_serv_mil: 5000000000,
      vab_adm_mil: 1600000000,
    },
    hubs: [],
    municipios: ["São Paulo"],
    h3: ["83a8100ffffffff"],
    cx: [500],
    cy: [350],
    area_km2: [12000],
    mun_idx: [[0]],
  };
}

describe("PR 15 Almanac / Civilopedia (7 tabs)", () => {
  it("renders all 7 tabs, switches content, highlights active lens, and jumps to UF", () => {
    const host = document.createElement("div");
    const onSelectUf = vi.fn();
    const onClose = vi.fn();

    renderAlmanac(host, makeGrid(), null, onClose, {
      initialTab: "lentes",
      activeLensId: "terreno",
      lenses: [TERRAIN_LENS_META],
      ufs: [
        {
          uf: "AM",
          nome: "Amazonas",
          mun_count: 62,
          hex_count: 6256,
          pop: 3941613,
          pib_mil: 131531000,
          area_km2: 1559167,
          cx: 280,
          cy: 190,
        },
      ],
      onSelectUf,
    });

    const tabs = host.querySelectorAll<HTMLButtonElement>('[data-testid^="almanac-tab-"]');
    expect(tabs.length).toBe(7);

    // Highlighted active lens in Lentes tab
    expect(host.querySelector(".almanac-lens-card.highlighted")?.textContent).toContain("Terreno");

    // Switch to Rendimentos tab
    host.querySelector<HTMLButtonElement>('[data-testid="almanac-tab-rendimentos"]')?.click();
    expect(host.textContent).toContain("Ouro (PIB)");
    expect(host.textContent).toContain("renda domiciliar");

    // Switch to Terreno tab
    host.querySelector<HTMLButtonElement>('[data-testid="almanac-tab-terreno"]')?.click();
    expect(host.textContent).toContain("Caatinga");
    expect(host.textContent).toContain("Pantanal");

    // Switch to Estados tab and jump to AM
    host.querySelector<HTMLButtonElement>('[data-testid="almanac-tab-estados"]')?.click();
    expect(host.textContent).toContain("Amazonas");
    host.querySelector<HTMLButtonElement>('[data-testid="almanac-uf-AM"]')?.click();
    expect(onSelectUf).toHaveBeenCalledWith("AM");
  });
});
