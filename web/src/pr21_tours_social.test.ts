import { describe, expect, it, vi } from "vitest";
import { composeSocialPng } from "./export/socialPng";
import { renderTourCard } from "./tours/tourCard";
import { BRASIL_TOURS } from "./tours/tours";

describe("PR 21: Guided Tours (Histórias do Brasil) & Social PNG", () => {
  it("defines 6 valid deterministic tours covering BR and UFs", () => {
    expect(BRASIL_TOURS.length).toBeGreaterThanOrEqual(6);
    for (const tour of BRASIL_TOURS) {
      expect(tour.id.length).toBeGreaterThan(2);
      expect(tour.title.length).toBeGreaterThan(4);
      expect(tour.narrative.length).toBeGreaterThan(20);
      expect(tour.camX).toBeGreaterThanOrEqual(0);
      expect(tour.camX).toBeLessThanOrEqual(1000);
      expect(tour.camY).toBeGreaterThanOrEqual(0);
      expect(tour.camY).toBeLessThanOrEqual(700);
      expect(tour.camZ).toBeGreaterThanOrEqual(0.75);
      expect(tour.camZ).toBeLessThanOrEqual(7.0);
    }
  });

  it("renders floating tour card and navigates next/prev/close", () => {
    const host = document.createElement("aside");
    const onSelect = vi.fn();
    const onClose = vi.fn();
    renderTourCard(host, BRASIL_TOURS, 0, onSelect, onClose);

    expect(host.textContent).toContain(BRASIL_TOURS[0]?.title);
    host.querySelector<HTMLButtonElement>('[data-testid="tour-next-btn"]')?.click();
    expect(onSelect).toHaveBeenCalledWith(1);

    host.querySelector<HTMLButtonElement>('[data-testid="tour-close-btn"]')?.click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("composes a 1600x900 social PNG canvas with editorial header and footer", () => {
    const fakeCtx = {
      fillStyle: "",
      strokeStyle: "",
      font: "",
      textAlign: "left" as CanvasTextAlign,
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      drawImage: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
    };
    const fakeOutCanvas = {
      width: 0,
      height: 0,
      getContext: () => fakeCtx as unknown as CanvasRenderingContext2D,
    } as unknown as HTMLCanvasElement;
    const sourceCanvas = {
      width: 1200,
      height: 700,
    } as unknown as HTMLCanvasElement;

    const out = composeSocialPng(
      sourceCanvas,
      {
        scopeLabel: "Brasil · 27 UFs · H3 res 3",
        lensCivName: "Ouro",
        lensBrName: "PIB per capita",
        sourceLabel: "IBGE · PIB dos Municípios",
        anoRef: 2021,
      },
      () => fakeOutCanvas,
    );

    expect(out.width).toBe(1600);
    expect(out.height).toBe(900);
    expect(fakeCtx.drawImage).toHaveBeenCalledTimes(1);
    const drawnTexts = fakeCtx.fillText.mock.calls.map((c) => String(c[0]));
    expect(drawnTexts.some((t) => t.includes("civ-brasil"))).toBe(true);
    expect(drawnTexts.some((t) => t.includes("Ouro"))).toBe(true);
    expect(drawnTexts.some((t) => t.includes("IBGE"))).toBe(true);
  });
});
