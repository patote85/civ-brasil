// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { attachSheetHandle } from "./city-view/mobileSheet";

describe("PR 42: Mobile bottom sheet drag-to-close handle", () => {
  it("does not close on short drag (<80px) and closes on >=80px downward swipe", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const onClose = vi.fn();
    attachSheetHandle(container, onClose);

    const handle = container.querySelector<HTMLButtonElement>('[data-testid="city-sheet-handle"]');
    expect(handle).not.toBeNull();

    handle?.dispatchEvent(new MouseEvent("pointerdown", { clientY: 100, bubbles: true }));
    handle?.dispatchEvent(new MouseEvent("pointermove", { clientY: 140, bubbles: true }));
    handle?.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();

    handle?.dispatchEvent(new MouseEvent("pointerdown", { clientY: 100, bubbles: true }));
    handle?.dispatchEvent(new MouseEvent("pointermove", { clientY: 210, bubbles: true }));
    handle?.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(container.style.transform).toBe("");
    container.remove();
  });
});
