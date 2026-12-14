import type { CityRankSummary } from "../compare/compare";
import {
  formatPtBrCompact,
  type ArranjoProfile,
  type ConselheiroMessage,
  type ExplorerRow,
} from "../data";
import { escapeHtml } from "../ui";
import { attachCityTabs } from "./cityTabs";
import { renderCivicRadarSection } from "./civicRadar";
import { mountTseElectionsSection } from "./eleicoesSection";
import { attachSheetHandle } from "./mobileSheet";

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

  attachSheetHandle(container, onClose);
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
  onShareCard?: () => void,
): void {
  const fmt = (val: number | null | undefined, unit: string): string => {
    if (val === null || val === undefined || !Number.isFinite(val)) return "—";
    if (unit === "R$") return `R$ ${Math.round(val).toLocaleString("pt-BR")}`;
    if (unit === "nota") return val.toFixed(1).replace(".", ",");
    if (unit === "idx3") return val.toFixed(3).replace(".", ",");
    return formatPtBrCompact(val, unit);
  };

  const statCardHtml = (label: string, value: string): string => `
    <div class="city-stat-card">
      <span class="city-stat-label">${escapeHtml(label)}</span>
      <strong class="city-stat-value">${escapeHtml(value)}</strong>
    </div>`;

  const sectionHtml = (
    title: string,
    cards: readonly [string, string][],
    tab: string,
  ): string => `
    <section class="city-section" data-city-tab="${tab}">
      <h3 class="city-section-title">${escapeHtml(title)}</h3>
      <div class="city-stats-grid">${cards.map(([l, v]) => statCardHtml(l, v)).join("")}</div>
    </section>`;

  const densVal =
    row.densidade_hab_km2 ??
    (row.area_km2 && row.area_km2 > 0 ? row.pop / row.area_km2 : null);
  const densStr =
    densVal !== null && Number.isFinite(densVal)
      ? `${densVal.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hab/km²`
      : "—";

  const heroCards: readonly [string, string][] = [
    ["Habitantes (2022)", `${row.pop.toLocaleString("pt-BR")} hab.`],
    ["Densidade Pop.", densStr],
    ["Ouro (PIB)", fmt(row.pib_mil, "R$ mil")],
    ["PIB per capita", fmt(row.pib_pc, "R$")],
    ["Vínculos RAIS", fmt(row.vinculos, "vínculos")],
    ["Leitos CNES", fmt(row.leitos, "leitos")],
  ];

  const empPer100 = row.pop > 0 && row.vinculos != null ? (row.vinculos / row.pop) * 100 : null;
  const leitosPer1k = row.pop > 0 && row.leitos != null ? (row.leitos / row.pop) * 1000 : null;
  const financesCards: readonly [string, string][] = [
    ["Receita/hab (SICONFI)", fmt(row.receita_pc, "R$")],
    ["Autonomia Fiscal", fmt(row.autonomia_fiscal_pct, "%")],
    ["Saldo CAGED (12m)", fmt(row.caged_saldo_12m, "vagas")],
    ["Empregos / 100 hab", empPer100 != null ? `${empPer100.toFixed(1).replace(".", ",")}/100 hab` : "—"],
    ...(row.ciencia_tec_pc != null ? ([["C&T / hab (STN)", fmt(row.ciencia_tec_pc, "R$")]] as [string, string][]) : []),
  ];

  const eduHealthCards: readonly [string, string][] = [
    ["IDEB Médio", row.ideb_medio == null ? "Sem dado oficial" : fmt(row.ideb_medio, "nota")],
    ["Leitos CNES", fmt(row.leitos, "leitos")],
    ["Leitos / 1k hab", leitosPer1k != null ? `${leitosPer1k.toFixed(1).replace(".", ",")}/1k hab` : "—"],
    [
      "Mort. Infantil",
      row.mortalidade_infantil != null && row.pop < 5000
        ? `${fmt(row.mortalidade_infantil, "/1k")} (base pequena)`
        : fmt(row.mortalidade_infantil, "/1k"),
    ],
  ];

  const infraCards: readonly [string, string][] = [
    ["Banda Larga (ANATEL)", fmt(row.banda_larga_dens, "/100 hab")],
    ["Saneamento", row.saneamento_pct == null ? "Sem dado oficial" : fmt(row.saneamento_pct, "%")],
    ["Água (Rede 2022)", fmt(row.agua_rede_pct, "%")],
    ["Aeródromos (ANAC)", fmt(row.aerodromos_publicos, "aeródromos")],
    ["Focos Calor (2025)", fmt(row.focos_calor, "focos")],
  ];

  const civicCards: readonly [string, string][] = [
    ["Part. TSE (2024)", fmt(row.participacao_pct, "%")],
    ["IDHM (2010)", fmt(row.idhm, "idx3")],
    ["Gini (2010)", fmt(row.gini, "idx3")],
    ["Bolsa Família", fmt(row.bf_familias, "famílias")],
    ["Homicídios/100k", fmt(row.homicidio_100k, "/100k")],
    [
      "Crescimento 2010–22",
      row.crescimento_2010_2022_pct != null
        ? `${row.crescimento_2010_2022_pct.toFixed(2).replace(".", ",")}% a.a.`
        : "Sem dado",
    ],
    [
      "Idade Mediana",
      row.idade_mediana != null ? `${row.idade_mediana.toFixed(1).replace(".", ",")} anos` : "Sem dado",
    ],
    [
      "Alfabetização (15+)",
      row.alfabetizacao_pct != null ? `${row.alfabetizacao_pct.toFixed(1).replace(".", ",")}%` : "Sem dado",
    ],
  ];

  const conselheirosHtml =
    conselheiros && conselheiros.length > 0
      ? `
    <section class="city-section" data-city-tab="civic">
      <h3 class="city-section-title">Conselheiros do Civ</h3>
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
  const shareBtnHtml = onShareCard
    ? `<button type="button" class="action-btn" data-testid="btn-city-card-png" title="Baixar retrato municipal 1200×630 em PNG">Cartão PNG</button>`
    : "";

  container.innerHTML = `
    <div class="city-header">
      <div>
        <h2 class="city-title">${escapeHtml(row.nome)}${row.uf ? ` (${escapeHtml(row.uf)})` : ""}</h2>
        <div class="city-subtitle">IBGE ${escapeHtml(row.cd_mun)}${row.regiao ? ` · Região ${escapeHtml(row.regiao)}` : ""}${row.baixa_populacao ? " · < 20k hab" : ""} · Painel do município</div>
        ${rankHtml}
      </div>
      <div class="city-header-actions">
        ${compareBtnHtml}
        ${shareBtnHtml}
        <button type="button" class="action-btn" id="btn-close-br-mun" aria-label="Fechar City View">Fechar</button>
      </div>
    </div>

    <section class="city-section" data-city-tab="resumo">
      <div class="city-stats-grid" id="br-mun-hero-grid">${heroCards.map(([l, v]) => statCardHtml(l, v)).join("")}</div>
    </section>

    ${sectionHtml("Finanças Públicas & Dinamismo (SICONFI · CAGED · STN)", financesCards, "econ")}
    ${sectionHtml("Ciência, Educação & Saúde (INEP · CNES · DATASUS)", eduHealthCards, "social")}
    ${sectionHtml("Infraestrutura, Conectividade & Ambiente (ANATEL · IBGE · ANAC · INPE)", infraCards, "social")}
    ${sectionHtml("Indicadores Cívicos, Sociais & Segurança (TSE · IPEA · Ipeadata)", civicCards, "social")}
    <div id="br-mun-tse-anchor"></div>
    ${conselheirosHtml}
    ${arranjoHtml}

    <footer class="city-footer">
      Fontes: IBGE Censo 2022 · IBGE PIB 2021 · SICONFI/STN · MTE RAIS/CAGED · ANATEL · INEP · CNES · DATASUS · ANAC · INPE · TSE 2024/2026 · IPEA 2010.
    </footer>
  `;

  const anchor = container.querySelector("#br-mun-tse-anchor");
  if (anchor) {
    const tseSection = mountTseElectionsSection(container, row.cd_mun);
    anchor.replaceWith(tseSection);
  }
  const heroSec = container.querySelector("#br-mun-hero-grid")?.parentElement;
  if (heroSec) {
    heroSec.after(renderCivicRadarSection(row));
  }
  attachCityTabs(container, container.querySelector(".city-header"), "resumo");
  attachSheetHandle(container, onClose);

  container.querySelector("#btn-close-br-mun")?.addEventListener("click", onClose);
  if (onCompare) {
    container.querySelector('[data-testid="btn-city-compare"]')?.addEventListener("click", onCompare);
  }
  if (onShareCard) {
    container.querySelector('[data-testid="btn-city-card-png"]')?.addEventListener("click", onShareCard);
  }
  if (arranjo) {
    container.querySelector("#btn-open-mun-arranjo")?.addEventListener("click", () => {
      onOpenArranjo(arranjo.slug);
    });
  }
}
