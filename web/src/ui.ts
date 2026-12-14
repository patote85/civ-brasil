import { BIOME_ORDER, BIOME_STYLES } from "./art/terrain";
import {
  buildLegendBuckets,
  computeLensHistogram,
  computeLensPercentile,
  formatPtBrCompact,
  getLensDirection,
  NO_DATA_COLOR,
  type LensMetadata,
  type PositionalLensData,
  type UfGridDataset,
  type VisualMode,
} from "./data";

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const YIELD_ICONS: Readonly<Record<string, string>> = {
  pop: `<svg class="yield-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5" r="3" fill="#38bdf8"/><path d="M3 14c0-2.8 2.2-4.5 5-4.5s5 1.7 5 4.5z" fill="#38bdf8"/></svg>`,
  gold: `<svg class="yield-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="#eab308" stroke="#fef08a" stroke-width="1.2"/><text x="8" y="11" text-anchor="middle" font-size="8.5" font-weight="700" fill="#1e293b">$</text></svg>`,
  prod: `<svg class="yield-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="none" stroke="#fb923c" stroke-width="2.4"/><path d="M8 1.8v2.2M8 12v2.2M1.8 8h2.2M12 8h2.2M3.6 3.6l1.5 1.5M10.9 10.9l1.5 1.5M12.4 3.6l-1.5 1.5M5.1 10.9l-1.5 1.5" stroke="#fb923c" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  food: `<svg class="yield-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14V4M8 5C5.5 5 4 3.2 4 2c2 0 4 1.2 4 3zm0 3c2.5 0 4-1.8 4-3-2 0-4 1.2-4 3zm0 2c-2.5 0-4-1.6-4-2.8 2 0 4 1.1 4 2.8z" fill="#84cc16" stroke="#84cc16" stroke-width="1" stroke-linejoin="round"/></svg>`,
  hex: `<svg class="yield-icon" viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1.5 13.8,4.8 13.8,11.2 8,14.5 2.2,11.2 2.2,4.8" fill="none" stroke="#d4a226" stroke-width="1.5"/></svg>`,
};

export function renderYieldsBar(
  container: HTMLElement,
  grid: UfGridDataset,
  popOverride?: number | null,
): void {
  container.replaceChildren();
  const items: readonly [string, string, string][] = [
    ["pop", "População", formatPtBrCompact(popOverride ?? grid.yields.pop, "habitantes")],
    ["gold", "Ouro (PIB)", formatPtBrCompact(grid.yields.pib_mil, "R$ mil")],
    ["prod", "Produção (Ind.)", formatPtBrCompact(grid.yields.vab_ind_mil, "R$ mil")],
    ["food", "Comida (Agro)", formatPtBrCompact(grid.yields.vab_agro_mil, "R$ mil")],
    ["hex", "Território", `${grid.hex_count} hex · ${grid.mun_count} mun`],
  ];

  for (const [iconKey, label, value] of items) {
    const pill = document.createElement("span");
    pill.className = "yield-pill";

    const iconWrap = document.createElement("span");
    iconWrap.className = "yield-icon-wrap";
    iconWrap.innerHTML = YIELD_ICONS[iconKey] ?? "";

    const lbl = document.createElement("span");
    lbl.className = "yield-label";
    lbl.textContent = `${label}:`;

    const val = document.createElement("strong");
    val.textContent = value;

    pill.append(iconWrap, lbl, val);
    container.appendChild(pill);
  }
}

export interface PopoverRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PopoverSize {
  width: number;
  height: number;
}

export function computeClampedPopoverPosition(
  anchorRect: PopoverRect,
  popSize: PopoverSize,
  vw: number,
  vh: number,
  margin = 10,
): { left: number; top: number; maxHeight: number } {
  const maxWidth = Math.max(200, vw - margin * 2);
  const effectiveW = Math.min(popSize.width, maxWidth);
  const maxHeight = Math.max(160, vh - margin * 2);
  const effectiveH = Math.min(popSize.height, maxHeight);

  let left = anchorRect.left;
  if (left + effectiveW > vw - margin) {
    left = anchorRect.right - effectiveW;
  }
  left = Math.max(margin, Math.min(left, vw - margin - effectiveW));

  let top = anchorRect.bottom + 6;
  if (top + effectiveH > vh - margin) {
    const aboveTop = anchorRect.top - 6 - effectiveH;
    if (aboveTop >= margin) {
      top = aboveTop;
    } else {
      top = Math.max(margin, vh - margin - effectiveH);
    }
  }

  return {
    left: Math.round(left),
    top: Math.round(top),
    maxHeight: Math.round(maxHeight),
  };
}

export function applyClampedPopoverPosition(anchor: HTMLElement, popover: HTMLElement): void {
  const anchorRect = anchor.getBoundingClientRect();
  const rect = popover.getBoundingClientRect();
  const popWidth = rect.width || popover.offsetWidth || 320;
  const popHeight = rect.height || popover.offsetHeight || 360;
  const { left, top, maxHeight } = computeClampedPopoverPosition(
    anchorRect,
    { width: popWidth, height: popHeight },
    window.innerWidth,
    window.innerHeight,
  );
  const boundedMaxHeight = Math.min(maxHeight, Math.max(160, window.innerHeight - top - 10));
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
  popover.style.maxHeight = `${boundedMaxHeight}px`;
}

const QUICK_LENS_PRIORITY = ["terreno", "ouro", "producao", "cidadaos", "populacao", "educacao"];

export function renderLensButtons(
  container: HTMLElement,
  lenses: readonly LensMetadata[],
  activeId: string,
  onSelect: (id: string) => void,
): void {
  container.replaceChildren();

  const quickLenses: LensMetadata[] = [];
  const usedIds = new Set<string>();
  for (const pid of QUICK_LENS_PRIORITY) {
    if (quickLenses.length >= 5) break;
    const found = lenses.find((l) => l.id === pid);
    if (found) {
      quickLenses.push(found);
      usedIds.add(found.id);
    }
  }
  for (const lens of lenses) {
    if (quickLenses.length >= 5) break;
    if (!usedIds.has(lens.id)) {
      quickLenses.push(lens);
      usedIds.add(lens.id);
    }
  }

  const segGroup = document.createElement("div");
  segGroup.className = "lens-segmented";
  for (const lens of quickLenses) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.ariaSelected = String(lens.id === activeId);
    btn.className = lens.id === activeId ? "lens-btn active" : "lens-btn";
    btn.textContent = lens.civ_name;
    btn.title = `${lens.civ_name} (${lens.br_name})`;
    btn.dataset.lensId = lens.id;
    btn.addEventListener("click", () => onSelect(lens.id));
    segGroup.appendChild(btn);
  }
  container.appendChild(segGroup);

  if (lenses.length > quickLenses.length) {
    const activeMeta = lenses.find((l) => l.id === activeId);
    const activeOutsideQuick = activeMeta && !usedIds.has(activeMeta.id);

    const wrap = document.createElement("div");
    wrap.className = "lens-more-wrap";

    const moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = activeOutsideQuick ? "lens-more-btn active" : "lens-more-btn";
    moreBtn.dataset.testid = "lens-more-btn";
    moreBtn.setAttribute("aria-expanded", "false");
    moreBtn.textContent = activeOutsideQuick
      ? `Lentes: ${activeMeta.civ_name} ▾`
      : `Mais lentes (${lenses.length}) ▾`;

    const popover = document.createElement("div");
    popover.className = "lens-popover hidden";
    popover.dataset.testid = "lens-popover";
    popover.role = "menu";

    const groups = new Map<string, LensMetadata[]>();
    for (const lens of lenses) {
      const grp = lens.group ?? "Indicadores";
      const list = groups.get(grp);
      if (list) list.push(lens);
      else groups.set(grp, [lens]);
    }

    for (const [grpName, items] of groups.entries()) {
      const grpBlock = document.createElement("div");
      grpBlock.className = "lens-popover-group";
      const grpTitle = document.createElement("div");
      grpTitle.className = "lens-popover-group-title";
      grpTitle.textContent = grpName;
      grpBlock.appendChild(grpTitle);

      for (const lens of items) {
        const itemBtn = document.createElement("button");
        itemBtn.type = "button";
        itemBtn.role = "menuitem";
        itemBtn.dataset.lensId = lens.id;
        itemBtn.className = lens.id === activeId ? "lens-menu-item active" : "lens-menu-item";

        const titleLine = document.createElement("div");
        titleLine.className = "lens-menu-item-title";
        const yearTag = lens.ano_ref <= 2010 ? ` · ${lens.ano_ref}` : "";
        titleLine.textContent = `${lens.civ_name} (${lens.br_name})${yearTag}`;

        const descLine = document.createElement("div");
        descLine.className = "lens-menu-item-desc";
        descLine.textContent = lens.note;

        itemBtn.append(titleLine, descLine);
        itemBtn.addEventListener("click", () => {
          popover.classList.add("hidden");
          moreBtn.setAttribute("aria-expanded", "false");
          onSelect(lens.id);
        });
        grpBlock.appendChild(itemBtn);
      }
      popover.appendChild(grpBlock);
    }

    moreBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const willOpen = popover.classList.contains("hidden");
      popover.classList.toggle("hidden", !willOpen);
      moreBtn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        applyClampedPopoverPosition(moreBtn, popover);
      }
    });

    wrap.append(moreBtn, popover);
    container.appendChild(wrap);
  }
}

export function renderLegend(
  container: HTMLElement,
  lensMeta: LensMetadata,
  lensData: PositionalLensData,
  mode: VisualMode,
  activeBucket: number | null,
  onHoverBucket: (bucketIndex: number | null) => void,
  onInterpret?: () => void,
  options?: {
    collapsed?: boolean;
    onToggleCollapse?: () => void;
    lockedBucket?: number | null;
    onSelectBucket?: (bucketIndex: number | null) => void;
  },
): void {
  container.replaceChildren();
  const collapsed = Boolean(options?.collapsed);
  const lockedBucket = options?.lockedBucket ?? null;
  container.classList.toggle("collapsed", collapsed);

  const header = document.createElement("div");
  header.className = "legend-header";

  const title = document.createElement("h2");
  title.className = "legend-title";
  title.textContent = `${lensMeta.civ_name} · ${lensMeta.br_name}`;

  const headerControls = document.createElement("div");
  headerControls.className = "legend-header-controls";

  if (lockedBucket !== null) {
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "legend-clear-btn";
    clearBtn.dataset.testid = "legend-clear-filter";
    clearBtn.textContent = "Limpar filtro";
    clearBtn.title = "Remover filtro de faixa no mapa";
    clearBtn.addEventListener("click", () => options?.onSelectBucket?.(null));
    headerControls.appendChild(clearBtn);
  }

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "legend-toggle-btn";
  toggleBtn.dataset.testid = "legend-toggle";
  toggleBtn.setAttribute("aria-expanded", String(!collapsed));
  toggleBtn.title = collapsed ? "Expandir legenda" : "Recolher legenda";
  toggleBtn.textContent = collapsed ? "▾" : "▴";
  toggleBtn.addEventListener("click", () => options?.onToggleCollapse?.());
  headerControls.appendChild(toggleBtn);

  header.append(title, headerControls);

  const dirInfo = getLensDirection(lensMeta.id, lensMeta.kind);
  const sub = document.createElement("div");
  sub.className = "legend-sub";
  const dirBadge = document.createElement("span");
  dirBadge.className = `legend-dir legend-dir-${dirInfo.kind}`;
  dirBadge.dataset.testid = "legend-direction";
  dirBadge.textContent = dirInfo.label;

  const subText = document.createElement("span");
  if (lockedBucket !== null) {
    subText.textContent = "Filtro ativo · clique na faixa para limpar";
  } else {
    subText.textContent =
      lensMeta.id === "terreno"
        ? "Clique em um bioma para filtrar"
        : `Unidade: ${lensMeta.unit} · clique para filtrar`;
  }
  sub.append(dirBadge, subText);

  const list = document.createElement("ul");
  list.className = "legend-items";

  const bindBucketItem = (item: HTMLLIElement, idx: number): void => {
    const isLocked = lockedBucket === idx;
    const isActive = activeBucket === idx || isLocked;
    item.className = isLocked
      ? "legend-item active locked"
      : isActive
        ? "legend-item active"
        : "legend-item";
    item.role = "button";
    item.tabIndex = 0;
    item.dataset.bucketIdx = String(idx);
    item.setAttribute("aria-pressed", String(isLocked));

    const toggleBucket = (): void => {
      options?.onSelectBucket?.(isLocked ? null : idx);
    };
    item.addEventListener("mouseenter", () => onHoverBucket(idx));
    item.addEventListener("mouseleave", () => onHoverBucket(null));
    item.addEventListener("click", toggleBucket);
    item.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        toggleBucket();
      }
    });
  };

  if (lensMeta.id === "terreno") {
    const biomeCounts = new Array<number>(BIOME_ORDER.length).fill(0);
    for (const v of lensData.values) {
      if (v !== null) {
        const bi = Math.round(v);
        if (bi >= 0 && bi < biomeCounts.length) {
          biomeCounts[bi] = (biomeCounts[bi] ?? 0) + 1;
        }
      }
    }
    const maxBiome = Math.max(1, ...biomeCounts);
    BIOME_ORDER.forEach((biomeId, idx) => {
      const style = BIOME_STYLES[biomeId];
      const count = biomeCounts[idx] ?? 0;
      const item = document.createElement("li");
      bindBucketItem(item, idx);

      const swatch = document.createElement("span");
      swatch.className = "legend-swatch";
      swatch.style.backgroundColor = style.base;

      const label = document.createElement("span");
      label.className = "legend-label";
      label.textContent = style.label;

      const histWrap = document.createElement("span");
      histWrap.className = "legend-hist";
      const bar = document.createElement("span");
      bar.className = "legend-hist-bar";
      bar.style.width = `${Math.round((count / maxBiome) * 100)}%`;
      bar.style.backgroundColor = style.base;
      const cnt = document.createElement("span");
      cnt.className = "legend-hist-count";
      cnt.textContent = String(count);
      histWrap.append(bar, cnt);

      item.append(swatch, label, histWrap);
      list.appendChild(item);
    });
  } else {
    const buckets = buildLegendBuckets(lensData, lensMeta.palette, mode);
    const hist = computeLensHistogram(lensData, buckets.length);
    buckets.forEach((bucket, idx) => {
      const count = hist.counts[idx] ?? 0;
      const item = document.createElement("li");
      bindBucketItem(item, idx);

      const swatch = document.createElement("span");
      swatch.className = "legend-swatch";
      swatch.style.backgroundColor = bucket.color;

      const label = document.createElement("span");
      label.className = "legend-label";
      label.textContent = bucket.label;

      const histWrap = document.createElement("span");
      histWrap.className = "legend-hist";
      const bar = document.createElement("span");
      bar.className = "legend-hist-bar";
      bar.style.width = `${Math.round((count / hist.maxCount) * 100)}%`;
      bar.style.backgroundColor = bucket.color;
      const cnt = document.createElement("span");
      cnt.className = "legend-hist-count";
      cnt.textContent = String(count);
      histWrap.append(bar, cnt);

      item.append(swatch, label, histWrap);
      list.appendChild(item);
    });

    if (hist.nullCount > 0) {
      const emptyItem = document.createElement("li");
      emptyItem.className = "legend-item";
      const swatch = document.createElement("span");
      swatch.className = "legend-swatch";
      swatch.style.backgroundColor = NO_DATA_COLOR;
      const label = document.createElement("span");
      label.className = "legend-label";
      label.textContent = "Sem dado";
      const cnt = document.createElement("span");
      cnt.className = "legend-hist-count";
      cnt.textContent = String(hist.nullCount);
      emptyItem.append(swatch, label, cnt);
      list.appendChild(emptyItem);
    }
  }

  const meta = document.createElement("div");
  meta.className = "legend-meta";
  meta.textContent = `Fonte: ${lensMeta.source_label} · Ano: ${lensMeta.ano_ref}. ${lensMeta.note}`;

  container.append(header, sub, list, meta);
  if (onInterpret) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "legend-interpret-btn";
    btn.dataset.testid = "legend-interpret-link";
    btn.textContent = "Como interpretar →";
    btn.addEventListener("click", onInterpret);
    container.appendChild(btn);
  }
}

export function buildTooltipHtml(
  grid: UfGridDataset,
  hexIndex: number,
  lensMeta: LensMetadata,
  lensData: PositionalLensData,
): string {
  const h3Cell = grid.h3[hexIndex] ?? "";
  const area = grid.area_km2[hexIndex] ?? 0;
  const munIndices = grid.mun_idx[hexIndex] ?? [];
  const nomes = munIndices
    .map((idx) => grid.municipios[idx] ?? "")
    .filter(Boolean)
    .map(escapeHtml)
    .join(", ");

  const rawValue = lensData.values[hexIndex] ?? null;
  let formattedVal: string;
  if (rawValue === null) {
    formattedVal = "Sem dado";
  } else if (lensMeta.id === "terreno") {
    const biomeId = BIOME_ORDER[Math.round(rawValue)];
    formattedVal = biomeId ? BIOME_STYLES[biomeId].label : "Terreno";
  } else {
    formattedVal = formatPtBrCompact(rawValue, lensMeta.unit);
  }

  const titleLine = h3Cell.startsWith("c1:")
    ? `<div class="tooltip-title">${nomes || "Município"}</div>`
    : `<div class="tooltip-title">H3 ${escapeHtml(h3Cell)}</div>`;
  const subLine = h3Cell.startsWith("c1:")
    ? `<div class="tooltip-muns">1 Hex = 1 Município · ${area.toFixed(1).replace(".", ",")} km²</div>`
    : `<div class="tooltip-muns">${munIndices.length} ${munIndices.length === 1 ? "município" : "municípios"} · ${area.toFixed(1).replace(".", ",")} km²</div><div class="tooltip-muns">${nomes}</div>`;

  const pct = lensMeta.id === "terreno" ? null : computeLensPercentile(lensData.values, rawValue);
  const pctText = pct !== null ? ` · P${pct} no mapa` : "";

  return [
    titleLine,
    `<div class="tooltip-val">${escapeHtml(lensMeta.civ_name)}: ${escapeHtml(formattedVal)}${escapeHtml(pctText)}</div>`,
    subLine,
  ].join("");
}

export function renderStatus(container: HTMLElement, text: string, isError = false): void {
  container.textContent = text;
  container.classList.toggle("error", isError);
}
