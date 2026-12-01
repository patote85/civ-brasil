import { describe, expect, it, vi } from "vitest";
import { computePinchZoom, renderHelpModal, zoomAtPoint } from "./help/helpModal";

describe("PR 14 Help Modal and Navigation Controls", () => {
  it("renders all 3 control sections, shortcuts and repository link", () => {
    const host = document.createElement("div");
    const onClose = vi.fn();
    renderHelpModal(host, onClose);

    expect(host.textContent).toContain("Mover");
    expect(host.textContent).toContain("Explorar");
    expect(host.textContent).toContain("Painéis");
    expect(host.textContent).toContain("WASD");
    expect(host.textContent).toContain("Shift+L");
    expect(host.textContent).toContain("Almanaque");

    const closeBtn = host.querySelector<HTMLButtonElement>('[data-testid="help-close"]');
    expect(closeBtn).not.toBeNull();
    closeBtn?.click();
    expect(onClose).toHaveBeenCalledTimes(1);

    const repoLink = host.querySelector<HTMLAnchorElement>('a[href^="https://github.com/"]');
    expect(repoLink).not.toBeNull();
  });

  it("computes clamped pinch zoom factor from two-finger distance", () => {
    expect(computePinchZoom(100, 200, 1.0)).toBeCloseTo(2.0, 4);
    expect(computePinchZoom(100, 1000, 2.0)).toBe(7.0);
    expect(computePinchZoom(200, 20, 1.0)).toBe(0.75);
    expect(computePinchZoom(0, 100, 1.5)).toBe(1.5);
  });

  it("keeps world point stationary under cursor during double-click zoom", () => {
    const cam = { x: 500, y: 350, zoom: 1.0 };
    const next = zoomAtPoint(cam, 620, 410, 1.8);
    expect(next.zoom).toBe(1.8);
    // Camera moves toward target point so target stays anchored under cursor
    expect(next.x).toBeGreaterThan(500);
    expect(next.y).toBeGreaterThan(350);
  });
});
