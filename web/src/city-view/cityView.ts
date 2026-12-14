import type { CityRankSummary } from "../compare/compare";
import {
  formatPtBrCompact,
  type CityProfile,
  type ConselheiroMessage,
  type ExplorerRow,
} from "../data";
import { mountTseElectionsSection } from "./eleicoesSection";
import { renderCivicRadarSection } from "./civicRadar";
import { attachCityTabs } from "./cityTabs";
import { attachSheetHandle } from "./mobileSheet";

function makeStatCard(label: string, value: string): HTMLElement {
  const card = document.createElement("div");
  card.className = "city-stat-card";
  const lbl = document.createElement("span");
  lbl.className = "city-stat-label";
  lbl.textContent = label;
  const val = document.createElement("strong");
  val.className = "city-stat-value";
  val.textContent = value;
  card.append(lbl, val);
  return card;
}

function makeSection(titleText: string): HTMLElement {
  const section = document.createElement("section");
  section.className = "city-section";
  const h3 = document.createElement("h3");
  h3.className = "city-section-title";
  h3.textContent = titleText;
  section.appendChild(h3);
  return section;
}

function formatIdeb(val: number | null): string {
  return val === null ? "—" : val.toFixed(1).replace(".", ",");
}

export function renderCityView(
  container: HTMLElement,
  city: CityProfile,
  onClose: () => void,
  conselheiros?: readonly ConselheiroMessage[],
  ranks?: CityRankSummary | null,
  onCompare?: () => void,
  fullRow?: ExplorerRow | null,
  onShareCard?: () => void,
): void {
  container.replaceChildren();

  const header = document.createElement("div");
  header.className = "city-header";

  const titleWrap = document.createElement("div");
  const title = document.createElement("h2");
  title.className = "city-title";
  title.textContent = city.nome;
  const sub = document.createElement("div");
  sub.className = "city-subtitle";
  sub.textContent = `IBGE ${city.cd_mun} · Painel do município`;
  titleWrap.append(title, sub);
  if (ranks) {
    const rankBadge = document.createElement("div");
    rankBadge.className = "city-rank-badge";
    rankBadge.dataset.testid = "city-rank-badge";
    rankBadge.textContent = `#${ranks.rankPopUf} de ${ranks.totalUf} em ${ranks.uf || "SP"} · #${ranks.rankPopBr} de ${ranks.totalBr.toLocaleString("pt-BR")} no BR (Pop.) · #${ranks.rankPibPcUf} PIB/hab`;
    titleWrap.append(rankBadge);
  }

  const actionsWrap = document.createElement("div");
  actionsWrap.className = "city-header-actions";
  if (onCompare) {
    const cmpBtn = document.createElement("button");
    cmpBtn.type = "button";
    cmpBtn.className = "action-btn";
    cmpBtn.dataset.testid = "btn-city-compare";
    cmpBtn.textContent = "Comparar…";
    cmpBtn.addEventListener("click", onCompare);
    actionsWrap.appendChild(cmpBtn);
  }
  if (onShareCard) {
    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "action-btn";
    shareBtn.dataset.testid = "btn-city-card-png";
    shareBtn.textContent = "Cartão PNG";
    shareBtn.title = "Baixar retrato municipal 1200×630 em PNG";
    shareBtn.addEventListener("click", onShareCard);
    actionsWrap.appendChild(shareBtn);
  }
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "action-btn";
  closeBtn.textContent = "Fechar";
  closeBtn.ariaLabel = "Fechar City View";
  closeBtn.addEventListener("click", onClose);
  actionsWrap.appendChild(closeBtn);

  header.append(titleWrap, actionsWrap);
  container.appendChild(header);

  const densVal =
    fullRow?.densidade_hab_km2 ??
    (fullRow?.area_km2 && fullRow.area_km2 > 0 ? city.pop / fullRow.area_km2 : null);
  const densStr =
    densVal !== null && Number.isFinite(densVal)
      ? `${densVal.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hab/km²`
      : "—";
  const pibPcVal = fullRow?.pib_pc ?? (city.pop > 0 ? (city.pib_mil * 1000) / city.pop : null);
  const pibPcStr =
    pibPcVal !== null && Number.isFinite(pibPcVal)
      ? `R$ ${Math.round(pibPcVal).toLocaleString("pt-BR")}`
      : "—";

  const heroSection = document.createElement("section");
  heroSection.className = "city-section";
  heroSection.dataset.cityTab = "resumo";
  const yieldsGrid = document.createElement("div");
  yieldsGrid.className = "city-stats-grid";
  yieldsGrid.append(
    makeStatCard("Habitantes (2022)", `${city.pop.toLocaleString("pt-BR")} hab.`),
    makeStatCard("Densidade Pop.", densStr),
    makeStatCard("Ouro (PIB)", formatPtBrCompact(city.pib_mil, "R$ mil")),
    makeStatCard("PIB per capita", pibPcStr),
    makeStatCard("Vínculos RAIS", formatPtBrCompact(city.vinculos, "vínculos")),
    makeStatCard("Estab. RAIS", formatPtBrCompact(city.estabelecimentos_rais, "estab")),
  );
  heroSection.appendChild(yieldsGrid);
  container.appendChild(heroSection);
  if (fullRow) {
    container.appendChild(renderCivicRadarSection(fullRow));
  }

  const distSection = makeSection("Vocações econômicas (setores mais fortes que a média nacional)");
  distSection.dataset.cityTab = "econ";
  if (city.districts.length === 0) {
    const empty = document.createElement("p");
    empty.className = "city-empty";
    empty.textContent = "Sem especialização acima de QL 2,0 registrada na RAIS.";
    distSection.appendChild(empty);
  } else {
    const list = document.createElement("ul");
    list.className = "city-districts-list";
    for (const d of city.districts) {
      const li = document.createElement("li");
      li.className = "city-district-item";

      const left = document.createElement("div");
      left.className = "city-district-name";
      left.textContent = d.name;

      const meta = document.createElement("div");
      meta.className = "city-district-meta";
      meta.textContent = `CNAE ${d.div} · ${d.vinculos.toLocaleString("pt-BR")} vínculos`;

      const badge = document.createElement("span");
      badge.className = "city-ql-badge";
      badge.textContent = `${d.ql.toFixed(1).replace(".", ",")}x QL`;

      const info = document.createElement("div");
      info.append(left, meta);
      li.append(info, badge);
      list.appendChild(li);
    }
    distSection.appendChild(list);
  }
  container.appendChild(distSection);

  const citSection = makeSection("Cidadãos por Setor (RAIS)");
  citSection.dataset.cityTab = "econ";
  if (city.citizens.length === 0) {
    const empty = document.createElement("p");
    empty.className = "city-empty";
    empty.textContent = "Composição setorial indisponível.";
    citSection.appendChild(empty);
  } else {
    const bars = document.createElement("div");
    bars.className = "city-citizens-bars";
    for (const c of city.citizens) {
      const row = document.createElement("div");
      row.className = "city-bar-row";

      const labelRow = document.createElement("div");
      labelRow.className = "city-bar-labels";
      const sName = document.createElement("span");
      sName.textContent = c.sector;
      const sVal = document.createElement("span");
      sVal.textContent = `${c.pct.toFixed(1).replace(".", ",")}% (${formatPtBrCompact(c.vinculos, "vínculos")})`;
      labelRow.append(sName, sVal);

      const track = document.createElement("div");
      track.className = "city-bar-track";
      const fill = document.createElement("div");
      fill.className = "city-bar-fill";
      fill.style.width = `${Math.max(2, Math.min(100, c.pct))}%`;
      track.appendChild(fill);

      row.append(labelRow, track);
      bars.appendChild(row);
    }
    citSection.appendChild(bars);
  }
  container.appendChild(citSection);

  const eduSection = makeSection("Ciência & Educação (INEP)");
  eduSection.dataset.cityTab = "social";
  const eduGrid = document.createElement("div");
  eduGrid.className = "city-stats-grid";
  eduGrid.append(
    makeStatCard("Escolas (2024)", city.education.escolas.toLocaleString("pt-BR")),
    makeStatCard("Matr. Básica", formatPtBrCompact(city.education.matriculas_basica, "matrículas")),
    makeStatCard("IES (2025)", city.education.ies.toLocaleString("pt-BR")),
    makeStatCard("Matr. Superior", formatPtBrCompact(city.education.matriculas_superior, "matrículas")),
    makeStatCard("IDEB Anos Inic.", formatIdeb(city.education.ideb_ai)),
    makeStatCard("IDEB Anos Fin.", formatIdeb(city.education.ideb_af)),
    makeStatCard("IDEB Ens. Médio", formatIdeb(city.education.ideb_em)),
    makeStatCard("IDEB Médio", formatIdeb(city.education.ideb_medio)),
  );
  eduSection.appendChild(eduGrid);
  container.appendChild(eduSection);

  const healthSection = makeSection("Saúde (CNES)");
  healthSection.dataset.cityTab = "social";
  const healthGrid = document.createElement("div");
  healthGrid.className = "city-stats-grid";
  healthGrid.append(
    makeStatCard("Estabelecimentos", city.health.estabelecimentos.toLocaleString("pt-BR")),
    makeStatCard("Hospitais", city.health.hospitais.toLocaleString("pt-BR")),
    makeStatCard("Leitos", city.health.leitos.toLocaleString("pt-BR")),
  );
  healthSection.appendChild(healthGrid);
  container.appendChild(healthSection);

  const infraSection = makeSection("Infraestrutura & Energia");
  infraSection.dataset.cityTab = "social";
  const infraGrid = document.createElement("div");
  infraGrid.className = "city-stats-grid";
  infraGrid.append(
    makeStatCard("Usinas (EPE/ANEEL)", city.infra.usinas.toLocaleString("pt-BR")),
    makeStatCard("Potência Instalada", formatPtBrCompact(city.infra.potencia_mw, "MW")),
    makeStatCard("Portos (InfraSA)", city.infra.portos.toLocaleString("pt-BR")),
  );
  infraSection.appendChild(infraGrid);
  container.appendChild(infraSection);

  if (city.sensitive) {
    const sensSection = makeSection("Indicadores Cívicos, IDHM (2010) & SSP-SP (2025)");
    sensSection.dataset.cityTab = "social";
    const sensGrid = document.createElement("div");
    sensGrid.className = "city-stats-grid";
    const idhmStr =
      city.sensitive.idhm === null ? "—" : city.sensitive.idhm.toFixed(3).replace(".", ",");
    const giniStr =
      city.sensitive.gini === null ? "—" : city.sensitive.gini.toFixed(3).replace(".", ",");
    sensGrid.append(
      makeStatCard("Participação TSE 2024", formatPtBrCompact(city.sensitive.participacao_pct, "%")),
      makeStatCard("IDHM (2010)", idhmStr),
      makeStatCard("Gini (2010)", giniStr),
      makeStatCard("Homicídios/100k", formatPtBrCompact(city.sensitive.homicidio_100k, "/100k")),
      makeStatCard("Roubos/100k", formatPtBrCompact(city.sensitive.roubo_100k, "/100k")),
    );
    sensSection.appendChild(sensGrid);
    container.appendChild(sensSection);
  }

  if (fullRow) {
    const natSection = makeSection("Indicadores Nacionais (Fontes Oficiais)");
    natSection.dataset.cityTab = "econ";
    const natGrid = document.createElement("div");
    natGrid.className = "city-stats-grid";
    const fmtOpt = (val: number | null | undefined, unit: string): string => {
      if (val === null || val === undefined || !Number.isFinite(val)) return "—";
      if (unit === "R$") return `R$ ${Math.round(val).toLocaleString("pt-BR")}`;
      return formatPtBrCompact(val, unit);
    };
    const empPer100 = fullRow.pop > 0 && fullRow.vinculos != null ? (fullRow.vinculos / fullRow.pop) * 100 : null;
    const leitosPer1k = fullRow.pop > 0 && fullRow.leitos != null ? (fullRow.leitos / fullRow.pop) * 1000 : null;
    natGrid.append(
      makeStatCard("Receita/hab (SICONFI)", fmtOpt(fullRow.receita_pc, "R$")),
      makeStatCard("Autonomia Fiscal", fmtOpt(fullRow.autonomia_fiscal_pct, "%")),
      makeStatCard("Saldo CAGED (12m)", fmtOpt(fullRow.caged_saldo_12m, "vagas")),
      ...(fullRow.ciencia_tec_pc != null ? [makeStatCard("C&T / hab (STN)", fmtOpt(fullRow.ciencia_tec_pc, "R$"))] : []),
      makeStatCard("Empregos / 100 hab", empPer100 != null ? `${empPer100.toFixed(1).replace(".", ",")}/100 hab` : "—"),
      makeStatCard("Leitos / 1k hab", leitosPer1k != null ? `${leitosPer1k.toFixed(1).replace(".", ",")}/1k hab` : "—"),
      makeStatCard("Banda Larga (ANATEL)", fmtOpt(fullRow.banda_larga_dens, "/100 hab")),
      makeStatCard("Saneamento", fmtOpt(fullRow.saneamento_pct, "%")),
      makeStatCard("Água (Rede 2022)", fmtOpt(fullRow.agua_rede_pct, "%")),
      makeStatCard("Aeródromos (ANAC)", fmtOpt(fullRow.aerodromos_publicos, "aeródromos")),
      makeStatCard(
        "Mort. Infantil",
        fullRow.mortalidade_infantil != null && fullRow.pop < 5000
          ? `${fmtOpt(fullRow.mortalidade_infantil, "/1k")} (base pequena)`
          : fmtOpt(fullRow.mortalidade_infantil, "/1k"),
      ),
      makeStatCard("Focos Calor (2025)", fmtOpt(fullRow.focos_calor, "focos")),
      makeStatCard("Bolsa Família", fmtOpt(fullRow.bf_familias, "famílias")),
      makeStatCard(
        "Crescimento 2010–22",
        fullRow.crescimento_2010_2022_pct != null
          ? formatPtBrCompact(fullRow.crescimento_2010_2022_pct, "% a.a.")
          : "Sem dado",
      ),
      makeStatCard(
        "Idade Mediana",
        fullRow.idade_mediana != null
          ? `${fullRow.idade_mediana.toFixed(1).replace(".", ",")} anos`
          : "Sem dado",
      ),
      makeStatCard(
        "Alfabetização (15+)",
        fullRow.alfabetizacao_pct != null
          ? `${fullRow.alfabetizacao_pct.toFixed(1).replace(".", ",")}%`
          : "Sem dado",
      ),
    );
    natSection.appendChild(natGrid);
    container.appendChild(natSection);
  }

  mountTseElectionsSection(container, city.cd_mun);

  if (conselheiros && conselheiros.length > 0) {
    const advSection = makeSection("Conselheiros do Civ");
    advSection.dataset.cityTab = "civic";
    const advList = document.createElement("ul");
    advList.className = "city-list";
    advList.dataset.testid = "conselheiros-list";
    for (const msg of conselheiros) {
      const li = document.createElement("li");
      li.className = "city-list-item";
      const titleEl = document.createElement("strong");
      titleEl.textContent = `${msg.titulo}: `;
      const textEl = document.createElement("span");
      textEl.textContent = msg.texto;
      li.append(titleEl, textEl);
      advList.appendChild(li);
    }
    advSection.appendChild(advList);
    container.appendChild(advSection);
  }

  attachCityTabs(container, header, "resumo");
  attachSheetHandle(container, onClose);

  const footer = document.createElement("footer");
  footer.className = "city-footer";
  footer.textContent =
    "Fontes: IBGE Censo 2022 · IBGE PIB 2021 · MTE RAIS 2025 · INEP 2024/2025 · CNES 2025 · EPE/ANEEL · InfraSA · TSE 2024/2026 · IPEA 2010 · SSP-SP 2025.";
  container.appendChild(footer);
}
