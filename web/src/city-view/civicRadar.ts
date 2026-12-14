import type { ExplorerRow } from "../data";

export interface CivicAxis {
  readonly label: string;
  readonly score: number;
  readonly hint: string;
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function computeCivicRadar(row: ExplorerRow): readonly CivicAxis[] {
  const econ = clampScore(((row.pib_pc ?? 0) / 80_000) * 100);
  const edu = row.ideb_medio != null ? clampScore(((row.ideb_medio - 2.5) / 5.0) * 100) : 0;
  const leitos1k = row.pop > 0 && row.leitos != null ? (row.leitos / row.pop) * 1000 : 0;
  const saude = clampScore((leitos1k / 4.0) * 100);
  const san = row.saneamento_pct != null ? clampScore(row.saneamento_pct) : 0;
  const seg =
    row.homicidio_100k != null
      ? clampScore(100 - (row.homicidio_100k / 60) * 100)
      : 50;

  return [
    { label: "Economia", score: econ, hint: "PIB per capita" },
    { label: "Educação", score: edu, hint: "IDEB Médio" },
    { label: "Saúde", score: saude, hint: "Leitos / 1k hab" },
    { label: "Saneamento", score: san, hint: "Esgoto adequado" },
    { label: "Segurança", score: seg, hint: "Menor homicídio/100k" },
  ];
}

export function renderCivicRadarSection(row: ExplorerRow): HTMLElement {
  const section = document.createElement("section");
  section.className = "city-section";
  section.dataset.cityTab = "resumo";
  section.dataset.testid = "civic-radar-section";

  const h3 = document.createElement("h3");
  h3.className = "city-section-title";
  h3.textContent = "Termômetro Cívico (0–100)";
  section.appendChild(h3);

  const bars = document.createElement("div");
  bars.className = "city-citizens-bars";
  for (const ax of computeCivicRadar(row)) {
    const item = document.createElement("div");
    item.className = "city-bar-row";

    const labelRow = document.createElement("div");
    labelRow.className = "city-bar-labels";
    const left = document.createElement("span");
    left.textContent = `${ax.label} · ${ax.hint}`;
    const right = document.createElement("span");
    right.textContent = `${ax.score}/100`;
    labelRow.append(left, right);

    const track = document.createElement("div");
    track.className = "city-bar-track civic-bar-track";
    const tierClass =
      ax.score >= 70 ? "civic-fill-high" : ax.score >= 40 ? "civic-fill-mid" : "civic-fill-low";
    const fill = document.createElement("div");
    fill.className = `city-bar-fill ${tierClass}`;
    fill.style.width = `${Math.max(4, ax.score)}%`;
    const mid = document.createElement("span");
    mid.className = "civic-bar-mid";
    mid.title = "Referência 50/100";
    track.append(fill, mid);

    item.append(labelRow, track);
    bars.appendChild(item);
  }
  section.appendChild(bars);
  return section;
}
