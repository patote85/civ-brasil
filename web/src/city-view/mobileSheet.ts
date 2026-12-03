export function attachSheetHandle(container: HTMLElement, onClose: () => void): void {
  const existing = container.querySelector('[data-testid="city-sheet-handle"]');
  if (existing) existing.remove();

  const handle = document.createElement("div");
  handle.className = "city-sheet-handle";
  handle.dataset.testid = "city-sheet-handle";
  handle.setAttribute("aria-label", "Arrastar para fechar painel");
  handle.innerHTML = '<span class="city-sheet-pill"></span>';

  let startY: number | null = null;
  let lastDy = 0;

  const begin = (y: number): void => {
    startY = y;
    lastDy = 0;
  };

  const move = (y: number): void => {
    if (startY === null) return;
    lastDy = Math.max(0, y - startY);
    container.style.transform = lastDy > 0 ? `translateY(${lastDy}px)` : "";
  };

  const finish = (): void => {
    if (startY === null) return;
    const dy = lastDy;
    startY = null;
    lastDy = 0;
    container.style.transform = "";
    if (dy >= 80) {
      onClose();
    }
  };

  handle.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      if (t) begin(t.clientY);
    },
    { passive: true },
  );
  handle.addEventListener(
    "touchmove",
    (e) => {
      const t = e.touches[0];
      if (t) move(t.clientY);
    },
    { passive: true },
  );
  handle.addEventListener("touchend", finish);
  handle.addEventListener("touchcancel", finish);

  handle.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") begin(e.clientY);
  });
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch" && startY !== null) move(e.clientY);
  });
  window.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "touch") finish();
  });
  window.addEventListener("pointercancel", finish);

  container.prepend(handle);
}
