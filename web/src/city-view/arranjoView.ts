import type { CityRankSummary } from "../compare/compare";
import {
  formatPtBrCompact,
  type ArranjoProfile,
  type ConselheiroMessage,
  type ExplorerRow,
} from "../data";
import { escapeHtml } from "../ui";
import { mountTseElectionsSection } from "./eleicoesSection";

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

export function renderBrMunView(
  container: HTMLElement,
  row: ExplorerRow,
  arranjo: ArranjoProfile | null,
  onOpenArranjo: (slug: string) => void,
  onClose: () => void,
  conselheiros?: readonly ConselheiroMessage[],
  ranks?: CityRankSummary | null,
  onCompare?: () => void,
): void {
  const fmt = (val: number | null | undefined, unit: string): string => {
    if (val === null || val === undefined || !Number.isFinite(val)) return "—";
    if (unit === "R$") return `R$ ${Math.round(val).toLocaleString("pt-BR")}`;
    if (unit === "nota") return val.toFixed(1).replace(".", ",");
    return formatPtBrCompact(val, unit);
  };

  const kpis: readonly [string, string][] = [
    ["População (2022)", fmt(row.pop, "habitantes")],
    ["PIB (2021)", fmt(row.pib_mil, "R$ mil")],
    ["PIB per capita", fmt(row.pib_pc, "R$")],
    ["Receita/hab (SICONFI)", fmt(row.receita_pc, "R$")],
    ["Autonomia Fiscal", fmt(row.autonomia_fiscal_pct, "%")],
    ["Vínculos RAIS", fmt(row.vinculos, "vínculos")],
    ["Saldo CAGED (12m)", fmt(row.caged_saldo_12m, "vagas")],
    ["C&T / hab (STN)", fmt(row.ciencia_tec_pc, "R$")],
    ["Banda Larga (ANATEL)", fmt(row.banda_larga_dens, "/100 hab")],
    ["IDHM (2010)", fmt(row.idhm, "índice")],
    ["Gini (2010)", fmt(row.gini, "índice")],
    ["IDEB Médio", fmt(row.ideb_medio, "nota")],
    ["Leitos CNES", fmt(row.leitos, "leitos")],
    ["Mort. Infantil", fmt(row.mortalidade_infantil, "/1k")],
    ["Saneamento", fmt(row.saneamento_pct, "%")],
    ["Água (Rede 2022)", fmt(row.agua_rede_pct, "%")],
    ["Aeródromos (ANAC)", fmt(row.aerodromos_publicos, "aeródromos")],
    ["Focos Calor (2025)", fmt(row.focos_calor, "focos")],
    ["Bolsa Família", fmt(row.bf_familias, "famílias")],
    ["Part. TSE (2024)", fmt(row.participacao_pct, "%")],
    ["Homicídios/100k", fmt(row.homicidio_100k, "/100k")],
  ];

  const kpisHtml = kpis
    .map(
      ([label, value]) => `
      <div class="city-kpi">
        <span>${escapeHtml(label)}</span>
        <strong>${escapeHtml(value)}</strong>
      </div>`,
    )
    .join("");

  const conselheirosHtml =
    conselheiros && conselheiros.length > 0
      ? `
    <section class="city-section">
      <h3>Conselheiros do Civ</h3>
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

  const arranjoHtml = arranjo
    ? `<div class="city-actions">
        <button type="button" class="action-btn" id="btn-open-mun-arranjo">
          Abrir Arranjo ${escapeHtml(arranjo.nome)} (${arranjo.mun_count} mun.)
        </button>
      </div>`
    : "";

  const rankHtml = ranks
    ? `<div class="city-rank-badge" data-testid="city-rank-badge">#${ranks.rankPopUf} de ${ranks.totalUf} em ${escapeHtml(ranks.uf || row.uf || "")} · #${ranks.rankPopBr} de ${ranks.totalBr.toLocaleString("pt-BR")} no BR (Pop.) · #${ranks.rankPibPcUf} PIB/hab</div>`
    : "";
  const compareBtnHtml = onCompare
    ? `<button type="button" class="action-btn" data-testid="btn-city-compare">Comparar…</button>`
    : "";

  container.innerHTML = `
    <div class="city-drawer-header">
      <div>
        <h2>${escapeHtml(row.nome)} (${escapeHtml(row.uf ?? "")})</h2>
        <div class="city-subtitle">IBGE ${escapeHtml(row.cd_mun)}${row.regiao ? ` · Região ${escapeHtml(row.regiao)}` : ""}${row.baixa_populacao ? " · < 20k hab" : ""}</div>
        ${rankHtml}
      </div>
      <div class="city-header-actions">
        ${compareBtnHtml}
        <button type="button" class="action-btn" id="btn-close-br-mun">Voltar p/ mapa</button>
      </div>
    </div>

    <div class="city-kpis">${kpisHtml}</div>

    ${conselheirosHtml}
    ${arranjoHtml}
  `;

  const tseSection = mountTseElectionsSection(container, row.cd_mun);
  const kpisEl = container.querySelector(".city-kpis");
  if (kpisEl) {
    kpisEl.after(tseSection);
  }

  container.querySelector("#btn-close-br-mun")?.addEventListener("click", onClose);
  if (onCompare) {
    container.querySelector('[data-testid="btn-city-compare"]')?.addEventListener("click", onCompare);
  }
  if (arranjo) {
    container.querySelector("#btn-open-mun-arranjo")?.addEventListener("click", () => {
      onOpenArranjo(arranjo.slug);
    });
  }
}
