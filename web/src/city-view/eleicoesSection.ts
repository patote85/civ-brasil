export type TseCandidateTuple = readonly [name: string, party: string, pct: number];

export interface TseRaceResult {
  readonly t: 1 | 2;
  readonly c: readonly TseCandidateTuple[];
}

export interface TseMunElections {
  readonly pf?: TseRaceResult;
  readonly gv?: TseRaceResult;
  readonly pr?: TseRaceResult;
}

export interface TseElectionsDataset {
  readonly fonte: string;
  readonly anos: { readonly pf: number; readonly gv: number; readonly pr: number };
  readonly mun_count: number;
  readonly m: Record<string, TseMunElections>;
}

const RACE_DEFS: readonly {
  readonly key: keyof TseMunElections;
  readonly label: string;
}[] = [
  { key: "pf", label: "Prefeito" },
  { key: "gv", label: "Governador" },
  { key: "pr", label: "Presidente" },
];

let cachedDataset: TseElectionsDataset | null = null;
let inflight: Promise<TseElectionsDataset | null> | null = null;

export function setTseElectionsCacheForTest(data: TseElectionsDataset | null): void {
  cachedDataset = data;
  inflight = null;
}

export async function loadTseElections(): Promise<TseElectionsDataset | null> {
  if (cachedDataset) return cachedDataset;
  if (!inflight) {
    inflight = fetch("data/br/eleicoes_tse.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (
          typeof data === "object" &&
          data !== null &&
          "m" in data &&
          typeof data.m === "object" &&
          data.m !== null &&
          "anos" in data &&
          typeof data.anos === "object" &&
          data.anos !== null
        ) {
          cachedDataset = data as TseElectionsDataset;
          return cachedDataset;
        }
        return null;
      })
      .catch(() => null);
  }
  return inflight;
}

export function formatVotePct(pct: number): string {
  return `${pct.toFixed(2).replace(".", ",")}%`;
}

export function populateTseElectionsSection(
  section: HTMLElement,
  cdMun: string,
  dataset: TseElectionsDataset | null,
): void {
  section.replaceChildren();
  const h3 = document.createElement("h3");
  h3.className = "city-section-title";
  h3.textContent = "Eleições · Executivo (TSE)";
  section.appendChild(h3);

  const munData =
    dataset && Object.hasOwn(dataset.m, cdMun) ? dataset.m[cdMun] : undefined;
  if (!dataset || !munData) {
    const empty = document.createElement("p");
    empty.className = "city-empty";
    empty.textContent = dataset
      ? "Resultados eleitorais do TSE indisponíveis para este município."
      : "Carregando resultados eleitorais do TSE…";
    section.appendChild(empty);
    return;
  }

  const grid = document.createElement("div");
  grid.className = "tse-races-grid";

  for (const def of RACE_DEFS) {
    const race = munData[def.key];
    const ano = dataset.anos[def.key];

    const card = document.createElement("div");
    card.className = "tse-race-card";
    card.dataset.testid = `tse-race-${def.key}`;

    const head = document.createElement("div");
    head.className = "tse-race-head";

    const title = document.createElement("strong");
    title.className = "tse-race-title";
    title.textContent = `${def.label} (${ano})`;
    head.appendChild(title);

    const badge = document.createElement("span");
    badge.className = race?.t === 2 ? "tse-turno-badge tse-turno-2" : "tse-turno-badge";
    badge.textContent = race ? `${race.t}º turno` : "Não aplicável";
    head.appendChild(badge);
    card.appendChild(head);

    if (!race || race.c.length === 0) {
      const na = document.createElement("p");
      na.className = "city-empty";
      na.textContent =
        def.key === "pf"
          ? "Sem eleição ordinária de prefeito."
          : "Sem dados de votação registrados.";
      card.appendChild(na);
    } else {
      const list = document.createElement("ol");
      list.className = "tse-cand-list";

      race.c.slice(0, 3).forEach(([name, party, pct], idx) => {
        const li = document.createElement("li");
        li.className = idx === 0 ? "tse-cand-item tse-cand-winner" : "tse-cand-item";

        const top = document.createElement("div");
        top.className = "tse-cand-top";

        const left = document.createElement("span");
        left.className = "tse-cand-name";
        left.textContent = `${idx + 1}º ${name}`;

        const partyEl = document.createElement("span");
        partyEl.className = "tse-party-pill";
        partyEl.textContent = party;

        const pctEl = document.createElement("strong");
        pctEl.className = "tse-cand-pct";
        pctEl.textContent = formatVotePct(pct);

        const right = document.createElement("span");
        right.className = "tse-cand-right";
        right.append(partyEl, pctEl);

        top.append(left, right);

        const track = document.createElement("div");
        track.className = "city-bar-track";
        const fill = document.createElement("div");
        fill.className = idx === 0 ? "city-bar-fill tse-bar-top" : "city-bar-fill";
        fill.style.width = `${Math.max(2, Math.min(100, pct))}%`;
        track.appendChild(fill);

        li.append(top, track);
        list.appendChild(li);
      });

      card.appendChild(list);
    }

    grid.appendChild(card);
  }

  section.appendChild(grid);

  const note = document.createElement("p");
  note.className = "tse-footnote";
  note.textContent = `${dataset.fonte} · Top 3 por votos nominais válidos no turno decisivo (2º turno onde houver).`;
  section.appendChild(note);
}

export function mountTseElectionsSection(container: HTMLElement, cdMun: string): HTMLElement {
  const section = document.createElement("section");
  section.className = "city-section tse-elections-section";
  section.dataset.testid = "tse-elections-section";
  section.dataset.cityTab = "civic";
  section.dataset.cdMun = cdMun;

  populateTseElectionsSection(section, cdMun, cachedDataset);
  container.appendChild(section);

  if (!cachedDataset) {
    void loadTseElections().then((data) => {
      if (section.isConnected && section.dataset.cdMun === cdMun) {
        populateTseElectionsSection(section, cdMun, data);
      }
    });
  }
  return section;
}
