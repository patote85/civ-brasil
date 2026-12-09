import { formatPtBrCompact, type ExplorerRow } from "../data";

function topBy(
  rows: readonly ExplorerRow[],
  getter: (r: ExplorerRow) => number | null | undefined,
  limit = 3,
): { row: ExplorerRow; val: number }[] {
  const valid: { row: ExplorerRow; val: number }[] = [];
  for (const r of rows) {
    const v = getter(r);
    if (v !== null && v !== undefined && Number.isFinite(v)) {
      valid.push({ row: r, val: v });
    }
  }
  valid.sort((a, b) => b.val - a.val);
  return valid.slice(0, limit);
}

export function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  if (s.length % 2 === 1) return s[mid] ?? null;
  const lo = s[mid - 1];
  const hi = s[mid];
  return lo !== undefined && hi !== undefined ? (lo + hi) / 2 : null;
}

interface AdvisorSection {
  readonly title: string;
  readonly summary: string;
  readonly topLabel: string;
  readonly top: { row: ExplorerRow; formatted: string }[];
}

export function renderGlobalAdvisors(
  container: HTMLElement,
  scopeLabel: string,
  rows: readonly ExplorerRow[],
  onSelectMunicipality: (row: ExplorerRow) => void,
  onClose: () => void,
): void {
  container.replaceChildren();

  const card = document.createElement("div");
  card.className = "almanac-card";

  const header = document.createElement("div");
  header.className = "explorer-header";
  const titleWrap = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = `Conselheiros do Civ · ${scopeLabel}`;
  const sub = document.createElement("span");
  sub.className = "explorer-count";
  sub.textContent = `${rows.length.toLocaleString("pt-BR")} municípios analisados · clique em qualquer destaque para saltar no mapa`;
  titleWrap.append(title, sub);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "action-btn";
  closeBtn.textContent = "Fechar (Esc)";
  closeBtn.addEventListener("click", onClose);
  header.append(titleWrap, closeBtn);

  let totalPop = 0;
  let totalPibMil = 0;
  let totalVinculos = 0;
  let totalLeitos = 0;
  let smallMunCount = 0;
  const pibPcVals: number[] = [];
  const idebVals: number[] = [];
  const sanVals: number[] = [];
  const idhmVals: number[] = [];

  for (const r of rows) {
    totalPop += r.pop;
    totalPibMil += r.pib_mil;
    if (r.vinculos !== null && Number.isFinite(r.vinculos)) totalVinculos += r.vinculos;
    if (r.leitos !== null && Number.isFinite(r.leitos)) totalLeitos += r.leitos;
    if (r.baixa_populacao) smallMunCount++;
    if (r.pib_pc !== null && Number.isFinite(r.pib_pc)) pibPcVals.push(r.pib_pc);
    if (r.ideb_medio !== null && Number.isFinite(r.ideb_medio)) idebVals.push(r.ideb_medio);
    if (
      r.saneamento_pct !== null &&
      r.saneamento_pct !== undefined &&
      Number.isFinite(r.saneamento_pct)
    ) {
      sanVals.push(r.saneamento_pct);
    }
    if (r.idhm !== null && Number.isFinite(r.idhm)) idhmVals.push(r.idhm);
  }

  const medPibPc = medianOf(pibPcVals);
  const medIdeb = medianOf(idebVals);
  const medSan = medianOf(sanVals);
  const medIdhm = medianOf(idhmVals);

  const sections: readonly AdvisorSection[] = [
    {
      title: "Conselheiro de Economia (Ouro)",
      summary: `PIB agregado de ${formatPtBrCompact(totalPibMil, "R$ mil")} e mediana municipal de ${medPibPc !== null ? `R$ ${Math.round(medPibPc).toLocaleString("pt-BR")}/hab` : "—"}.`,
      topLabel: "Maior PIB per capita",
      top: topBy(rows, (r) => r.pib_pc).map(({ row, val }) => ({
        row,
        formatted: `R$ ${Math.round(val).toLocaleString("pt-BR")}`,
      })),
    },
    {
      title: "Conselheiro de Demografia (Cidadãos)",
      summary: `População total de ${formatPtBrCompact(totalPop, "habitantes")}; ${smallMunCount.toLocaleString("pt-BR")} municípios têm menos de 20 mil habitantes.`,
      topLabel: "Maiores cidades",
      top: topBy(rows, (r) => r.pop).map(({ row, val }) => ({
        row,
        formatted: formatPtBrCompact(val, "habitantes"),
      })),
    },
    {
      title: "Conselheiro de Produção & Trabalho",
      summary: `${formatPtBrCompact(totalVinculos, "vínculos")} vínculos formais RAIS registrados nos estabelecimentos locais.`,
      topLabel: "Principais polos de emprego formal",
      top: topBy(rows, (r) => r.vinculos).map(({ row, val }) => ({
        row,
        formatted: formatPtBrCompact(val, "vínculos"),
      })),
    },
    {
      title: "Conselheiro de Educação & Ciência",
      summary: `IDEB médio municipal mediano de ${medIdeb !== null ? medIdeb.toFixed(1).replace(".", ",") : "—"} na rede pública.`,
      topLabel: "Maiores notas no IDEB Médio",
      top: topBy(rows, (r) => r.ideb_medio).map(({ row, val }) => ({
        row,
        formatted: val.toFixed(1).replace(".", ","),
      })),
    },
    {
      title: "Conselheiro de Saúde & Saneamento",
      summary: `${formatPtBrCompact(totalLeitos, "leitos")} leitos CNES e mediana de ${medSan !== null ? `${medSan.toFixed(1).replace(".", ",")}%` : "—"} em saneamento adequado.`,
      topLabel: "Maior rede hospitalar (leitos)",
      top: topBy(rows, (r) => r.leitos).map(({ row, val }) => ({
        row,
        formatted: formatPtBrCompact(val, "leitos"),
      })),
    },
    {
      title: "Conselheiro de Sociedade & Segurança",
      summary: `IDHM mediano (2010) de ${medIdhm !== null ? medIdhm.toFixed(3).replace(".", ",") : "—"}. Taxas de homicídio em municípios < 20k hab exigem leitura cautelosa.`,
      topLabel: "Maior IDHM (2010)",
      top: topBy(rows, (r) => r.idhm).map(({ row, val }) => ({
        row,
        formatted: val.toFixed(3).replace(".", ","),
      })),
    },
  ];

  const gridEl = document.createElement("div");
  gridEl.className = "almanac-card-grid";

  for (const sec of sections) {
    const cardEl = document.createElement("section");
    cardEl.className = "almanac-info-card";
    cardEl.dataset.testid = "advisor-card";

    const h3 = document.createElement("h3");
    h3.className = "advisor-title";
    const avatarFile = sec.title.includes("Ciência")
      ? "science.png"
      : sec.title.includes("Desenvolvimento")
        ? "culture.png"
        : sec.title.includes("Saúde")
          ? "security.png"
          : sec.title.includes("Demografia")
            ? "territory.png"
            : "econ.png";
    const img = document.createElement("img");
    img.className = "advisor-avatar";
    img.src = `assets/advisors/${avatarFile}`;
    img.alt = "";
    img.width = 32;
    img.height = 42;
    img.style.cssText = "border-radius:4px;vertical-align:middle;margin-right:8px;border:1px solid #d4a226;";
    h3.append(img, document.createTextNode(sec.title));

    const p = document.createElement("p");
    p.className = "almanac-note";
    p.textContent = sec.summary;

    const lbl = document.createElement("div");
    lbl.className = "explorer-count";
    lbl.textContent = sec.topLabel;

    const ul = document.createElement("ul");
    ul.className = "advisor-top-list";
    for (const item of sec.top) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "advisor-jump-btn";
      btn.dataset.testid = `advisor-jump-${item.row.cd_mun}`;
      const ufTag = item.row.uf ? ` (${item.row.uf})` : "";
      btn.textContent = `${item.row.nome}${ufTag}`;
      btn.addEventListener("click", () => {
        onClose();
        onSelectMunicipality(item.row);
      });

      const valSpan = document.createElement("strong");
      valSpan.textContent = item.formatted;
      li.append(btn, valSpan);
      ul.appendChild(li);
    }

    cardEl.append(h3, p, lbl, ul);
    gridEl.appendChild(cardEl);
  }

  const body = document.createElement("div");
  body.className = "almanac-body";
  body.appendChild(gridEl);

  card.append(header, body);
  container.appendChild(card);
}
