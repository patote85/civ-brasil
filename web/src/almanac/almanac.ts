import { BIOME_ORDER, BIOME_STYLES } from "../art/terrain";
import type { BrUfSummary } from "../br/brData";
import { formatPtBrCompact, normalizeSearchText, type LensMetadata, type UfGridDataset } from "../data";

export interface SourceCatalogEntry {
  readonly key: string;
  readonly orgao: string;
  readonly licenca: string;
  readonly url: string;
  readonly ano_ref: number | null;
  readonly cobertura: string;
  readonly fetched_at: string;
  readonly sha256: string;
}

export interface SourcesCatalog {
  readonly uf: string;
  readonly source_count: number;
  readonly lens_count: number;
  readonly sources: readonly SourceCatalogEntry[];
}

export type AlmanacTab =
  | "sobre"
  | "rendimentos"
  | "estados"
  | "terreno"
  | "lentes"
  | "recursos"
  | "fontes";

export interface AlmanacOptions {
  readonly initialTab?: AlmanacTab;
  readonly activeLensId?: string;
  readonly lenses?: readonly LensMetadata[];
  readonly ufs?: readonly BrUfSummary[];
  readonly onSelectUf?: (uf: string) => void;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseSourcesCatalog(raw: unknown): SourcesCatalog {
  if (!isRecord(raw) || typeof raw.uf !== "string" || !Array.isArray(raw.sources)) {
    throw new Error("sources.json inválido");
  }
  const sources: SourceCatalogEntry[] = raw.sources
    .filter((s): s is Record<string, unknown> => isRecord(s))
    .map((s) => ({
      key: String(s.key ?? ""),
      orgao: String(s.orgao ?? ""),
      licenca: String(s.licenca ?? ""),
      url: String(s.url ?? ""),
      ano_ref: typeof s.ano_ref === "number" ? s.ano_ref : null,
      cobertura: String(s.cobertura ?? ""),
      fetched_at: String(s.fetched_at ?? ""),
      sha256: String(s.sha256 ?? ""),
    }));
  return {
    uf: raw.uf,
    source_count: Number(raw.source_count ?? sources.length),
    lens_count: Number(raw.lens_count ?? 0),
    sources,
  };
}

const TABS: readonly { readonly id: AlmanacTab; readonly label: string }[] = [
  { id: "sobre", label: "Sobre o Mapa" },
  { id: "rendimentos", label: "Rendimentos" },
  { id: "estados", label: "Estados (27 UFs)" },
  { id: "terreno", label: "Terreno & Biomas" },
  { id: "lentes", label: "Lentes & Interpretação" },
  { id: "recursos", label: "Recursos & Maravilhas" },
  { id: "fontes", label: "Fontes Oficiais" },
];

const YIELD_DEFINITIONS: readonly {
  readonly symbol: string;
  readonly counts: string;
  readonly limit: string;
}[] = [
  {
    symbol: "Ouro (PIB)",
    counts: "PIB municipal a preços correntes (IBGE, 2021) em R$ mil, dividido pela população para PIB per capita.",
    limit: "Mede produção econômica no município, não renda domiciliar ou salário médio dos moradores.",
  },
  {
    symbol: "Produção (Indústria)",
    counts: "Valor Adicionado Bruto da Indústria (extrativa, transformação, construção e utilidades) ou PIB total.",
    limit: "Agrega setores intensivos em capital (mineração/energia) com manufatura tradicional.",
  },
  {
    symbol: "Comida (Agro)",
    counts: "Valor Adicionado Bruto da Agropecuária (IBGE).",
    limit: "Reflete valor econômico gerado no campo, não toneladas colhidas nem segurança alimentar local.",
  },
  {
    symbol: "Cidadãos (População)",
    counts: "População residente oficial do Censo Demográfico IBGE 2022 reconciliada via Grade Estatística 1 km.",
    limit: "Contagem por local de residência; cidades-dormitório e polos metropolitanos têm fluxos pendulares.",
  },
  {
    symbol: "Ciência & Educação",
    counts: "IDHM Educação / IDEB (INEP), matrículas no ensino superior e vínculos técnicos/científicos.",
    limit: "Não mede diretamente produção de patentes ou pesquisa acadêmica de fronteira.",
  },
  {
    symbol: "Saúde & Saneamento",
    counts: "Estabelecimentos e leitos hospitalares (CNES) e cobertura de água/esgoto (Censo 2022).",
    limit: "Leitos em polos regionais atendem municípios vizinhos; ausência local pode refletir rede regionalizada.",
  },
  {
    symbol: "Distritos (QL)",
    counts: "Quociente Locacional (QL) da RAIS por divisão CNAE: especialização relativa do município frente ao estado.",
    limit: "Mede emprego formal CLT/estatutário; não inclui informalidade nem trabalhadores por conta própria.",
  },
];

const RESOURCE_ENTRIES: readonly {
  readonly kind: string;
  readonly source: string;
  readonly rule: string;
}[] = [
  {
    kind: "Usinas de Energia",
    source: "ANEEL (SIGA)",
    rule: "Empreendimentos de geração elétrica em operação com potência outorgada georreferenciada.",
  },
  {
    kind: "Portos & Terminais",
    source: "ANTAQ",
    rule: "Portos organizados e terminais de uso privado (TUP) ativos na costa e hidrovias.",
  },
  {
    kind: "Hospitais & Leitos",
    source: "DataSUS / CNES",
    rule: "Estabelecimentos hospitalares com leitos ativos vinculados ao SUS ou rede suplementar.",
  },
  {
    kind: "Maravilhas Naturais & Culturais",
    source: "ICMBio & IPHAN",
    rule: "Parques Nacionais de destaque e conjuntos históricos/patrimônios tombados georreferenciados.",
  },
];

const BIOME_NOTES: Readonly<Record<string, string>> = {
  floresta: "Floresta ombrófila densa e aberta (Amazônia Legal), com monitoramento PRODES/MapBiomas.",
  mata_atlantica: "Formações costeiras e serranas do Leste/Sul, altamente fragmentadas e urbanizadas.",
  cerrado: "Savana tropical do Brasil Central, mosaico de campos, veredas e fronteira agrícola.",
  caatinga: "Semiárido nordestino com vegetação xerófila adaptada a chuvas irregulares.",
  pantanal: "Maior planície alagável contínua do planeta (MT/MS), com pulso sazonal de cheia.",
  pampa: "Campos sulinos temperados do Rio Grande do Sul, pastagens naturais e coxilhas.",
  agro: "Predomínio de lavouras temporárias/permanentes e pastagens manejadas.",
  urbano: "Polos metropolitanos e manchas urbanas densas (> 250 mil habitantes no entorno).",
};

function makeNote(text: string): HTMLParagraphElement {
  const p = document.createElement("p");
  p.className = "almanac-note";
  p.textContent = text;
  return p;
}

export function renderAlmanac(
  container: HTMLElement,
  grid: UfGridDataset,
  catalog: SourcesCatalog | null,
  onClose: () => void,
  options: AlmanacOptions = {},
): void {
  container.replaceChildren();

  let activeTab: AlmanacTab = options.initialTab ?? "sobre";
  let ufSortCol: "nome" | "pop" | "pib_mil" | "pib_pc" | "area_km2" = "pop";
  let ufSortAsc = false;
  let sourceFilter = "";

  const card = document.createElement("div");
  card.className = "almanac-card";

  const header = document.createElement("div");
  header.className = "explorer-header";
  const titleWrap = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = `Almanaque & Fontes · ${grid.uf}`;
  const sub = document.createElement("span");
  sub.className = "explorer-count";
  const gridDesc =
    grid.mode === "cartogram-1to1" || grid.resolution === 0
      ? "1 Hex = 1 Município"
      : `H3 res ${grid.resolution}`;
  sub.textContent = `${grid.hex_count} hexes (${gridDesc}) · ${grid.mun_count} municípios · ${grid.total_area_km2.toLocaleString("pt-BR")} km²`;
  titleWrap.append(title, sub);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "action-btn";
  closeBtn.textContent = "Fechar (Esc)";
  closeBtn.addEventListener("click", onClose);
  header.append(titleWrap, closeBtn);

  const tabBar = document.createElement("div");
  tabBar.className = "almanac-tabs";
  tabBar.role = "tablist";

  const body = document.createElement("div");
  body.className = "almanac-body";

  const renderTabButtons = (): void => {
    tabBar.replaceChildren();
    for (const tab of TABS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.ariaSelected = String(tab.id === activeTab);
      btn.className = tab.id === activeTab ? "almanac-tab active" : "almanac-tab";
      btn.dataset.testid = `almanac-tab-${tab.id}`;
      btn.textContent = tab.label;
      btn.addEventListener("click", () => {
        activeTab = tab.id;
        renderTabButtons();
        renderTabBody();
      });
      tabBar.appendChild(btn);
    }
  };

  const renderSobre = (): void => {
    const yieldsGrid = document.createElement("div");
    yieldsGrid.className = "almanac-yields-grid";
    const summaryStats: readonly [string, string][] = [
      ["População (2022)", formatPtBrCompact(grid.yields.pop, "habitantes")],
      ["PIB (2021)", formatPtBrCompact(grid.yields.pib_mil, "R$ mil")],
      ["VAB Indústria", formatPtBrCompact(grid.yields.vab_ind_mil, "R$ mil")],
      ["VAB Agropecuária", formatPtBrCompact(grid.yields.vab_agro_mil, "R$ mil")],
      ["VAB Serviços", formatPtBrCompact(grid.yields.vab_serv_mil, "R$ mil")],
      ["Fontes no Manifesto", catalog ? `${catalog.source_count} arquivos oficiais` : "—"],
    ];
    for (const [label, val] of summaryStats) {
      const stat = document.createElement("div");
      stat.className = "city-stat-card";
      const lbl = document.createElement("span");
      lbl.className = "city-stat-label";
      lbl.textContent = label;
      const v = document.createElement("strong");
      v.className = "city-stat-value";
      v.textContent = val;
      stat.append(lbl, v);
      yieldsGrid.appendChild(stat);
    }

    const blocks = [
      makeNote(
        "O que é: o civ-brasil é um visualizador exploratório interativo (não um jogo jogável com turnos ou vitória) que traduz estatísticas públicas brasileiras para a linguagem visual de estratégia 4X.",
      ),
      makeNote(
        "Malha hexagonal H3: na visão Brasil, cada hexágono H3 resolução 3 cobre ~12.393 km² com reconciliação dasimétrica via Grade Estatística 1 km do IBGE (Censo 2022). Dentro de cada UF, cada hexágono representa exatamente 1 município (cartograma topológico 1:1 com áreas preservadas nos indicadores).",
      ),
      makeNote(
        "Sem dado vs Zero: células em cinza-ardósia ('Sem dado') indicam ausência de cobertura ou dado suprimido na fonte original — nunca são substituídas por zero para não distorcer médias ou quantis.",
      ),
    ];

    body.append(yieldsGrid, ...blocks);
  };

  const renderRendimentos = (): void => {
    body.appendChild(
      makeNote(
        "Cada ícone ou rendimento de Civilization mapeia diretamente um indicador oficial brasileiro. Leia a coluna de limites antes de comparar métricas com bases geográficas distintas (residência vs produção).",
      ),
    );
    const wrap = document.createElement("div");
    wrap.className = "explorer-table-wrap";
    const table = document.createElement("table");
    table.className = "explorer-table almanac-text-table";
    table.innerHTML = `
      <thead><tr><th>Símbolo 4X</th><th>O que conta na prática</th><th>Limite / Cuidado</th></tr></thead>
      <tbody>
        ${YIELD_DEFINITIONS.map(
          (y) => `<tr><td><strong>${y.symbol}</strong></td><td>${y.counts}</td><td>${y.limit}</td></tr>`,
        ).join("")}
      </tbody>`;
    wrap.appendChild(table);
    body.appendChild(wrap);
  };

  const renderEstados = (): void => {
    const ufs = options.ufs ?? [];
    if (ufs.length === 0) {
      body.appendChild(
        makeNote(
          "Tabela nacional das 27 UFs disponível após carregar a visão Brasil (clique em 'Brasil (27 UFs)' na barra superior).",
        ),
      );
      return;
    }

    const sorted = [...ufs].sort((a, b) => {
      if (ufSortCol === "nome") {
        return ufSortAsc ? a.nome.localeCompare(b.nome, "pt-BR") : b.nome.localeCompare(a.nome, "pt-BR");
      }
      const valA =
        ufSortCol === "pib_pc" ? (a.pop > 0 ? (a.pib_mil * 1000) / a.pop : 0) : a[ufSortCol];
      const valB =
        ufSortCol === "pib_pc" ? (b.pop > 0 ? (b.pib_mil * 1000) / b.pop : 0) : b[ufSortCol];
      return ufSortAsc ? valA - valB : valB - valA;
    });

    const wrap = document.createElement("div");
    wrap.className = "explorer-table-wrap";
    const table = document.createElement("table");
    table.className = "explorer-table";

    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    const cols: readonly [typeof ufSortCol | null, string][] = [
      ["nome", "Estado (UF)"],
      ["pop", "População"],
      ["pib_mil", "PIB (2021)"],
      ["pib_pc", "PIB/hab"],
      ["area_km2", "Área (km²)"],
      [null, "Ação"],
    ];
    for (const [colKey, label] of cols) {
      const th = document.createElement("th");
      if (colKey) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "explorer-sort-btn";
        btn.textContent = label;
        btn.addEventListener("click", () => {
          if (ufSortCol === colKey) ufSortAsc = !ufSortAsc;
          else {
            ufSortCol = colKey;
            ufSortAsc = colKey === "nome";
          }
          renderTabBody();
        });
        th.appendChild(btn);
      } else {
        th.textContent = label;
      }
      hr.appendChild(th);
    }
    thead.appendChild(hr);

    const tbody = document.createElement("tbody");
    for (const row of sorted) {
      const tr = document.createElement("tr");
      const pibPc = row.pop > 0 ? (row.pib_mil * 1000) / row.pop : 0;

      const tdName = document.createElement("td");
      tdName.textContent = `${row.nome} (${row.uf})`;
      const tdPop = document.createElement("td");
      tdPop.textContent = formatPtBrCompact(row.pop, "habitantes");
      const tdPib = document.createElement("td");
      tdPib.textContent = formatPtBrCompact(row.pib_mil, "R$ mil");
      const tdPc = document.createElement("td");
      tdPc.textContent = `R$ ${Math.round(pibPc).toLocaleString("pt-BR")}`;
      const tdArea = document.createElement("td");
      tdArea.textContent = Math.round(row.area_km2).toLocaleString("pt-BR");

      const tdAction = document.createElement("td");
      if (options.onSelectUf) {
        const goBtn = document.createElement("button");
        goBtn.type = "button";
        goBtn.className = "arranjo-pill";
        goBtn.dataset.testid = `almanac-uf-${row.uf}`;
        goBtn.textContent = "Explorar UF";
        goBtn.addEventListener("click", () => {
          onClose();
          options.onSelectUf?.(row.uf);
        });
        tdAction.appendChild(goBtn);
      }
      tr.append(tdName, tdPop, tdPib, tdPc, tdArea, tdAction);
      tbody.appendChild(tr);
    }
    table.append(thead, tbody);
    wrap.appendChild(table);
    body.appendChild(wrap);
  };

  const renderTerreno = (): void => {
    body.appendChild(
      makeNote(
        "A lente Terreno combina biomas regionais do IBGE, cobertura florestal (MapBiomas/PRODES), clima (INMET) e manchas urbanas dos polos regionais.",
      ),
    );
    const gridWrap = document.createElement("div");
    gridWrap.className = "almanac-card-grid";
    for (const bId of BIOME_ORDER) {
      const style = BIOME_STYLES[bId];
      const item = document.createElement("div");
      item.className = "almanac-info-card";
      const head = document.createElement("div");
      head.className = "almanac-biome-head";
      const sw = document.createElement("span");
      sw.className = "legend-swatch";
      sw.style.backgroundColor = style.base;
      const nm = document.createElement("strong");
      nm.textContent = style.label;
      head.append(sw, nm);
      const desc = document.createElement("p");
      desc.className = "almanac-note";
      desc.textContent = BIOME_NOTES[bId] ?? "";
      item.append(head, desc);
      gridWrap.appendChild(item);
    }
    body.appendChild(gridWrap);
  };

  const renderLentes = (): void => {
    const lenses = options.lenses ?? [];
    body.appendChild(
      makeNote(
        "Escala Quantil divide os hexágonos com dado em 5 faixas com quantidades semelhantes (boa para comparar contrastes regionais). Escala Linear usa intervalos fixos. Passe o mouse sobre qualquer faixa da legenda para isolá-la no mapa.",
      ),
    );
    if (lenses.length === 0) {
      body.appendChild(makeNote("Nenhuma lente carregada neste escopo."));
      return;
    }
    const listWrap = document.createElement("div");
    listWrap.className = "almanac-card-grid";
    for (const lens of lenses) {
      const isHighlighted = options.activeLensId === lens.id;
      const cardEl = document.createElement("div");
      cardEl.className = isHighlighted
        ? "almanac-info-card almanac-lens-card highlighted"
        : "almanac-info-card almanac-lens-card";

      const head = document.createElement("strong");
      head.textContent = `${lens.civ_name} · ${lens.br_name}${lens.group ? ` [${lens.group}]` : ""}`;
      const meta = document.createElement("div");
      meta.className = "explorer-count";
      meta.textContent = `Unidade: ${lens.unit} · Escala: ${lens.scale === "quantile" ? "Quantil (5 faixas)" : "Linear"} · ${lens.source_label} (${lens.ano_ref})`;
      const note = document.createElement("p");
      note.className = "almanac-note";
      note.textContent = lens.note;

      cardEl.append(head, meta, note);
      listWrap.appendChild(cardEl);
    }
    body.appendChild(listWrap);
  };

  const renderRecursos = (): void => {
    body.appendChild(
      makeNote(
        "Os marcadores de infraestrutura e Maravilhas aparecem automaticamente nas lentes compatíveis (Saúde / Infraestrutura) ou podem ser ligados/desligados a qualquer momento com a tecla R.",
      ),
    );
    const gridWrap = document.createElement("div");
    gridWrap.className = "almanac-card-grid";
    for (const r of RESOURCE_ENTRIES) {
      const item = document.createElement("div");
      item.className = "almanac-info-card";
      const h = document.createElement("strong");
      h.textContent = `${r.kind} · ${r.source}`;
      const p = document.createElement("p");
      p.className = "almanac-note";
      p.textContent = r.rule;
      item.append(h, p);
      gridWrap.appendChild(item);
    }
    body.appendChild(gridWrap);
  };

  const renderFontes = (): void => {
    const search = document.createElement("input");
    search.type = "search";
    search.className = "explorer-search";
    search.placeholder = "Filtrar fontes por órgão ou arquivo (ex.: IBGE, TSE, MapBiomas)…";
    search.value = sourceFilter;

    const tableWrap = document.createElement("div");
    tableWrap.className = "explorer-table-wrap";
    const table = document.createElement("table");
    table.className = "explorer-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const h of ["Órgão", "Artefato", "Ano", "Cobertura", "Licença", "SHA-256"]) {
      const th = document.createElement("th");
      th.textContent = h;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    const tbody = document.createElement("tbody");
    table.append(thead, tbody);
    tableWrap.appendChild(table);

    const fillRows = (): void => {
      tbody.replaceChildren();
      if (!catalog) return;
      const needle = normalizeSearchText(sourceFilter);
      for (const src of catalog.sources) {
        if (
          needle &&
          !normalizeSearchText(`${src.orgao} ${src.key} ${src.cobertura}`).includes(needle)
        ) {
          continue;
        }
        const tr = document.createElement("tr");
        tr.dataset.testid = "almanac-source-row";

        const tdOrg = document.createElement("td");
        tdOrg.textContent = src.orgao;

        const tdKey = document.createElement("td");
        if (/^(https?|ftp):\/\//i.test(src.url.trim())) {
          const link = document.createElement("a");
          link.href = src.url.trim();
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.className = "almanac-link";
          link.textContent = src.key;
          tdKey.appendChild(link);
        } else {
          const plain = document.createElement("span");
          plain.textContent = src.key;
          tdKey.appendChild(plain);
        }

        const tdAno = document.createElement("td");
        tdAno.textContent = src.ano_ref ? String(src.ano_ref) : "—";

        const tdCob = document.createElement("td");
        tdCob.textContent = src.cobertura;

        const tdLic = document.createElement("td");
        tdLic.textContent = src.licenca;

        const tdSha = document.createElement("td");
        tdSha.textContent = src.sha256.slice(0, 12);

        tr.append(tdOrg, tdKey, tdAno, tdCob, tdLic, tdSha);
        tbody.appendChild(tr);
      }
    };

    search.addEventListener("input", () => {
      sourceFilter = search.value;
      fillRows();
    });
    fillRows();
    body.append(search, tableWrap);
  };

  const renderTabBody = (): void => {
    body.replaceChildren();
    if (activeTab === "sobre") renderSobre();
    else if (activeTab === "rendimentos") renderRendimentos();
    else if (activeTab === "estados") renderEstados();
    else if (activeTab === "terreno") renderTerreno();
    else if (activeTab === "lentes") renderLentes();
    else if (activeTab === "recursos") renderRecursos();
    else renderFontes();
  };

  renderTabButtons();
  renderTabBody();

  card.append(header, tabBar, body);
  container.appendChild(card);
}
