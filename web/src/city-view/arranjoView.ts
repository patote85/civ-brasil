import { formatPtBrCompact, type ArranjoProfile, type ConselheiroMessage } from "../data";
import { escapeHtml } from "../ui";

export function renderArranjoView(
  container: HTMLElement,
  arranjo: ArranjoProfile,
  onSelectUf: (uf: string) => void,
  onClose: () => void,
  conselheiros?: readonly ConselheiroMessage[],
): void {
  const highlightsHtml = arranjo.top_lenses
    .map(
      (h) => `
      <div class="city-card">
        <div class="city-card-title">${escapeHtml(h.label)}</div>
        <div class="city-card-val">${h.ratio.toFixed(2).replace(".", ",")}× média BR</div>
      </div>`,
    )
    .join("");

  const munsHtml = arranjo.municipios
    .map(
      (m) => `
      <li class="city-list-item">
        <span>${escapeHtml(m.nome)} (${escapeHtml(m.uf)})${m.is_nucleo ? " · Núcleo" : ""}</span>
        <strong>${escapeHtml(formatPtBrCompact(m.pop, "habitantes"))}</strong>
      </li>`,
    )
    .join("");

  const conselheirosHtml =
    conselheiros && conselheiros.length > 0
      ? `
    <section class="city-section">
      <h3>Conselheiros do Civ (Núcleo)</h3>
      <ul class="city-list" data-testid="conselheiros-list">
        ${conselheiros
          .map(
            (msg) => `
          <li class="city-list-item">
            <strong>${escapeHtml(msg.titulo)}:</strong>
            <span>${escapeHtml(msg.texto)}</span>
          </li>`,
          )
          .join("")}
      </ul>
    </section>`
      : "";

  const primaryUf = arranjo.ufs[0] ?? "SP";

  container.innerHTML = `
    <div class="city-drawer-header">
      <div>
        <h2>Arranjo ${escapeHtml(arranjo.nome)}</h2>
        <div class="city-subtitle">${arranjo.mun_count} municípios · UFs: ${escapeHtml(arranjo.ufs.join(", "))}</div>
      </div>
      <button type="button" class="action-btn" id="btn-close-arranjo">Voltar p/ mapa</button>
    </div>

    <div class="city-kpis">
      <div class="city-kpi"><span>População</span><strong>${escapeHtml(formatPtBrCompact(arranjo.pop, "habitantes"))}</strong></div>
      <div class="city-kpi"><span>Ouro (PIB)</span><strong>${escapeHtml(formatPtBrCompact(arranjo.pib_mil, "R$ mil"))}</strong></div>
    </div>

    <section class="city-section">
      <h3>Top 5 destaques vs média nacional</h3>
      <div class="city-grid">${highlightsHtml}</div>
    </section>

    ${conselheirosHtml}

    <section class="city-section">
      <h3>Municípios do Arranjo (${arranjo.mun_count})</h3>
      <ul class="city-list">${munsHtml}</ul>
    </section>

    <div class="city-actions">
      <button type="button" class="action-btn" id="btn-arranjo-uf">Explorar UF ${escapeHtml(primaryUf)} no mapa</button>
    </div>
  `;

  container.querySelector("#btn-close-arranjo")?.addEventListener("click", onClose);
  container.querySelector("#btn-arranjo-uf")?.addEventListener("click", () => {
    onSelectUf(primaryUf);
  });
}
