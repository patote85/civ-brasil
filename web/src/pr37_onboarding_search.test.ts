// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  WELCOME_STORAGE_KEY,
  markWelcomeDismissed,
  renderWelcomeCard,
  shouldShowWelcome,
} from "./onboarding/welcomeCard";

describe("PR 37 — Primeira visita guiada (3 passos)", () => {
  it("shows welcome card only on first visit without deep-link params and persists dismissal", () => {
    window.localStorage.clear();
    expect(shouldShowWelcome("", window.localStorage)).toBe(true);
    expect(shouldShowWelcome("?uf=SP&cidade=3550308", window.localStorage)).toBe(false);
    expect(shouldShowWelcome("?comparar=3548500,3541000", window.localStorage)).toBe(false);

    markWelcomeDismissed(window.localStorage);
    expect(window.localStorage.getItem(WELCOME_STORAGE_KEY)).toBe("1");
    expect(shouldShowWelcome("", window.localStorage)).toBe(false);
  });

  it("renders 3 actionable steps and wires callbacks", () => {
    const el = document.createElement("aside");
    const onDismiss = vi.fn();
    const onOpenSearch = vi.fn();
    renderWelcomeCard(el, {
      onExploreLenses: vi.fn(),
      onOpenSearch,
      onOpenTours: vi.fn(),
      onDismiss,
    });

    expect(el.querySelectorAll(".welcome-steps li").length).toBe(3);
    el.querySelector<HTMLButtonElement>("#btn-welcome-dismiss")?.click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
