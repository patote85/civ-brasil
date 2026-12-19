// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderFeedbackModal } from "./feedback/feedbackModal";
import { populateTseElectionsSection } from "./city-view/eleicoesSection";

describe("PR 81 — Privacy (LGPD) & frontend defense-in-depth", () => {
  it("feedbackModal does not persist identity in localStorage unless opt-in checkbox is checked", async () => {
    window.localStorage.clear();
    const submitter = vi.fn().mockResolvedValue({ ok: true, delivered: true });
    const host = document.createElement("div");
    renderFeedbackModal(host, "Escopo: BR · Lente: terreno", vi.fn(), submitter);

    const chk = host.querySelector<HTMLInputElement>("#feedback-remember");
    expect(chk).not.toBeNull();
    expect(chk?.checked).toBe(false);

    (host.querySelector("#feedback-name") as HTMLInputElement).value = "João Teste";
    (host.querySelector("#feedback-email") as HTMLInputElement).value = "joao@example.com";
    (host.querySelector("#feedback-message") as HTMLTextAreaElement).value = "Mensagem de teste válida.";
    host.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));

    await Promise.resolve();
    expect(window.localStorage.getItem("civbr_feedback_identity_v1")).toBeNull();
  });

  it("populateTseElectionsSection ignores prototype keys like constructor or toString", () => {
    const sec = document.createElement("section");
    populateTseElectionsSection(sec, "toString", {
      fonte: "TSE",
      anos: { pf: 2024, gv: 2026, pr: 2026 },
      mun_count: 0,
      m: {},
    });
    expect(sec.textContent).toContain("indisponíveis");
  });
});
