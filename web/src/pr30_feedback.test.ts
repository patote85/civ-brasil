// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  FEEDBACK_TARGET_EMAIL,
  buildFeedbackMailtoUrl,
  renderFeedbackModal,
  validateFeedback,
} from "./feedback/feedbackModal";

describe("PR 30 — Seção de Avaliação e Sugestões", () => {
  it("targets patote+civBrasil@mail.grok.com and validates required identification fields", () => {
    expect(FEEDBACK_TARGET_EMAIL).toBe("patote+civBrasil@mail.grok.com");
    expect(
      validateFeedback({
        name: "A",
        email: "a@b.com",
        rating: 5,
        category: "Sugestão",
        message: "Ótimo mapa!",
        context: "BR",
      }).ok,
    ).toBe(false);
    expect(
      validateFeedback({
        name: "Ana",
        email: "invalido",
        rating: 5,
        category: "Sugestão",
        message: "Ótimo mapa!",
        context: "BR",
      }).ok,
    ).toBe(false);
    expect(
      validateFeedback({
        name: "Ana",
        email: "ana@exemplo.com",
        rating: 5,
        category: "Sugestão",
        message: "Excelente experiência!",
        context: "BR",
      }).ok,
    ).toBe(true);
  });

  it("builds a mailto URL addressed to patote+civBrasil@mail.grok.com", () => {
    const url = buildFeedbackMailtoUrl({
      name: "Carlos",
      email: "carlos@exemplo.com",
      rating: 4,
      category: "Experiência / UX do mapa",
      message: "Quero 1 hex por cidade.",
      context: "Escopo: SP",
    });
    expect(url.startsWith("mailto:patote+civBrasil@mail.grok.com?")).toBe(true);
    expect(decodeURIComponent(url)).toContain("Carlos");
    expect(decodeURIComponent(url)).toContain("4/5");
  });

  it("submits identified feedback through submitter and renders confirmation", async () => {
    const container = document.createElement("div");
    const submitter = vi.fn().mockResolvedValue({ ok: true, delivered: true });
    renderFeedbackModal(container, "Escopo: BR", () => {}, submitter);

    const nameInput = container.querySelector<HTMLInputElement>("#feedback-name");
    const emailInput = container.querySelector<HTMLInputElement>("#feedback-email");
    const msgArea = container.querySelector<HTMLTextAreaElement>("#feedback-message");
    const star4 = container.querySelector<HTMLButtonElement>('[data-rating="4"]');
    const form = container.querySelector<HTMLFormElement>("form");

    expect(nameInput && emailInput && msgArea && star4 && form).toBeTruthy();
    if (!nameInput || !emailInput || !msgArea || !star4 || !form) return;

    nameInput.value = "Patote";
    emailInput.value = "patote@exemplo.com";
    star4.click();
    msgArea.value = "Sugestão de 1 hexágono por cidade.";
    form.dispatchEvent(new Event("submit", { cancelable: true }));

    await new Promise((r) => setTimeout(r, 10));
    expect(submitter).toHaveBeenCalledTimes(1);
    expect(submitter.mock.calls[0]?.[0]).toMatchObject({
      name: "Patote",
      email: "patote@exemplo.com",
      rating: 4,
    });
    const status = container.querySelector("#feedback-status");
    expect(status?.textContent).toContain("patote+civBrasil@mail.grok.com");
  });
});
