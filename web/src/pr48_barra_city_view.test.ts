// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { attachCityTabs } from "./city-view/cityTabs";

describe("PR 48 — Aba Resumo no City View", () => {
  it("abre na aba Resumo mostrando apenas a primeira seção e revela tudo ao clicar em Tudo", () => {
    const container = document.createElement("div");
    const hero = document.createElement("div");
    container.appendChild(hero);

    for (const tab of ["econ", "social", "civic"]) {
      const sec = document.createElement("section");
      sec.className = "city-section";
      sec.dataset.cityTab = tab;
      container.appendChild(sec);
    }

    attachCityTabs(container, hero, "resumo");
    const resumoBtn = container.querySelector('[data-testid="city-tab-resumo"]');
    expect(resumoBtn?.classList.contains("active")).toBe(true);

    const secs = container.querySelectorAll(".city-section");
    expect(secs[0]?.classList.contains("hidden")).toBe(false);
    expect(secs[1]?.classList.contains("hidden")).toBe(true);
    expect(secs[2]?.classList.contains("hidden")).toBe(true);

    container.querySelector<HTMLButtonElement>('[data-testid="city-tab-all"]')?.click();
    expect(secs[1]?.classList.contains("hidden")).toBe(false);
    expect(secs[2]?.classList.contains("hidden")).toBe(false);
  });
});
