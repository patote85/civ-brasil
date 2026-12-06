import { describe, expect, it } from "vitest";
import { composeCityCardPng } from "./export/socialPng";

describe("PR 69 social city card & mobile polish", () => {
  it("composeCityCardPng renders a 1200x630 city profile card", () => {
    const calls: string[] = [];
    const fakeCtx = {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textAlign: "left",
      fillRect: () => calls.push("fillRect"),
      strokeRect: () => calls.push("strokeRect"),
      fillText: (t: string) => calls.push(`text:${t}`),
    };
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => fakeCtx,
    } as unknown as HTMLCanvasElement;

    const out = composeCityCardPng(
      {
        nome: "Vitória",
        uf: "ES",
        pop: 322869,
        pibMil: 31400000,
        pibPc: 97250,
        axes: [
          { label: "Economia", score: 100 },
          { label: "Educação", score: 68 },
          { label: "Saúde", score: 92 },
          { label: "Saneamento", score: 96 },
          { label: "Segurança", score: 67 },
        ],
      },
      () => fakeCanvas,
    );

    expect(out.width).toBe(1200);
    expect(out.height).toBe(630);
    expect(calls).toContain("text:Vitória (ES)");
    expect(calls).toContain("text:100/100");
  });
});
