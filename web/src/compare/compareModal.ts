import type { BrUfSummary } from "../br/brData";
import { normalizeSearchText, type ExplorerRow } from "../data";
import { escapeHtml } from "../ui";
import { compareMunicipalities, compareUfs, findSimilarCities, type CompareResult } from "./compare";

export interface CompareModalOptions {
  readonly mode: "mun" | "uf";
  readonly municipios: readonly ExplorerRow[];
  readonly ufs: readonly BrUfSummary[];
  readonly initialA?: string;
  readonly initialB?: string;
  readonly onStateChange?: (pair: [string, string] | null) => void;
  readonly onClose: () => void;
}

function renderResultHtml(res: CompareResult): string {
  const rowsHtml = res.metrics
    .map(
      (m) => `
      <div class="compare-metric-row" data-testid="compare-metric-row">
        <div class="compare-side-a ${m.winner === "A" ? "winner" : ""}">
          <span class="compare-val">${escapeHtml(m.formattedA)}</span>
          <div class="compare-bar-track left"><div class="compare-bar-fill a" data-pct="${m.pctA}"></div></div>
        </div>
        <div class="compare-metric-label">${escapeHtml(m.label)}</div>
        <div class="compare-side-b ${m.winner === "B" ? "winner" : ""}">
          <div class="compare-bar-track right"><div class="compare-bar-fill b" data-pct="${m.pctB}"></div></div>
          <span class="compare-val">${escapeHtml(m.formattedB)}</span>
        </div>
      </div>`,
    )
    .join("");

  return `
    <div class="compare-scoreboard">
      <div class="compare-team a">
        <strong>${escapeHtml(res.labelA)}</strong>
        <span class="compare-score">${res.winsA} vitórias</span>
      </div>
      <div class="compare-vs">VS</div>
      <div class="compare-team b">
        <strong>${escapeHtml(res.labelB)}</strong>
        <span class="compare-score">${res.winsB} vitórias</span>
      </div>
    </div>
    <p class="compare-fair-note" data-testid="compare-fair-note">Placar considera apenas indicadores per capita, proporcionais e de qualidade.</p>
    <div class="compare-metrics-list">${rowsHtml}</div>
  `;
}

export function renderCompareModal(container: HTMLElement, options: CompareModalOptions): void {
  let activeMode: "mun" | "uf" = options.mode;
  const sortedMuns = [...options.municipios].sort((a, b) => b.pop - a.pop);
  const normSearchByCd = new Map<string, string>();
  for (const m of sortedMuns) {
    normSearchByCd.set(m.cd_mun, normalizeSearchText(`${m.nome} ${m.uf ?? ""}`));
  }
  const sortedUfs = [...options.ufs].sort((a, b) => b.pop - a.pop);

  let selMunA = options.initialA && sortedMuns.some((m) => m.cd_mun === options.initialA)
    ? options.initialA
    : (sortedMuns[0]?.cd_mun ?? "");
  let selMunB = options.initialB && sortedMuns.some((m) => m.cd_mun === options.initialB)
    ? options.initialB
    : (sortedMuns[1]?.cd_mun ?? sortedMuns[0]?.cd_mun ?? "");

  const initUfA = options.initialA?.toUpperCase();
  const initUfB = options.initialB?.toUpperCase();
  let selUfA = initUfA && sortedUfs.some((u) => u.uf === initUfA)
    ? initUfA
    : (sortedUfs[0]?.uf ?? "SP");
  let selUfB = initUfB && sortedUfs.some((u) => u.uf === initUfB)
    ? initUfB
    : (sortedUfs[1]?.uf ?? sortedUfs[0]?.uf ?? "RJ");

  let filterA = "";
  let filterB = "";

  const emitChange = (): void => {
    if (!options.onStateChange) return;
    if (activeMode === "mun" && selMunA && selMunB) {
      options.onStateChange([selMunA, selMunB]);
    } else if (activeMode === "uf" && selUfA && selUfB) {
      options.onStateChange([selUfA, selUfB]);
    }
  };

  const render = (): void => {
    const isMun = activeMode === "mun";
    const normA = normalizeSearchText(filterA);
    const normB = normalizeSearchText(filterB);

    const buildMunList = (selectedCd: string, normNeedle: string): ExplorerRow[] => {
      const filtered = sortedMuns
        .filter((m) => !normNeedle || (normSearchByCd.get(m.cd_mun) ?? "").includes(normNeedle))
        .slice(0, 80);
      if (!filtered.some((m) => m.cd_mun === selectedCd)) {
        const selectedRow = sortedMuns.find((m) => m.cd_mun === selectedCd);
        if (selectedRow) return [selectedRow, ...filtered];
      }
      return filtered;
    };

    const listA = isMun
      ? buildMunList(selMunA, normA)
      : sortedUfs.filter(
          (u) => u.uf === selUfA || !normA || normalizeSearchText(`${u.nome} ${u.uf}`).includes(normA),
        );

    const listB = isMun
      ? buildMunList(selMunB, normB)
      : sortedUfs.filter(
          (u) => u.uf === selUfB || !normB || normalizeSearchText(`${u.nome} ${u.uf}`).includes(normB),
        );

    const optionsHtmlA = isMun
      ? (listA as ExplorerRow[])
          .map(
            (m) =>
              `<option value="${escapeHtml(m.cd_mun)}" ${m.cd_mun === selMunA ? "selected" : ""}>${escapeHtml(m.nome)} (${escapeHtml(m.uf ?? "")})</option>`,
          )
          .join("")
      : (listA as BrUfSummary[])
          .map(
            (u) =>
              `<option value="${escapeHtml(u.uf)}" ${u.uf === selUfA ? "selected" : ""}>${escapeHtml(u.nome)} (${escapeHtml(u.uf)})</option>`,
          )
          .join("");

    const optionsHtmlB = isMun
      ? (listB as ExplorerRow[])
          .map(
            (m) =>
              `<option value="${escapeHtml(m.cd_mun)}" ${m.cd_mun === selMunB ? "selected" : ""}>${escapeHtml(m.nome)} (${escapeHtml(m.uf ?? "")})</option>`,
          )
          .join("")
      : (listB as BrUfSummary[])
          .map(
            (u) =>
              `<option value="${escapeHtml(u.uf)}" ${u.uf === selUfB ? "selected" : ""}>${escapeHtml(u.nome)} (${escapeHtml(u.uf)})</option>`,
          )
          .join("");

    let bodyHtml = `<p class="city-empty">Dados insuficientes para comparação.</p>`;
    let similarHtml = "";
    if (isMun) {
      const a = sortedMuns.find((m) => m.cd_mun === selMunA);
      const b = sortedMuns.find((m) => m.cd_mun === selMunB);
      if (a && b) bodyHtml = renderResultHtml(compareMunicipalities(a, b));
      if (a) {
        const similar = findSimilarCities(a, sortedMuns, 3);
        if (similar.length > 0) {
          similarHtml = `
            <div class="compare-similar-bar" data-testid="compare-similar-bar">
              <span class="compare-similar-label">Cidades com porte parecido:</span>
              ${similar
                .map(
                  (m) =>
                    `<button type="button" class="compare-similar-chip ${m.cd_mun === selMunB ? "active" : ""}" data-testid="compare-similar-chip" data-cd="${escapeHtml(m.cd_mun)}">${escapeHtml(m.nome)} (${escapeHtml(m.uf ?? "")})</button>`,
                )
                .join("")}
            </div>
          `;
        }
      }
    } else {
      const a = sortedUfs.find((u) => u.uf === selUfA);
      const b = sortedUfs.find((u) => u.uf === selUfB);
      if (a && b) bodyHtml = renderResultHtml(compareUfs(a, b));
    }

    container.innerHTML = `
      <div class="modal-card modal-card-wide">
        <div class="modal-header">
          <div>
            <h2>Comparador Versus · civ-brasil</h2>
            <p class="almanac-sub">Compare municípios ou estados lado a lado nos indicadores oficiais</p>
          </div>
          <button type="button" class="action-btn" data-testid="compare-close-btn">Fechar (Esc)</button>
        </div>
        <div class="compare-toolbar">
          <div class="compare-mode-tabs">
            <button type="button" class="action-btn ${isMun ? "active" : ""}" data-testid="compare-mode-mun">Municípios (${sortedMuns.length})</button>
            <button type="button" class="action-btn ${!isMun ? "active" : ""}" data-testid="compare-mode-uf" ${sortedUfs.length < 2 ? "disabled" : ""}>Estados (${sortedUfs.length})</button>
          </div>
          <button type="button" class="action-btn" data-testid="compare-swap-btn" title="Inverter lados">⇄ Inverter</button>
        </div>
        <div class="compare-pickers">
          <div class="compare-picker">
            <input type="search" class="compare-filter" data-testid="compare-filter-a" placeholder="Filtrar Lado A…" value="${escapeHtml(filterA)}" />
            <select class="compare-select" data-testid="compare-select-a">${optionsHtmlA}</select>
          </div>
          <div class="compare-picker">
            <input type="search" class="compare-filter" data-testid="compare-filter-b" placeholder="Filtrar Lado B…" value="${escapeHtml(filterB)}" />
            <select class="compare-select" data-testid="compare-select-b">${optionsHtmlB}</select>
          </div>
        </div>
        ${similarHtml}
        <div class="compare-body">${bodyHtml}</div>
      </div>
    `;

    container.querySelectorAll<HTMLElement>(".compare-bar-fill[data-pct]").forEach((bar) => {
      const pct = Number(bar.dataset.pct);
      bar.style.width = `${Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0}%`;
    });

    container.querySelectorAll<HTMLButtonElement>(".compare-similar-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cd = btn.dataset.cd;
        if (!cd) return;
        selMunB = cd;
        filterB = "";
        emitChange();
        render();
      });
    });

    container.querySelector('[data-testid="compare-close-btn"]')?.addEventListener("click", options.onClose);
    container.querySelector('[data-testid="compare-mode-mun"]')?.addEventListener("click", () => {
      activeMode = "mun";
      filterA = "";
      filterB = "";
      emitChange();
      render();
    });
    container.querySelector('[data-testid="compare-mode-uf"]')?.addEventListener("click", () => {
      if (sortedUfs.length < 2) return;
      activeMode = "uf";
      filterA = "";
      filterB = "";
      emitChange();
      render();
    });
    container.querySelector('[data-testid="compare-swap-btn"]')?.addEventListener("click", () => {
      if (activeMode === "mun") {
        [selMunA, selMunB] = [selMunB, selMunA];
      } else {
        [selUfA, selUfB] = [selUfB, selUfA];
      }
      emitChange();
      render();
    });

    const inputA = container.querySelector<HTMLInputElement>('[data-testid="compare-filter-a"]');
    const inputB = container.querySelector<HTMLInputElement>('[data-testid="compare-filter-b"]');
    const selectA = container.querySelector<HTMLSelectElement>('[data-testid="compare-select-a"]');
    const selectB = container.querySelector<HTMLSelectElement>('[data-testid="compare-select-b"]');

    inputA?.addEventListener("input", () => {
      filterA = inputA.value;
      render();
      const restored = container.querySelector<HTMLInputElement>('[data-testid="compare-filter-a"]');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });
    inputB?.addEventListener("input", () => {
      filterB = inputB.value;
      render();
      const restored = container.querySelector<HTMLInputElement>('[data-testid="compare-filter-b"]');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });
    selectA?.addEventListener("change", () => {
      if (activeMode === "mun") selMunA = selectA.value;
      else selUfA = selectA.value;
      emitChange();
      render();
    });
    selectB?.addEventListener("change", () => {
      if (activeMode === "mun") selMunB = selectB.value;
      else selUfB = selectB.value;
      emitChange();
      render();
    });
  };

  render();
}
