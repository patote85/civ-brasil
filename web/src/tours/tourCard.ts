import type { BrasilTour } from "./tours";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderTourCard(
  container: HTMLElement,
  tours: readonly BrasilTour[],
  activeIdx: number,
  onSelect: (index: number) => void,
  onClose: () => void,
): void {
  const safeIdx = Math.max(0, Math.min(tours.length - 1, activeIdx));
  const tour = tours[safeIdx];
  if (!tour) return;

  const prevIdx = (safeIdx - 1 + tours.length) % tours.length;
  const nextIdx = (safeIdx + 1) % tours.length;

  const pillsHtml = tours
    .map(
      (t, i) =>
        `<button type="button" class="tour-dot ${i === safeIdx ? "active" : ""}" data-tour-idx="${i}" title="${escapeHtml(t.title)}">${i + 1}</button>`,
    )
    .join("");

  container.innerHTML = `
    <div class="tour-card-header">
      <div>
        <div class="tour-kicker">História ${safeIdx + 1} de ${tours.length} · ${escapeHtml(tour.subtitle)}</div>
        <h3 class="tour-title">${escapeHtml(tour.title)}</h3>
      </div>
      <button type="button" class="action-btn" data-testid="tour-close-btn" aria-label="Fechar tour">✕</button>
    </div>
    <p class="tour-narrative">${escapeHtml(tour.narrative)}</p>
    <div class="tour-source">${escapeHtml(tour.sourceHint)}</div>
    <div class="tour-footer">
      <div class="tour-dots">${pillsHtml}</div>
      <div class="tour-nav">
        <button type="button" class="action-btn" data-testid="tour-prev-btn">← Anterior</button>
        <button type="button" class="action-btn" data-testid="tour-next-btn">Próxima →</button>
      </div>
    </div>
  `;

  container.querySelector('[data-testid="tour-close-btn"]')?.addEventListener("click", onClose);
  container
    .querySelector('[data-testid="tour-prev-btn"]')
    ?.addEventListener("click", () => onSelect(prevIdx));
  container
    .querySelector('[data-testid="tour-next-btn"]')
    ?.addEventListener("click", () => onSelect(nextIdx));

  container.querySelectorAll<HTMLButtonElement>("[data-tour-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.tourIdx);
      if (Number.isInteger(idx)) onSelect(idx);
    });
  });
}
