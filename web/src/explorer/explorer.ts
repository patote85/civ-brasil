import {
  formatPtBrCompact,
  normalizeSearchText,
  type ExplorerDataset,
  type ExplorerRow,
} from "../data";

export type MetricKey =
  | "pop"
  | "pib_mil"
  | "pib_pc"
  | "vinculos"
  | "ideb_medio"
  | "leitos"
  | "idhm"
  | "gini"
  | "participacao_pct"
  | "homicidio_100k"
  | "roubo_100k";

interface MetricDef {
  readonly key: MetricKey;
  readonly label: string;
  readonly unit: string;
}

const METRICS: readonly MetricDef[] = [
  { key: "pop", label: "População (2022)", unit: "habitantes" },
  { key: "pib_mil", label: "PIB (2021)", unit: "R$ mil" },
  { key: "pib_pc", label: "PIB per capita", unit: "R$" },
  { key: "vinculos", label: "Vínculos RAIS (2025)", unit: "vínculos" },
  { key: "ideb_medio", label: "IDEB Médio (2025)", unit: "nota" },
  { key: "leitos", label: "Leitos CNES (2025)", unit: "leitos" },
  { key: "idhm", label: "IDHM (2010)", unit: "índice" },
  { key: "gini", label: "Gini (2010)", unit: "índice" },
  { key: "participacao_pct", label: "Participação TSE (2024)", unit: "%" },
  { key: "homicidio_100k", label: "Homicídios/100k", unit: "/100k" },
  { key: "roubo_100k", label: "Roubos/100k (2025)", unit: "/100k" },
];

const PAGE_SIZE = 100;

export function formatExplorerValue(val: number | null, unit: string): string {
  if (val === null || !Number.isFinite(val)) return "—";
  if (unit === "R$") {
    return `R$ ${Math.round(val).toLocaleString("pt-BR")}`;
  }
  if (unit === "nota") {
    return val.toFixed(1).replace(".", ",");
  }
  return formatPtBrCompact(val, unit);
}

export function safeLog10(value: number): number {
  return Math.log10(Math.max(1e-3, value));
}

export function mountExplorer(
  container: HTMLElement,
  dataset: ExplorerDataset,
  onSelectMunicipality: (row: ExplorerRow) => void,
  onClose: () => void,
  onSelectArranjo?: (arranjoNome: string) => void,
): { refresh: () => void } {
  container.replaceChildren();

  let query = "";
  let ufFilter = "";
  let regiaoFilter = "";
  let page = 0;
  let sortKey: MetricKey | "nome" = "pop";
  let sortAsc = false;
  let xKey: MetricKey = "pib_pc";
  let yKey: MetricKey = "idhm";
  let useLog = true;

  const hasUfData = dataset.municipios.some((m) => Boolean(m.uf));
  const ufsList = Array.from(new Set(dataset.municipios.map((m) => m.uf).filter(Boolean) as string[])).sort();
  const regioesList = ["N", "NE", "CO", "SE", "S"];
  const normByCd = new Map<string, string>();
  for (const r of dataset.municipios) {
    normByCd.set(r.cd_mun, normalizeSearchText(r.nome));
  }

  const card = document.createElement("div");
  card.className = "explorer-card";

  const header = document.createElement("div");
  header.className = "explorer-header";
  const titleWrap = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = `Explorer · ${dataset.municipios.length} Municípios (${dataset.uf})`;
  const countBadge = document.createElement("span");
  countBadge.className = "explorer-count";
  titleWrap.append(title, countBadge);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "action-btn";
  closeBtn.textContent = "Fechar (Esc)";
  closeBtn.addEventListener("click", onClose);
  header.append(titleWrap, closeBtn);

  const controls = document.createElement("div");
  controls.className = "explorer-controls";

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "explorer-search";
  searchInput.placeholder = "Filtrar município sem acento (ex.: sao jose)…";
  searchInput.ariaLabel = "Filtrar municípios no Explorer";

  const makeSelect = (
    label: string,
    initial: MetricKey,
    onChange: (k: MetricKey) => void,
  ): { wrap: HTMLElement; sel: HTMLSelectElement } => {
    const wrap = document.createElement("label");
    wrap.className = "explorer-axis-label";
    wrap.textContent = label;
    const sel = document.createElement("select");
    sel.className = "explorer-select";
    for (const m of METRICS) {
      const opt = document.createElement("option");
      opt.value = m.key;
      opt.textContent = m.label;
      if (m.key === initial) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", () => {
      onChange(sel.value as MetricKey);
      renderAll();
    });
    wrap.appendChild(sel);
    return { wrap, sel };
  };

  const logBtn = document.createElement("button");
  logBtn.type = "button";
  logBtn.className = "action-btn";
  logBtn.textContent = "Escala X: Log";
  logBtn.addEventListener("click", () => {
    useLog = !useLog;
    logBtn.textContent = useLog ? "Escala X: Log" : "Escala X: Linear";
    renderScatter();
  });

  controls.append(searchInput);

  if (hasUfData) {
    const regWrap = document.createElement("label");
    regWrap.className = "explorer-axis-label";
    regWrap.textContent = "Região:";
    const regSel = document.createElement("select");
    regSel.className = "explorer-select";
    regSel.dataset.testid = "explorer-region-filter";
    const fillSelect = (sel: HTMLSelectElement, items: readonly string[]): void => {
      const allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = "Todas";
      sel.appendChild(allOpt);
      for (const item of items) {
        const opt = document.createElement("option");
        opt.value = item;
        opt.textContent = item;
        sel.appendChild(opt);
      }
    };
    fillSelect(regSel, regioesList);
    regSel.addEventListener("change", () => {
      regiaoFilter = regSel.value;
      page = 0;
      renderAll();
    });
    regWrap.appendChild(regSel);

    const ufWrap = document.createElement("label");
    ufWrap.className = "explorer-axis-label";
    ufWrap.textContent = "UF:";
    const ufSel = document.createElement("select");
    ufSel.className = "explorer-select";
    ufSel.dataset.testid = "explorer-uf-filter";
    fillSelect(ufSel, ufsList);
    ufSel.addEventListener("change", () => {
      ufFilter = ufSel.value;
      page = 0;
      renderAll();
    });
    ufWrap.appendChild(ufSel);

    controls.append(regWrap, ufWrap);
  }

  const xAxisSel = makeSelect("Eixo X:", xKey, (k) => {
    xKey = k;
  });
  const yAxisSel = makeSelect("Eixo Y:", yKey, (k) => {
    yKey = k;
  });
  controls.append(xAxisSel.wrap, yAxisSel.wrap, logBtn);

  const presets: readonly { label: string; key: MetricKey; asc: boolean; y: MetricKey }[] = [
    { label: "Maior Pop.", key: "pop", asc: false, y: "idhm" },
    { label: "Maior PIB/hab", key: "pib_pc", asc: false, y: "pib_pc" },
    { label: "Melhor IDEB", key: "ideb_medio", asc: false, y: "ideb_medio" },
    { label: "Mais Leitos", key: "leitos", asc: false, y: "leitos" },
    { label: "Menor Homicídio", key: "homicidio_100k", asc: true, y: "homicidio_100k" },
  ];

  const presetsBar = document.createElement("div");
  presetsBar.className = "explorer-presets";
  presetsBar.dataset.testid = "explorer-presets";
  const presetsLabel = document.createElement("span");
  presetsLabel.className = "explorer-presets-label";
  presetsLabel.textContent = "Rankings rápidos:";
  presetsBar.appendChild(presetsLabel);

  const presetBtns: { def: (typeof presets)[number]; btn: HTMLButtonElement }[] = [];
  for (const p of presets) {
    const pBtn = document.createElement("button");
    pBtn.type = "button";
    pBtn.className = "explorer-preset-btn";
    pBtn.dataset.preset = p.key;
    pBtn.textContent = p.label;
    pBtn.addEventListener("click", () => {
      sortKey = p.key;
      sortAsc = p.asc;
      yKey = p.y;
      yAxisSel.sel.value = p.y;
      page = 0;
      renderAll();
    });
    presetsBar.appendChild(pBtn);
    presetBtns.push({ def: p, btn: pBtn });
  }

  const body = document.createElement("div");
  body.className = "explorer-body";

  const scatterWrap = document.createElement("div");
  scatterWrap.className = "explorer-scatter-wrap";
  const scatterCanvas = document.createElement("canvas");
  scatterCanvas.width = 460;
  scatterCanvas.height = 300;
  scatterCanvas.className = "explorer-scatter";
  scatterCanvas.dataset.testid = "explorer-scatter";
  scatterCanvas.ariaLabel = "Gráfico de dispersão municipal";
  const scatterLegend = document.createElement("div");
  scatterLegend.className = "explorer-scatter-legend";
  scatterLegend.dataset.testid = "explorer-scatter-legend";
  scatterLegend.innerHTML =
    '<span class="scatter-dot scatter-dot-lg"></span> ≥ 20 mil hab. &nbsp;·&nbsp; <span class="scatter-dot scatter-dot-sm"></span> &lt; 20 mil hab.';
  const scatterHint = document.createElement("div");
  scatterHint.className = "explorer-scatter-hint";
  scatterHint.textContent =
    "Clique em qualquer ponto ou linha da tabela para destacar o município no mapa. IDHM e Gini são do Censo 2010.";
  scatterWrap.append(scatterCanvas, scatterLegend, scatterHint);

  const tableWrap = document.createElement("div");
  tableWrap.className = "explorer-table-wrap";
  const table = document.createElement("table");
  table.className = "explorer-table";

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  const tableCols: readonly { key: MetricKey | "nome"; label: string; unit: string; title: string }[] = [
    { key: "nome", label: "Município", unit: "", title: "Nome do município e UF" },
    { key: "pop", label: "Pop.", unit: "habitantes", title: "População (Censo 2022)" },
    { key: "pib_pc", label: "PIB/hab", unit: "R$", title: "PIB per capita (IBGE)" },
    { key: "vinculos", label: "Vínculos", unit: "vínculos", title: "Vínculos formais (RAIS)" },
    { key: "ideb_medio", label: "IDEB", unit: "nota", title: "IDEB Médio (INEP)" },
    { key: "leitos", label: "Leitos", unit: "leitos", title: "Leitos hospitalares (CNES)" },
    { key: "idhm", label: "IDHM", unit: "índice", title: "IDHM (Censo 2010)" },
    { key: "gini", label: "Gini", unit: "índice", title: "Índice de Gini (Censo 2010)" },
    { key: "participacao_pct", label: "Part. TSE", unit: "%", title: "Participação eleitoral (TSE)" },
    { key: "homicidio_100k", label: "Hom./100k", unit: "/100k", title: "Homicídios por 100 mil hab." },
  ];

  const sortBtns: { col: (typeof tableCols)[number]; btn: HTMLButtonElement }[] = [];
  for (const col of tableCols) {
    const th = document.createElement("th");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "explorer-sort-btn";
    btn.title = col.title;
    btn.textContent = col.label;
    btn.addEventListener("click", () => {
      if (sortKey === col.key) {
        sortAsc = !sortAsc;
      } else {
        sortKey = col.key;
        sortAsc = col.key === "nome" || col.key === "homicidio_100k";
      }
      page = 0;
      renderTable();
    });
    th.appendChild(btn);
    headRow.appendChild(th);
    sortBtns.push({ col, btn });
  }
  thead.appendChild(headRow);

  const tbody = document.createElement("tbody");
  table.append(thead, tbody);

  const pager = document.createElement("div");
  pager.className = "explorer-pager hidden";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "action-btn";
  prevBtn.textContent = "← Anterior";
  const pageInfo = document.createElement("span");
  pageInfo.className = "explorer-count";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "action-btn";
  nextBtn.textContent = "Próxima →";
  pager.append(prevBtn, pageInfo, nextBtn);

  tableWrap.append(table, pager);

  body.append(scatterWrap, tableWrap);
  card.append(header, controls, presetsBar, body);
  container.appendChild(card);

  let projectedPoints: { px: number; py: number; row: ExplorerRow }[] = [];
  let lastFilteredCount = 0;

  const getFiltered = (): ExplorerRow[] => {
    const needle = normalizeSearchText(query);
    const list = dataset.municipios.filter((r) => {
      if (ufFilter && r.uf !== ufFilter) return false;
      if (regiaoFilter && r.regiao !== regiaoFilter) return false;
      if (needle && !(normByCd.get(r.cd_mun) ?? "").includes(needle)) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortKey === "nome") {
        return sortAsc ? a.nome.localeCompare(b.nome, "pt-BR") : b.nome.localeCompare(a.nome, "pt-BR");
      }
      const va = a[sortKey];
      const vb = b[sortKey];
      const na = va !== null && va !== undefined && Number.isFinite(va) ? va : null;
      const nb = vb !== null && vb !== undefined && Number.isFinite(vb) ? vb : null;
      if (na === null && nb === null) return 0;
      if (na === null) return 1;
      if (nb === null) return -1;
      return sortAsc ? na - nb : nb - na;
    });
    return list;
  };

  const renderTable = (): void => {
    for (const sb of sortBtns) {
      const isActive = sb.col.key === sortKey;
      sb.btn.textContent = isActive ? `${sb.col.label} ${sortAsc ? "↑" : "↓"}` : sb.col.label;
      sb.btn.classList.toggle("active", isActive);
    }
    for (const pb of presetBtns) {
      const match = pb.def.key === sortKey && pb.def.asc === sortAsc;
      pb.btn.classList.toggle("active", match);
      pb.btn.setAttribute("aria-pressed", match ? "true" : "false");
    }

    const rows = getFiltered();
    lastFilteredCount = rows.length;
    const paginate = rows.length > 650;
    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (page >= totalPages) page = totalPages - 1;
    const slice = paginate ? rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) : rows;

    countBadge.textContent = `${rows.length} de ${dataset.municipios.length} exibidos`;
    pager.classList.toggle("hidden", !paginate);
    if (paginate) {
      const start = page * PAGE_SIZE + 1;
      const end = Math.min(rows.length, (page + 1) * PAGE_SIZE);
      pageInfo.textContent = `Página ${page + 1}/${totalPages} (${start}–${end})`;
      prevBtn.disabled = page <= 0;
      nextBtn.disabled = page >= totalPages - 1;
    }

    const frag = document.createDocumentFragment();
    for (const row of slice) {
      const tr = document.createElement("tr");
      tr.className = "explorer-row";
      tr.dataset.testid = "explorer-row";
      tr.tabIndex = 0;

      const tdName = document.createElement("td");
      const ufPrefix = row.uf ? ` (${row.uf})` : "";
      const flagSuffix = row.baixa_populacao ? " (<20k)" : "";
      const nameSpan = document.createElement("span");
      nameSpan.textContent = `${row.nome}${ufPrefix}${flagSuffix}`;
      tdName.appendChild(nameSpan);

      if (row.arranjo && onSelectArranjo) {
        const arrBtn = document.createElement("button");
        arrBtn.type = "button";
        arrBtn.className = "arranjo-pill";
        arrBtn.textContent = "↳ Arranjo";
        arrBtn.title = `Abrir City View do arranjo ${row.arranjo}`;
        arrBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (row.arranjo) onSelectArranjo(row.arranjo);
        });
        tdName.appendChild(arrBtn);
      }

      tr.appendChild(tdName);

      for (const col of tableCols.slice(1)) {
        const td = document.createElement("td");
        const val = row[col.key as MetricKey] ?? null;
        td.textContent = formatExplorerValue(val, col.unit);
        tr.appendChild(td);
      }

      const pick = (): void => {
        onSelectMunicipality(row);
      };
      tr.addEventListener("click", pick);
      tr.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") pick();
      });
      frag.appendChild(tr);
    }
    tbody.replaceChildren(frag);
  };

  prevBtn.addEventListener("click", () => {
    if (page > 0) {
      page--;
      renderTable();
    }
  });
  nextBtn.addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil(lastFilteredCount / PAGE_SIZE));
    if (page < totalPages - 1) {
      page++;
      renderTable();
    }
  });

  const renderScatter = (): void => {
    const ctx = scatterCanvas.getContext("2d");
    const w = scatterCanvas.width;
    const h = scatterCanvas.height;
    const pad = 34;

    const validRows = dataset.municipios.filter((r) => {
      if (ufFilter && r.uf !== ufFilter) return false;
      if (regiaoFilter && r.regiao !== regiaoFilter) return false;
      return r[xKey] !== null && r[yKey] !== null;
    });
    scatterCanvas.dataset.pointCount = String(validRows.length);
    projectedPoints = [];

    if (!ctx) return;
    ctx.fillStyle = "#08111b";
    ctx.fillRect(0, 0, w, h);

    if (validRows.length === 0) return;

    const xVals = validRows.map((r) => {
      const raw = r[xKey] ?? 0;
      return useLog ? safeLog10(raw) : raw;
    });
    const yVals = validRows.map((r) => r[yKey] ?? 0);

    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    for (const v of xVals) {
      if (v < minX) minX = v;
      if (v > maxX) maxX = v;
    }
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const v of yVals) {
      if (v < minY) minY = v;
      if (v > maxY) maxY = v;
    }

    const spanX = Math.max(1e-6, maxX - minX);
    const spanY = Math.max(1e-6, maxY - minY);

    ctx.strokeStyle = "#1b2d44";
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, 12, w - pad - 12, h - pad - 12);

    const sortedX = [...xVals].sort((a, b) => a - b);
    const sortedY = [...yVals].sort((a, b) => a - b);
    const medX = sortedX[Math.floor(sortedX.length / 2)] ?? minX;
    const medY = sortedY[Math.floor(sortedY.length / 2)] ?? minY;
    const mpx = pad + ((medX - minX) / spanX) * (w - pad - 20) + 4;
    const mpy = h - pad - ((medY - minY) / spanY) * (h - pad - 20) - 4;
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mpx, 12);
    ctx.lineTo(mpx, h - pad);
    ctx.moveTo(pad, mpy);
    ctx.lineTo(w - 12, mpy);
    ctx.stroke();
    ctx.restore();

    const needle = normalizeSearchText(query);
    const dotR = validRows.length > 1000 ? 1.7 : 2.8;
    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      if (!row) continue;
      const xv = xVals[i] ?? minX;
      const yv = yVals[i] ?? minY;
      const px = pad + ((xv - minX) / spanX) * (w - pad - 20) + 4;
      const py = h - pad - ((yv - minY) / spanY) * (h - pad - 20) - 4;
      projectedPoints.push({ px, py, row });

      const matched = !needle || (normByCd.get(row.cd_mun) ?? "").includes(needle);
      ctx.beginPath();
      ctx.arc(px, py, matched ? dotR : 1.5, 0, Math.PI * 2);
      ctx.fillStyle = matched
        ? row.baixa_populacao
          ? "#e5b94c"
          : "#56b4e9"
        : "rgba(148, 163, 184, 0.24)";
      ctx.fill();
    }

    const xLabel = METRICS.find((m) => m.key === xKey)?.label ?? xKey;
    const yLabel = METRICS.find((m) => m.key === yKey)?.label ?? yKey;
    ctx.fillStyle = "#9db0c7";
    ctx.font = "11px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(`${xLabel}${useLog ? " (log)" : ""}`, pad, h - 10);
    ctx.fillText(yLabel, pad + 4, 24);
  };

  const renderAll = (): void => {
    renderTable();
    renderScatter();
  };

  searchInput.addEventListener("input", () => {
    query = searchInput.value;
    page = 0;
    renderAll();
  });

  scatterCanvas.addEventListener("click", (ev) => {
    const rect = scatterCanvas.getBoundingClientRect();
    const sx = ((ev.clientX - rect.left) / rect.width) * scatterCanvas.width;
    const sy = ((ev.clientY - rect.top) / rect.height) * scatterCanvas.height;
    let best: ExplorerRow | null = null;
    let bestDist = 14;
    for (const pt of projectedPoints) {
      const d = Math.hypot(sx - pt.px, sy - pt.py);
      if (d < bestDist) {
        bestDist = d;
        best = pt.row;
      }
    }
    if (best) {
      onSelectMunicipality(best);
    }
  });

  renderAll();
  return { refresh: renderAll };
}
