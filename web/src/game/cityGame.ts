import { formatPtBrCompact, type ExplorerRow } from "../data";

export interface CitySeal {
  readonly id: string;
  readonly icon: string;
  readonly label: string;
  readonly title: string;
}

export interface HomeCityRef {
  readonly cd_mun: string;
  readonly nome: string;
  readonly uf: string;
}

export interface DailyChallenge {
  readonly dateStr: string;
  readonly question: string;
  readonly metricLabel: string;
  readonly cityA: ExplorerRow;
  readonly cityB: ExplorerRow;
  readonly formattedA: string;
  readonly formattedB: string;
  readonly winner: "A" | "B";
}

const HOME_CITY_KEY = "civbr_home_city";

export function computeCitySeals(row: ExplorerRow): CitySeal[] {
  const seals: CitySeal[] = [];
  if (row.pib_pc !== null && row.pib_pc >= 60_000) {
    seals.push({
      id: "econ_hub",
      icon: "🪙",
      label: "Polo Econômico",
      title: "PIB per capita igual ou superior a R$ 60 mil",
    });
  }
  if (row.ideb_medio !== null && row.ideb_medio >= 6.0) {
    seals.push({
      id: "edu_ref",
      icon: "📚",
      label: "Educação · IDEB 2023",
      title: "IDEB médio >= 6,0 (INEP 2023)",
    });
  }
  if (row.alfabetizacao_pct !== null && row.alfabetizacao_pct !== undefined && row.alfabetizacao_pct >= 96.5) {
    seals.push({
      id: "literacy",
      icon: "🎓",
      label: "Alfabetização · Censo 2022",
      title: "Taxa de alfabetização (15+) >= 96,5% (IBGE 2022)",
    });
  }
  if (row.banda_larga_dens !== null && row.banda_larga_dens !== undefined && row.banda_larga_dens >= 40) {
    seals.push({
      id: "broadband",
      icon: "📡",
      label: "Conectividade Alta",
      title: "Banda larga >= 40 acessos/100 hab (Anatel)",
    });
  }
  if (row.gini !== null && row.gini <= 0.42) {
    seals.push({
      id: "low_gini",
      icon: "⚖️",
      label: "Gini 2010 · Baixa Desigualdade",
      title: "Índice de Gini <= 0,420 (Censo 2010)",
    });
  }
  if (
    row.crescimento_2010_2022_pct !== null &&
    row.crescimento_2010_2022_pct !== undefined &&
    row.crescimento_2010_2022_pct >= 1.5
  ) {
    seals.push({
      id: "fast_growth",
      icon: "📈",
      label: "Crescimento 2010–2022",
      title: "Crescimento populacional >= 1,5% a.a. (Censo 2022)",
    });
  }
  if (row.agua_rede_pct !== null && row.agua_rede_pct !== undefined && row.agua_rede_pct >= 95) {
    seals.push({
      id: "water",
      icon: "💧",
      label: "Água Universalizada",
      title: "Abastecimento por rede geral >= 95%",
    });
  }
  if (row.homicidio_100k !== null && row.homicidio_100k <= 5.0 && row.pop >= 20_000) {
    seals.push({
      id: "safe",
      icon: "🛡️",
      label: "Baixa Violência",
      title: "Homicídios <= 5,0/100k (>= 20k hab.)",
    });
  }
  return seals;
}

export function loadHomeCity(): HomeCityRef | null {
  try {
    const raw = window.localStorage.getItem(HOME_CITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === "object" &&
      "cd_mun" in parsed &&
      "nome" in parsed &&
      "uf" in parsed &&
      typeof parsed.cd_mun === "string" &&
      typeof parsed.nome === "string" &&
      typeof parsed.uf === "string"
    ) {
      return { cd_mun: parsed.cd_mun, nome: parsed.nome, uf: parsed.uf };
    }
  } catch {
    return null;
  }
  return null;
}

export function saveHomeCity(ref: HomeCityRef): void {
  try {
    window.localStorage.setItem(HOME_CITY_KEY, JSON.stringify(ref));
  } catch {
    // ignore storage quota errors
  }
}

export function clearHomeCity(): void {
  try {
    window.localStorage.removeItem(HOME_CITY_KEY);
  } catch {
    // ignore
  }
}

interface ChallengeMetric {
  readonly question: string;
  readonly label: string;
  readonly get: (r: ExplorerRow) => number | null | undefined;
  readonly fmt: (v: number) => string;
}

const CHALLENGE_METRICS: readonly ChallengeMetric[] = [
  {
    question: "Qual município tem maior PIB per capita?",
    label: "PIB per capita",
    get: (r) => r.pib_pc,
    fmt: (v) => formatPtBrCompact(v, "R$/hab"),
  },
  {
    question: "Qual município tem maior taxa de alfabetização (15+)?",
    label: "Alfabetização (15+)",
    get: (r) => r.alfabetizacao_pct,
    fmt: (v) => `${v.toFixed(1).replace(".", ",")}%`,
  },
  {
    question: "Qual município tem maior IDEB médio?",
    label: "IDEB médio",
    get: (r) => r.ideb_medio,
    fmt: (v) => v.toFixed(1).replace(".", ","),
  },
  {
    question: "Qual município cresceu mais entre 2010 e 2022?",
    label: "Crescimento 2010–22",
    get: (r) => r.crescimento_2010_2022_pct,
    fmt: (v) => `${v.toFixed(2).replace(".", ",")}% a.a.`,
  },
];

function hashDate(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function todayIsoDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function pickDailyChallenge(
  rows: readonly ExplorerRow[],
  dateStr = todayIsoDate(),
): DailyChallenge | null {
  const pool = rows.filter((r) => r.pop >= 30_000);
  if (pool.length < 2) return null;

  const h = hashDate(dateStr);
  const metric = CHALLENGE_METRICS[h % CHALLENGE_METRICS.length];
  if (!metric) return null;

  const valid = pool.filter((r) => {
    const v = metric.get(r);
    return v !== null && v !== undefined && Number.isFinite(v);
  });
  if (valid.length < 2) return null;

  const idxA = (h >>> 3) % valid.length;
  let idxB = (h >>> 7) % valid.length;
  if (idxB === idxA) idxB = (idxA + 1) % valid.length;

  const cityA = valid[idxA];
  let cityB = valid[idxB];
  if (!cityA || !cityB) return null;

  const valA = metric.get(cityA) ?? 0;
  let valB = metric.get(cityB) ?? 0;
  if (Math.abs(valA - valB) < 0.05) {
    const alt = valid.find((r, i) => i !== idxA && Math.abs((metric.get(r) ?? 0) - valA) >= 0.5);
    if (alt) {
      cityB = alt;
      valB = metric.get(cityB) ?? 0;
    }
  }

  return {
    dateStr,
    question: metric.question,
    metricLabel: metric.label,
    cityA,
    cityB,
    formattedA: metric.fmt(valA),
    formattedB: metric.fmt(valB),
    winner: valA >= valB ? "A" : "B",
  };
}

export function attachCitySealsAndHome(
  container: HTMLElement,
  row: ExplorerRow,
  ufFallback: string,
  onHomeChange?: () => void,
): void {
  const uf = row.uf ?? ufFallback;
  const actions = container.querySelector(".city-header-actions");
  if (actions) {
    const pinBtn = document.createElement("button");
    pinBtn.type = "button";
    pinBtn.className = "action-btn";
    pinBtn.dataset.testid = "btn-pin-home-city";
    const syncLabel = (): void => {
      const pinned = loadHomeCity()?.cd_mun === row.cd_mun;
      pinBtn.textContent = pinned ? "★ Minha Cidade" : "☆ Minha Cidade";
      pinBtn.classList.toggle("active", pinned);
    };
    syncLabel();
    pinBtn.addEventListener("click", () => {
      if (loadHomeCity()?.cd_mun === row.cd_mun) {
        clearHomeCity();
      } else {
        saveHomeCity({ cd_mun: row.cd_mun, nome: row.nome, uf });
      }
      syncLabel();
      onHomeChange?.();
    });
    actions.prepend(pinBtn);
  }

  const seals = computeCitySeals(row);
  if (seals.length === 0) return;

  const sealsBar = document.createElement("div");
  sealsBar.className = "city-section city-seals-bar";
  sealsBar.dataset.cityTab = "resumo";
  sealsBar.dataset.testid = "city-seals-bar";
  for (const s of seals) {
    const badge = document.createElement("span");
    badge.className = "city-seal-badge";
    badge.title = s.title;
    badge.textContent = `${s.icon} ${s.label}`;
    sealsBar.appendChild(badge);
  }

  const tabsOrHeader = container.querySelector(".city-tabs-bar") ?? container.querySelector(".city-header");
  if (tabsOrHeader) {
    tabsOrHeader.after(sealsBar);
  }
}

export function renderDailyChallengeModal(
  container: HTMLElement,
  rows: readonly ExplorerRow[],
  onOpenCity: (row: ExplorerRow) => void,
  onClose: () => void,
): void {
  const challenge = pickDailyChallenge(rows);
  if (!challenge) {
    container.innerHTML = `<div class="modal-card"><p>Desafio indisponível no momento.</p></div>`;
    return;
  }

  let picked: "A" | "B" | null = null;
  const render = (): void => {
    const isCorrect = picked !== null && picked === challenge.winner;
    const winnerRow = challenge.winner === "A" ? challenge.cityA : challenge.cityB;

    const esc = (s: string): string =>
      s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

    container.innerHTML = `
      <div class="modal-card" data-testid="daily-challenge-card">
        <div class="modal-header">
          <div>
            <h2>Desafio do Dia · ${esc(challenge.dateStr)}</h2>
            <p class="almanac-sub">${esc(challenge.metricLabel)} · Dados oficiais</p>
          </div>
          <button type="button" class="action-btn" data-testid="daily-close-btn">Fechar (Esc)</button>
        </div>
        <p class="daily-question">${esc(challenge.question)}</p>
        <div class="daily-choices">
          <button type="button" class="daily-choice-btn ${picked === "A" ? (challenge.winner === "A" ? "correct" : "wrong") : ""}" data-testid="daily-choice-a" ${picked ? "disabled" : ""}>
            <strong>${esc(challenge.cityA.nome)} (${esc(challenge.cityA.uf ?? "")})</strong>
            <span>${picked ? esc(challenge.formattedA) : "Escolher"}</span>
          </button>
          <button type="button" class="daily-choice-btn ${picked === "B" ? (challenge.winner === "B" ? "correct" : "wrong") : ""}" data-testid="daily-choice-b" ${picked ? "disabled" : ""}>
            <strong>${esc(challenge.cityB.nome)} (${esc(challenge.cityB.uf ?? "")})</strong>
            <span>${picked ? esc(challenge.formattedB) : "Escolher"}</span>
          </button>
        </div>
        ${
          picked
            ? `<div class="daily-result" data-testid="daily-result">
                <p>${isCorrect ? "🎉 Acertou!" : "Quase!"} <strong>${esc(winnerRow.nome)} (${esc(winnerRow.uf ?? "")})</strong> lidera com <strong>${esc(challenge.winner === "A" ? challenge.formattedA : challenge.formattedB)}</strong>.</p>
                <div class="daily-result-actions">
                  <button type="button" class="action-btn" data-testid="daily-share-btn">Compartilhar resultado</button>
                  <button type="button" class="action-btn" data-testid="daily-open-winner">Ver ${esc(winnerRow.nome)} no mapa →</button>
                </div>
              </div>`
            : ""
        }
      </div>
    `;

    container.querySelector('[data-testid="daily-close-btn"]')?.addEventListener("click", onClose);
    container.querySelector('[data-testid="daily-choice-a"]')?.addEventListener("click", () => {
      picked = "A";
      render();
    });
    container.querySelector('[data-testid="daily-choice-b"]')?.addEventListener("click", () => {
      picked = "B";
      render();
    });
    const shareBtn = container.querySelector<HTMLButtonElement>('[data-testid="daily-share-btn"]');
    shareBtn?.addEventListener("click", () => {
      const msg = `Civ-Brasil · Desafio ${challenge.dateStr}: ${isCorrect ? "Acertei!" : "Participei!"} ${winnerRow.nome} (${winnerRow.uf ?? ""}) lidera em ${challenge.metricLabel} (${challenge.winner === "A" ? challenge.formattedA : challenge.formattedB}) — ${window.location.origin}/?uf=${winnerRow.uf ?? "BR"}&cidade=${winnerRow.cd_mun}`;
      void navigator.clipboard?.writeText(msg).catch(() => undefined);
      shareBtn.textContent = "Resultado copiado!";
    });
    container.querySelector('[data-testid="daily-open-winner"]')?.addEventListener("click", () => {
      onClose();
      onOpenCity(winnerRow);
    });
  };
  render();
}

export function attachTurnTimeline(
  container: HTMLElement,
  row: ExplorerRow,
  onOpenGrowthLens?: () => void,
): void {
  if (container.querySelector('[data-testid="turn-timeline"]')) return;
  const rate = row.crescimento_2010_2022_pct;
  const pop2010 =
    rate !== null && rate !== undefined && Number.isFinite(rate) && rate > -99
      ? Math.round(row.pop / Math.pow(1 + rate / 100, 12))
      : null;
  const fmtPop = (v: number): string => Math.round(v).toLocaleString("pt-BR");
  const rateTxt =
    rate !== null && rate !== undefined && Number.isFinite(rate)
      ? `${rate >= 0 ? "+" : ""}${rate.toFixed(2).replace(".", ",")}% a.a.`
      : "—";

  const sec = document.createElement("section");
  sec.className = "city-section turn-timeline";
  sec.dataset.cityTab = "resumo";
  sec.dataset.testid = "turn-timeline";
  sec.innerHTML = `
    <div class="turn-timeline-head">
      <span>⏳ Linha do Tempo de Turnos</span>
      ${
        onOpenGrowthLens
          ? `<button type="button" class="action-btn" data-testid="btn-timeline-growth">Ver Crescimento no mapa →</button>`
          : ""
      }
    </div>
    <div class="turn-timeline-steps">
      <div class="turn-step"><strong>2010</strong><span>${pop2010 !== null ? `${fmtPop(pop2010)} hab (est.)` : "Censo anterior"}</span></div>
      <div class="turn-step active"><strong>2022 · Censo</strong><span>${fmtPop(row.pop)} hab (${rateTxt})${row.idade_mediana != null ? ` · Idade med. ${row.idade_mediana.toFixed(1).replace(".", ",")} anos` : ""}</span></div>
      <div class="turn-step"><strong>2024–2026 · Turno atual</strong><span>${row.caged_saldo_12m != null ? `Saldo CAGED 12m: ${row.caged_saldo_12m >= 0 ? "+" : ""}${Math.round(row.caged_saldo_12m).toLocaleString("pt-BR")}` : "Eleições 2024 · CAGED"}</span></div>
    </div>
  `;
  const anchor = container.querySelector(".city-seals-bar, .city-tabs-bar");
  if (anchor) {
    anchor.after(sec);
  } else {
    container.appendChild(sec);
  }
  if (onOpenGrowthLens) {
    sec
      .querySelector('[data-testid="btn-timeline-growth"]')
      ?.addEventListener("click", onOpenGrowthLens);
  }
}

