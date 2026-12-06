import { formatPtBrCompact, normalizeSearchText, type ExplorerRow } from "../data";
import { escapeHtml } from "../ui";
import { BR_UF_NAMES, type BrUfSummary } from "./brData";

export interface UfSearchMatch {
  readonly uf: string;
  readonly name: string;
}

export function searchUfs(query: string): readonly UfSearchMatch[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  const matches: UfSearchMatch[] = [];
  for (const [uf, name] of Object.entries(BR_UF_NAMES)) {
    const ufNorm = normalizeSearchText(uf);
    const nameNorm = normalizeSearchText(name);
    if (ufNorm === norm || nameNorm.includes(norm) || ufNorm.startsWith(norm)) {
      matches.push({ uf, name });
    }
  }
  matches.sort((a, b) => {
    const aExact = normalizeSearchText(a.uf) === norm || normalizeSearchText(a.name) === norm ? 0 : 1;
    const bExact = normalizeSearchText(b.uf) === norm || normalizeSearchText(b.name) === norm ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return a.name.localeCompare(b.name, "pt-BR");
  });
  return matches.slice(0, 5);
}

export function renderStateView(
  container: HTMLElement,
  ufCode: string,
  allUfs: readonly BrUfSummary[],
  munRows: readonly ExplorerRow[],
  onSelectCity: (row: ExplorerRow) => void,
  onClose: () => void,
): void {
  const summary = allUfs.find((u) => u.uf === ufCode);
  const ufName = BR_UF_NAMES[ufCode] ?? summary?.nome ?? ufCode;
  const ufRows = munRows.filter((r) => (r.uf ?? "").toUpperCase() === ufCode);

  const ufPibPc = (u: BrUfSummary): number => (u.pop > 0 ? (u.pib_mil * 1000) / u.pop : 0);
  const popSorted = [...allUfs].sort((a, b) => b.pop - a.pop);
  const pibPcSorted = [...allUfs].sort((a, b) => ufPibPc(b) - ufPibPc(a));
  const rankPop = summary ? popSorted.findIndex((u) => u.uf === ufCode) + 1 : 0;
  const rankPibPc = summary ? pibPcSorted.findIndex((u) => u.uf === ufCode) + 1 : 0;

  const topCities = [...ufRows].sort((a, b) => b.pop - a.pop).slice(0, 5);

  const rankBadgeHtml =
    summary && rankPop > 0
      ? `<div class="city-rank-badge" data-testid="state-rank-badge">#${rankPop} de 27 no BR (Pop.) · #${rankPibPc} PIB/hab</div>`
      : "";

  const statsHtml = summary
    ? `
    <div class="city-stats-grid">
      <div class="city-stat-card"><span class="city-stat-label">População (2022)</span><strong class="city-stat-value">${summary.pop.toLocaleString("pt-BR")} hab.</strong></div>
      <div class="city-stat-card"><span class="city-stat-label">Ouro (PIB)</span><strong class="city-stat-value">${escapeHtml(formatPtBrCompact(summary.pib_mil, "R$ mil"))}</strong></div>
      <div class="city-stat-card"><span class="city-stat-label">PIB per capita</span><strong class="city-stat-value">R$ ${Math.round(ufPibPc(summary)).toLocaleString("pt-BR")}</strong></div>
      <div class="city-stat-card"><span class="city-stat-label">Municípios</span><strong class="city-stat-value">${summary.mun_count.toLocaleString("pt-BR")}</strong></div>
      <div class="city-stat-card"><span class="city-stat-label">Área Territorial</span><strong class="city-stat-value">${summary.area_km2.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} km²</strong></div>
    </div>`
    : `<p class="city-empty">Resumo estadual indisponível.</p>`;

  const topCitiesHtml =
    topCities.length > 0
      ? `
    <section class="city-section">
      <h3 class="city-section-title">Maiores Cidades de ${escapeHtml(ufName)}</h3>
      <ul class="city-districts-list">
        ${topCities
          .map(
            (c) => `
          <li class="city-district-item">
            <button type="button" class="action-btn state-city-jump" data-cd-mun="${escapeHtml(c.cd_mun)}" style="width:100%;display:flex;justify-content:space-between;align-items:center;">
              <span>${escapeHtml(c.nome)}</span>
              <span>${escapeHtml(formatPtBrCompact(c.pop, "habitantes"))} · ${escapeHtml(formatPtBrCompact(c.pib_mil, "R$ mil"))}</span>
            </button>
          </li>`,
          )
          .join("")}
      </ul>
    </section>`
      : "";

  container.innerHTML = `
    <div class="city-header">
      <div>
        <h2 class="city-title">${escapeHtml(ufName)} (${escapeHtml(ufCode)})</h2>
        <div class="city-subtitle">Perfil Estadual · 27 UFs</div>
        ${rankBadgeHtml}
      </div>
      <div class="city-header-actions">
        <button type="button" class="action-btn" id="btn-close-state-view" aria-label="Fechar Perfil do Estado">Fechar</button>
      </div>
    </div>
    <section class="city-section">
      ${statsHtml}
    </section>
    ${topCitiesHtml}
  `;

  container.querySelector("#btn-close-state-view")?.addEventListener("click", onClose);
  container.querySelectorAll<HTMLButtonElement>(".state-city-jump").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cd = btn.dataset.cdMun;
      const found = ufRows.find((r) => r.cd_mun === cd);
      if (found) onSelectCity(found);
    });
  });
}
