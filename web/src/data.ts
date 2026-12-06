export type VisualMode = "atlas" | "civ";

export interface UfYields {
  readonly pop: number;
  readonly pib_mil: number;
  readonly vab_ind_mil: number;
  readonly vab_agro_mil: number;
  readonly vab_serv_mil: number;
  readonly vab_adm_mil: number;
}

export interface CityHub {
  readonly cd_mun: string;
  readonly nome: string;
  readonly x: number;
  readonly y: number;
  readonly pop: number;
  readonly pib_mil: number;
}

export interface UfGridDataset {
  readonly uf: string;
  readonly resolution: number;
  readonly hex_count: number;
  readonly mun_count: number;
  readonly total_area_km2: number;
  readonly hex_offsets: readonly (readonly [number, number])[];
  readonly yields: UfYields;
  readonly hubs: readonly CityHub[];
  readonly municipios: readonly string[];
  readonly h3: readonly string[];
  readonly cx: readonly number[];
  readonly cy: readonly number[];
  readonly area_km2: readonly number[];
  readonly mun_idx: readonly (readonly number[])[];
  readonly mode?: string;
  readonly cd_muns?: readonly string[];
}

export interface LensMetadata {
  readonly id: string;
  readonly group?: string;
  readonly civ_name: string;
  readonly br_name: string;
  readonly source_id: string;
  readonly source_label: string;
  readonly ano_ref: number;
  readonly kind: "sum" | "rate";
  readonly unit: string;
  readonly scale: "quantile" | "linear";
  readonly palette: string;
  readonly note: string;
  readonly available?: boolean;
}

export interface LensIndex {
  readonly uf: string;
  readonly lenses: readonly LensMetadata[];
}

export interface PositionalLensData {
  readonly id: string;
  readonly unit: string;
  readonly kind: "sum" | "rate";
  readonly total: number | null;
  readonly min: number;
  readonly max: number;
  readonly breaks: readonly number[];
  readonly values: readonly (number | null)[];
}

export interface PaletteStop {
  readonly label: string;
  readonly color: string;
}

export const NO_DATA_COLOR = "#334155";

const PALETTES: Record<string, { atlas: readonly string[]; civ: readonly string[] }> = {
  gold: {
    atlas: ["#1e293b", "#4a4326", "#997321", "#d4a226", "#fde047"],
    civ: ["#293845", "#6b5b2a", "#b5892a", "#dfb038", "#ffe066"],
  },
  production: {
    atlas: ["#1b2430", "#4c3d34", "#8f4e28", "#cf6a23", "#fb923c"],
    civ: ["#2d343d", "#5c4a3d", "#9e5c34", "#d47330", "#f59c42"],
  },
  food: {
    atlas: ["#1a2b24", "#284d37", "#3d7a4a", "#6ca148", "#b9cc52"],
    civ: ["#263b2a", "#3d6b3b", "#659442", "#99b848", "#d6cf5c"],
  },
  citizens: {
    atlas: ["#172536", "#1e4a6d", "#2076a8", "#38bdf8", "#a5f3fc"],
    civ: ["#1f2e3d", "#254d6e", "#2b7aa8", "#48b5e0", "#9ee7ff"],
  },
  districts: {
    atlas: ["#1c1e2e", "#433163", "#7042a3", "#a855f7", "#e9d5ff"],
    civ: ["#262436", "#503978", "#7d4eb5", "#b26af7", "#edd9ff"],
  },
  science: {
    atlas: ["#142436", "#1d4e89", "#2563eb", "#60a5fa", "#dbeafe"],
    civ: ["#1d2c3f", "#235391", "#2e6ee6", "#6cb0ff", "#e0efff"],
  },
  health: {
    atlas: ["#231820", "#5b1f32", "#9f2241", "#e11d48", "#fda4af"],
    civ: ["#2d2028", "#6b263c", "#b02b4c", "#eb365c", "#ffb3be"],
  },
  infra: {
    atlas: ["#1e2524", "#334d47", "#0f766e", "#14b8a6", "#99f6e4"],
    civ: ["#28302e", "#3d5e57", "#188a80", "#22c7b4", "#a8faf0"],
  },
  loyalty: {
    atlas: ["#1e2436", "#2c4975", "#3b82f6", "#818cf8", "#e0e7ff"],
    civ: ["#262d42", "#35568a", "#4b8df5", "#8f99fa", "#e6ecff"],
  },
  development: {
    atlas: ["#1b2928", "#215c54", "#10b981", "#6ee7b7", "#d1fae5"],
    civ: ["#243635", "#296b62", "#17c78c", "#7aedc0", "#dcfff0"],
  },
  unrest: {
    atlas: ["#263240", "#4b5e73", "#d97706", "#ea580c", "#dc2626"],
    civ: ["#293845", "#516478", "#d97706", "#ea580c", "#dc2626"],
  },
  diverging: {
    atlas: ["#dc2626", "#f59e0b", "#475569", "#22d3ee", "#10b981"],
    civ: ["#dc2626", "#f59e0b", "#4b5e73", "#38bdf8", "#10b981"],
  },
};

export function getPaletteColors(palette: string, mode: VisualMode): readonly string[] {
  const entry = PALETTES[palette] ?? PALETTES.gold;
  if (!entry) {
    return ["#1e293b", "#4a4326", "#997321", "#d4a226", "#fde047"];
  }
  return mode === "civ" ? entry.civ : entry.atlas;
}

export function bucketIndexForValue(value: number | null, breaks: readonly number[]): number {
  if (value === null || !Number.isFinite(value)) {
    return -1;
  }
  for (let i = 0; i < breaks.length; i++) {
    const threshold = breaks[i];
    if (threshold !== undefined && value <= threshold) {
      return i;
    }
  }
  return breaks.length;
}

export function colorForValue(
  value: number | null,
  breaks: readonly number[],
  palette: string,
  mode: VisualMode,
): string {
  const idx = bucketIndexForValue(value, breaks);
  if (idx < 0) {
    return NO_DATA_COLOR;
  }
  const colors = getPaletteColors(palette, mode);
  return colors[Math.min(idx, colors.length - 1)] ?? NO_DATA_COLOR;
}

export function formatPtBrCompact(value: number, unit: string): string {
  const f = (v: number, d = 1): string => v.toFixed(d).replace(".", ",");
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (unit === "R$ mil") {
    const r = abs * 1000;
    if (r >= 1e12) return `${sign}R$ ${f(r / 1e12, 2)} tri`;
    if (r >= 1e9) return `${sign}R$ ${f(r / 1e9)} bi`;
    if (r >= 1e6) return `${sign}R$ ${f(r / 1e6)} mi`;
    return `${sign}R$ ${Math.round(r).toLocaleString("pt-BR")}`;
  }
  if (unit === "R$/hab") {
    if (abs >= 1e6) return `${sign}R$ ${f(abs / 1e6, 2)}M`;
    if (abs >= 1e3) return `${sign}R$ ${f(abs / 1e3)}k`;
    return `${sign}R$ ${Math.round(abs).toLocaleString("pt-BR")}`;
  }
  if (unit === "QL") return `${f(value)}x QL`;
  if (unit === "MW") return abs >= 1e3 ? `${sign}${f(abs / 1e3, 2)} GW` : `${f(value)} MW`;
  if (unit === "%") return `${f(value)}%`;
  if (unit === "% a.a.") return `${value > 0 ? "+" : ""}${f(value, 2)}% a.a.`;
  if (unit === "anos") {
    const r = Number(value.toFixed(1));
    return `${Number.isInteger(r) ? String(r) : f(value)} anos`;
  }
  if (unit === "nota") return f(value, 1);
  if (unit === "/100 hab") return `${f(value, 1)}/100 hab`;
  if (unit === "/1k nasc." || unit === "/1k") return `${f(value, 1)} por mil`;
  if (unit === "vagas") {
    return `${value > 0 ? "+" : ""}${Math.round(value).toLocaleString("pt-BR")} vagas`;
  }
  if (unit === "km²") return `${f(value)} km²`;
  if (unit === "índice") return f(value, 3);
  if (unit === "/100k") return `${f(value)}/100k`;
  if (abs >= 1e6) return `${sign}${f(abs / 1e6, 2)}M`;
  if (abs >= 1e3) return `${sign}${f(abs / 1e3)}k`;
  return Math.round(value).toLocaleString("pt-BR");
}

export function buildLegendBuckets(
  lens: PositionalLensData,
  palette: string,
  mode: VisualMode,
): PaletteStop[] {
  const colors = getPaletteColors(palette, mode);
  const stops: PaletteStop[] = [];
  for (let i = 0; i < colors.length; i++) {
    const prev = i === 0 ? lens.min : (lens.breaks[i - 1] ?? lens.min);
    const next = i < lens.breaks.length ? (lens.breaks[i] ?? lens.max) : lens.max;
    const afterZero = i > 0 && stops[i - 1]?.label === "Zero" && prev === 0 && next > 0;
    let prevLabel = afterZero
      ? next >= 2
        ? formatPtBrCompact(1, lens.unit)
        : "> 0"
      : formatPtBrCompact(prev, lens.unit);
    let nextLabel = formatPtBrCompact(next, lens.unit);
    if (Math.abs(prev - next) >= 1e-9 && prevLabel === nextLabel) {
      const f2 = (v: number): string => v.toFixed(2).replace(".", ",");
      if (!afterZero) prevLabel = f2(prev);
      nextLabel = f2(next);
    }
    const label =
      Math.abs(prev - next) < 1e-9
        ? prev === 0
          ? "Zero"
          : prevLabel
        : `${prevLabel} – ${nextLabel}`;
    stops.push({ label, color: colors[i] ?? NO_DATA_COLOR });
  }
  return stops;
}

export function computeLensPercentile(
  values: readonly (number | null)[],
  target: number | null,
): number | null {
  if (target === null || !Number.isFinite(target)) return null;
  let total = 0;
  let leq = 0;
  for (const v of values) {
    if (v === null || !Number.isFinite(v)) continue;
    total += 1;
    if (v <= target) leq += 1;
  }
  if (total < 2) return null;
  return Math.max(1, Math.min(99, Math.round((leq / total) * 100)));
}

export type LensDirectionKind = "higher" | "lower" | "neutral";

const LOWER_LENSES = new Set([
  "descontentamento",
  "desigualdade",
  "saude_preventiva",
  "queimadas",
  "desmatamento",
]);
const NEUTRAL_LENSES = new Set([
  "terreno",
  "clima",
  "cidadaos",
  "populacao",
  "densidade",
  "assistencia",
  "crescimento",
  "idade_mediana",
  "maravilhas",
  "producao",
  "comida",
  "dinamismo",
  "caged_saldo",
  "ciencia",
  "ciencia_educacao",
  "trabalho_formal",
  "saude",
  "servicos",
  "infra",
  "porto_aerodromo",
  "mina_petroleo",
  "usinas",
]);

export function getLensDirection(
  lensId: string,
  kind?: "sum" | "rate",
): {
  readonly kind: LensDirectionKind;
  readonly label: string;
} {
  if (LOWER_LENSES.has(lensId)) return { kind: "lower", label: "▼ Menor é melhor" };
  if (NEUTRAL_LENSES.has(lensId) || kind === "sum") {
    return { kind: "neutral", label: "● Descritivo" };
  }
  return { kind: "higher", label: "▲ Maior é melhor" };
}

export function computeLensHistogram(
  lens: PositionalLensData,
  bucketCount = 5,
): { readonly counts: readonly number[]; readonly nullCount: number; readonly maxCount: number } {
  const counts = new Array<number>(bucketCount).fill(0);
  let nullCount = 0;
  for (const val of lens.values) {
    const idx = bucketIndexForValue(val, lens.breaks);
    if (idx < 0) {
      nullCount++;
    } else {
      const clamped = Math.min(idx, bucketCount - 1);
      counts[clamped] = (counts[clamped] ?? 0) + 1;
    }
  }
  const maxCount = Math.max(1, ...counts);
  return { counts, nullCount, maxCount };
}

export function normalizeSearchText(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export interface MunicipalityMatch {
  readonly nome: string;
  readonly hexIndex: number;
  readonly x: number;
  readonly y: number;
}

export function searchMunicipalities(
  grid: UfGridDataset,
  query: string,
  limit = 20,
): MunicipalityMatch[] {
  const needle = normalizeSearchText(query);
  const hubByName = new Map(grid.hubs.map((hub) => [normalizeSearchText(hub.nome), hub]));
  const matches: MunicipalityMatch[] = [];
  for (let mIdx = 0; mIdx < grid.municipios.length; mIdx++) {
    const nome = grid.municipios[mIdx];
    if (!nome) continue;
    const normalizedName = normalizeSearchText(nome);
    if (needle && !normalizedName.includes(needle)) continue;

    const hexIndices: number[] = [];
    for (let hIdx = 0; hIdx < grid.mun_idx.length; hIdx++) {
      const ids = grid.mun_idx[hIdx];
      if (ids?.includes(mIdx)) {
        hexIndices.push(hIdx);
      }
    }
    if (hexIndices.length === 0) continue;

    const hub = hubByName.get(normalizedName);
    let targetX = 0;
    let targetY = 0;
    if (hub) {
      targetX = hub.x;
      targetY = hub.y;
    } else {
      for (const hIdx of hexIndices) {
        targetX += grid.cx[hIdx] ?? 0;
        targetY += grid.cy[hIdx] ?? 0;
      }
      targetX /= hexIndices.length;
      targetY /= hexIndices.length;
    }

    let bestHex = hexIndices[0] ?? 0;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const hIdx of hexIndices) {
      const dx = (grid.cx[hIdx] ?? 0) - targetX;
      const dy = (grid.cy[hIdx] ?? 0) - targetY;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestHex = hIdx;
      }
    }

    matches.push({
      nome,
      hexIndex: bestHex,
      x: hub ? hub.x : (grid.cx[bestHex] ?? 500),
      y: hub ? hub.y : (grid.cy[bestHex] ?? 350),
    });
    if (matches.length >= limit) break;
  }
  return matches;
}

export function searchBrExplorer(
  dataset: ExplorerDataset,
  query: string,
  limit = 25,
): ExplorerRow[] {
  const needle = normalizeSearchText(query);
  const scored: { row: ExplorerRow; rank: number }[] = [];
  for (const row of dataset.municipios) {
    const norm = normalizeSearchText(row.nome);
    if (needle && !norm.includes(needle)) continue;
    let rank = 2;
    if (!needle) rank = 0;
    else if (norm === needle) rank = 0;
    else if (norm.startsWith(needle)) rank = 1;
    scored.push({ row, rank });
  }
  scored.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return b.row.pop - a.row.pop;
  });
  return scored.slice(0, limit).map((s) => s.row);
}

export function rankHexMunicipalities(
  hexX: number,
  hexY: number,
  munNames: readonly string[],
  rows: readonly ExplorerRow[],
  ufFilter?: string,
): ExplorerRow[] {
  if (munNames.length === 0) return [];
  const targetNames = new Set(munNames.map(normalizeSearchText).filter(Boolean));
  if (targetNames.size === 0) return [];
  const matches: { row: ExplorerRow; dist: number }[] = [];
  for (const row of rows) {
    if (ufFilter && row.uf && row.uf !== ufFilter) continue;
    if (!targetNames.has(normalizeSearchText(row.nome))) continue;
    const dist = Math.hypot(row.x - hexX, row.y - hexY);
    matches.push({ row, dist });
  }
  matches.sort((a, b) => {
    if (Math.abs(a.dist - b.dist) > 0.5) return a.dist - b.dist;
    return b.row.pop - a.row.pop;
  });
  return matches.map((m) => m.row);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((x) => typeof x === "number" && Number.isFinite(x));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((x) => typeof x === "string");
}

export function parseUfGridDataset(raw: unknown): UfGridDataset {
  if (!isRecord(raw)) {
    throw new Error("grid.json deve ser um objeto JSON");
  }
  const {
    uf,
    resolution,
    hex_count,
    mun_count,
    total_area_km2,
    hex_offsets,
    yields,
    hubs,
    municipios,
    h3,
    cx,
    cy,
    area_km2,
    mun_idx,
  } = raw;

  if (typeof uf !== "string" || uf.length !== 2) throw new Error("Campo 'uf' inválido");
  if (typeof resolution !== "number" || !Number.isInteger(resolution)) {
    throw new Error("Campo 'resolution' inválido");
  }
  if (typeof hex_count !== "number" || !Number.isInteger(hex_count) || hex_count < 1) {
    throw new Error("Campo 'hex_count' inválido");
  }
  if (typeof mun_count !== "number" || !Number.isInteger(mun_count) || mun_count < 1) {
    throw new Error("Campo 'mun_count' inválido");
  }
  if (typeof total_area_km2 !== "number" || !Number.isFinite(total_area_km2)) {
    throw new Error("Campo 'total_area_km2' inválido");
  }
  if (!Array.isArray(hex_offsets) || hex_offsets.length !== 6) {
    throw new Error("Campo 'hex_offsets' inválido");
  }
  const parsedOffsets: [number, number][] = hex_offsets.map((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== "number" || typeof pair[1] !== "number") {
      throw new Error("Offset hexagonal inválido");
    }
    return [pair[0], pair[1]];
  });

  if (!isRecord(yields)) throw new Error("Campo 'yields' inválido");
  const parsedYields: UfYields = {
    pop: Number(yields.pop ?? 0),
    pib_mil: Number(yields.pib_mil ?? 0),
    vab_ind_mil: Number(yields.vab_ind_mil ?? 0),
    vab_agro_mil: Number(yields.vab_agro_mil ?? 0),
    vab_serv_mil: Number(yields.vab_serv_mil ?? 0),
    vab_adm_mil: Number(yields.vab_adm_mil ?? 0),
  };

  if (!Array.isArray(hubs)) throw new Error("Campo 'hubs' inválido");
  const parsedHubs: CityHub[] = hubs.map((entry) => {
    if (!isRecord(entry) || typeof entry.nome !== "string" || typeof entry.cd_mun !== "string") {
      throw new Error("Hub urbano inválido");
    }
    return {
      cd_mun: entry.cd_mun,
      nome: entry.nome,
      x: Number(entry.x),
      y: Number(entry.y),
      pop: Number(entry.pop),
      pib_mil: Number(entry.pib_mil),
    };
  });

  if (!isStringArray(municipios) || !isStringArray(h3)) {
    throw new Error("Listas 'municipios' ou 'h3' inválidas");
  }
  if (!isNumberArray(cx) || !isNumberArray(cy) || !isNumberArray(area_km2)) {
    throw new Error("Vetores numéricos do grid inválidos");
  }
  if (!Array.isArray(mun_idx)) throw new Error("Campo 'mun_idx' inválido");
  const parsedMunIdx: number[][] = mun_idx.map((row) => {
    if (!isNumberArray(row)) throw new Error("Linha inválida em 'mun_idx'");
    return row;
  });

  if (
    h3.length !== hex_count ||
    cx.length !== hex_count ||
    cy.length !== hex_count ||
    area_km2.length !== hex_count ||
    parsedMunIdx.length !== hex_count
  ) {
    throw new Error("Vetores do grid com tamanhos divergentes de hex_count");
  }

  const mode = typeof raw.mode === "string" ? raw.mode : undefined;
  const cd_muns =
    isStringArray(raw.cd_muns) && raw.cd_muns.length === hex_count ? raw.cd_muns : undefined;

  return {
    uf,
    resolution,
    hex_count,
    mun_count,
    total_area_km2,
    hex_offsets: parsedOffsets,
    yields: parsedYields,
    hubs: parsedHubs,
    municipios,
    h3,
    cx,
    cy,
    area_km2,
    mun_idx: parsedMunIdx,
    ...(mode ? { mode } : {}),
    ...(cd_muns ? { cd_muns } : {}),
  };
}

export function parseLensIndex(raw: unknown): LensIndex {
  if (!isRecord(raw) || typeof raw.uf !== "string" || !Array.isArray(raw.lenses)) {
    throw new Error("lentes/index.json inválido");
  }
  const lenses: LensMetadata[] = raw.lenses.map((entry) => {
    if (!isRecord(entry)) throw new Error("Metadado de lente inválido");
    const kind = entry.kind === "rate" ? "rate" : "sum";
    const scale = entry.scale === "linear" ? "linear" : "quantile";
    if (
      typeof entry.id !== "string" ||
      typeof entry.civ_name !== "string" ||
      typeof entry.br_name !== "string" ||
      typeof entry.source_id !== "string" ||
      typeof entry.source_label !== "string" ||
      typeof entry.ano_ref !== "number" ||
      typeof entry.unit !== "string" ||
      typeof entry.palette !== "string" ||
      typeof entry.note !== "string"
    ) {
      throw new Error(`Lente sem metadados obrigatórios: ${String(entry.id)}`);
    }
    return {
      id: entry.id,
      group: typeof entry.group === "string" ? entry.group : undefined,
      civ_name: entry.civ_name,
      br_name: entry.br_name,
      source_id: entry.source_id,
      source_label: entry.source_label,
      ano_ref: entry.ano_ref,
      kind,
      unit: entry.unit,
      scale,
      palette: entry.palette,
      note: entry.note,
      ...(typeof entry.available === "boolean" ? { available: entry.available } : {}),
    };
  });
  return { uf: raw.uf, lenses };
}

export function parsePositionalLens(raw: unknown, expectedHexCount: number): PositionalLensData {
  if (!isRecord(raw) || typeof raw.id !== "string" || !Array.isArray(raw.values)) {
    throw new Error("Arquivo de lente posicional inválido");
  }
  if (!isNumberArray(raw.breaks)) {
    throw new Error("Campo 'breaks' inválido na lente");
  }
  const values: (number | null)[] = raw.values.map((v) => {
    if (v === null) return null;
    if (typeof v === "number" && Number.isFinite(v)) return v;
    throw new Error("Valor inválido no vetor posicional da lente");
  });
  if (values.length !== expectedHexCount) {
    throw new Error(`Lente ${raw.id} tem ${values.length} valores, esperado ${expectedHexCount}`);
  }
  return {
    id: raw.id,
    unit: String(raw.unit ?? ""),
    kind: raw.kind === "rate" ? "rate" : "sum",
    total: typeof raw.total === "number" ? raw.total : null,
    min: Number(raw.min ?? 0),
    max: Number(raw.max ?? 0),
    breaks: raw.breaks,
    values,
  };
}

export interface PointFeature {
  readonly name: string;
  readonly cat: string;
  readonly val: number;
  readonly unit: string;
  readonly x: number;
  readonly y: number;
  readonly hex_idx: number;
}

export interface PointsDataset {
  readonly uf: string;
  readonly rejected_count: number;
  readonly usinas: readonly PointFeature[];
  readonly portos: readonly PointFeature[];
  readonly hospitais: readonly PointFeature[];
  readonly maravilhas?: readonly PointFeature[];
}

function parsePointList(raw: unknown, label: string): PointFeature[] {
  if (!Array.isArray(raw)) {
    throw new Error(`Lista '${label}' inválida em pontos.json`);
  }
  return raw.map((item) => {
    if (!isRecord(item) || typeof item.name !== "string") {
      throw new Error(`Ponto inválido em '${label}'`);
    }
    return {
      name: item.name,
      cat: String(item.cat ?? ""),
      val: Number(item.val ?? 0),
      unit: String(item.unit ?? ""),
      x: Number(item.x ?? 0),
      y: Number(item.y ?? 0),
      hex_idx: Number(item.hex_idx ?? -1),
    };
  });
}

export function parsePointsDataset(raw: unknown): PointsDataset {
  if (!isRecord(raw) || typeof raw.uf !== "string") {
    throw new Error("pontos.json inválido");
  }
  return {
    uf: raw.uf,
    rejected_count: Number(raw.rejected_count ?? 0),
    usinas: parsePointList(raw.usinas, "usinas"),
    portos: parsePointList(raw.portos, "portos"),
    hospitais: parsePointList(raw.hospitais, "hospitais"),
    maravilhas: Array.isArray(raw.maravilhas)
      ? parsePointList(raw.maravilhas, "maravilhas")
      : [],
  };
}

export interface CityDistrict {
  readonly div: string;
  readonly name: string;
  readonly ql: number;
  readonly vinculos: number;
}

export interface CityCitizenSector {
  readonly sector: string;
  readonly vinculos: number;
  readonly pct: number;
}

export interface CityEducation {
  readonly escolas: number;
  readonly matriculas_basica: number;
  readonly ies: number;
  readonly matriculas_superior: number;
  readonly ideb_ai: number | null;
  readonly ideb_af: number | null;
  readonly ideb_em: number | null;
  readonly ideb_medio: number | null;
}

export interface CityHealth {
  readonly estabelecimentos: number;
  readonly hospitais: number;
  readonly leitos: number;
}

export interface CityInfra {
  readonly usinas: number;
  readonly potencia_mw: number;
  readonly portos: number;
}

export interface CitySensitive {
  readonly participacao_pct: number;
  readonly idhm: number | null;
  readonly gini: number | null;
  readonly homicidio_100k: number;
  readonly roubo_100k: number;
  readonly baixa_populacao: boolean;
}

export interface CityProfile {
  readonly cd_mun: string;
  readonly nome: string;
  readonly pop: number;
  readonly pib_mil: number;
  readonly vinculos: number;
  readonly estabelecimentos_rais: number;
  readonly x: number;
  readonly y: number;
  readonly hex_idx: number;
  readonly districts: readonly CityDistrict[];
  readonly citizens: readonly CityCitizenSector[];
  readonly education: CityEducation;
  readonly health: CityHealth;
  readonly infra: CityInfra;
  readonly sensitive?: CitySensitive;
}

export interface CitiesDataset {
  readonly uf: string;
  readonly cities: readonly CityProfile[];
}

function nullableNumber(val: unknown): number | null {
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

export function parseCitiesDataset(raw: unknown): CitiesDataset {
  if (!isRecord(raw) || typeof raw.uf !== "string" || !Array.isArray(raw.cities)) {
    throw new Error("cities.json inválido");
  }
  const cities: CityProfile[] = raw.cities.map((entry) => {
    if (!isRecord(entry) || typeof entry.cd_mun !== "string" || typeof entry.nome !== "string") {
      throw new Error("Perfil de cidade inválido em cities.json");
    }
    const rawDistricts = Array.isArray(entry.districts) ? entry.districts : [];
    const districts: CityDistrict[] = rawDistricts
      .filter((d): d is Record<string, unknown> => isRecord(d))
      .map((d) => ({
        div: String(d.div ?? ""),
        name: String(d.name ?? ""),
        ql: Number(d.ql ?? 0),
        vinculos: Number(d.vinculos ?? 0),
      }));

    const rawCitizens = Array.isArray(entry.citizens) ? entry.citizens : [];
    const citizens: CityCitizenSector[] = rawCitizens
      .filter((c): c is Record<string, unknown> => isRecord(c))
      .map((c) => ({
        sector: String(c.sector ?? ""),
        vinculos: Number(c.vinculos ?? 0),
        pct: Number(c.pct ?? 0),
      }));

    const ed = isRecord(entry.education) ? entry.education : {};
    const hl = isRecord(entry.health) ? entry.health : {};
    const inf = isRecord(entry.infra) ? entry.infra : {};
    const sens = isRecord(entry.sensitive) ? entry.sensitive : null;

    return {
      cd_mun: entry.cd_mun,
      nome: entry.nome,
      pop: Number(entry.pop ?? 0),
      pib_mil: Number(entry.pib_mil ?? 0),
      vinculos: Number(entry.vinculos ?? 0),
      estabelecimentos_rais: Number(entry.estabelecimentos_rais ?? 0),
      x: Number(entry.x ?? 500),
      y: Number(entry.y ?? 350),
      hex_idx: Number(entry.hex_idx ?? -1),
      districts,
      citizens,
      education: {
        escolas: Number(ed.escolas ?? 0),
        matriculas_basica: Number(ed.matriculas_basica ?? 0),
        ies: Number(ed.ies ?? 0),
        matriculas_superior: Number(ed.matriculas_superior ?? 0),
        ideb_ai: nullableNumber(ed.ideb_ai),
        ideb_af: nullableNumber(ed.ideb_af),
        ideb_em: nullableNumber(ed.ideb_em),
        ideb_medio: nullableNumber(ed.ideb_medio),
      },
      health: {
        estabelecimentos: Number(hl.estabelecimentos ?? 0),
        hospitais: Number(hl.hospitais ?? 0),
        leitos: Number(hl.leitos ?? 0),
      },
      infra: {
        usinas: Number(inf.usinas ?? 0),
        potencia_mw: Number(inf.potencia_mw ?? 0),
        portos: Number(inf.portos ?? 0),
      },
      ...(sens
        ? {
            sensitive: {
              participacao_pct: Number(sens.participacao_pct ?? 0),
              idhm: nullableNumber(sens.idhm),
              gini: nullableNumber(sens.gini),
              homicidio_100k: Number(sens.homicidio_100k ?? 0),
              roubo_100k: Number(sens.roubo_100k ?? 0),
              baixa_populacao: Boolean(sens.baixa_populacao),
            },
          }
        : {}),
    };
  });
  return { uf: raw.uf, cities };
}

export interface ExplorerRow {
  readonly cd_mun: string;
  readonly uf?: string;
  readonly regiao?: string;
  readonly nome: string;
  readonly x: number;
  readonly y: number;
  readonly hex_idx: number;
  readonly pop: number;
  readonly area_km2?: number | null;
  readonly densidade_hab_km2?: number | null;
  readonly pib_mil: number;
  readonly pib_pc: number | null;
  readonly vinculos: number | null;
  readonly mat_superior?: number | null;
  readonly ideb_medio: number | null;
  readonly leitos: number | null;
  readonly idhm: number | null;
  readonly gini: number | null;
  readonly participacao_pct: number | null;
  readonly homicidio_100k: number | null;
  readonly roubo_100k: number | null;
  readonly baixa_populacao: boolean;
  readonly saneamento_pct?: number | null;
  readonly bf_familias?: number | null;
  readonly receita_pc?: number | null;
  readonly autonomia_fiscal_pct?: number | null;
  readonly banda_larga_dens?: number | null;
  readonly banda_larga_acessos?: number | null;
  readonly focos_calor?: number | null;
  readonly mortalidade_infantil?: number | null;
  readonly agua_rede_pct?: number | null;
  readonly aerodromos_publicos?: number | null;
  readonly caged_admissoes_12m?: number | null;
  readonly caged_saldo_12m?: number | null;
  readonly ciencia_tec_pc?: number | null;
  readonly crescimento_2010_2022_pct?: number | null;
  readonly idade_mediana?: number | null;
  readonly alfabetizacao_pct?: number | null;
  readonly desmatamento_prodes_km2?: number | null;
  readonly arranjo?: string | null;
}

export interface ExplorerDataset {
  readonly uf: string;
  readonly municipios: readonly ExplorerRow[];
}

export function parseExplorerDataset(raw: unknown): ExplorerDataset {
  if (!isRecord(raw) || typeof raw.uf !== "string") {
    throw new Error("explorer.json inválido");
  }
  if (raw.format === "columnar" && isRecord(raw.cols)) {
    const cols = raw.cols;
    const cdCol = Array.isArray(cols.cd_mun) ? cols.cd_mun : null;
    const nomeCol = Array.isArray(cols.nome) ? cols.nome : null;
    if (!cdCol || !nomeCol || cdCol.length !== nomeCol.length) {
      throw new Error("Colunas obrigatórias inválidas em explorer.json columnar");
    }
    const arranjosDict = Array.isArray(raw.arranjos_dict)
      ? raw.arranjos_dict.map((v) => String(v))
      : [];
    const colArr = (key: string): unknown[] => (Array.isArray(cols[key]) ? cols[key] : []);
    const ufCol = colArr("uf");
    const regCol = colArr("regiao");
    const xCol = colArr("x");
    const yCol = colArr("y");
    const hexCol = colArr("hex_idx");
    const popCol = colArr("pop");
    const areaCol = colArr("area_km2");
    const densCol = colArr("densidade_hab_km2");
    const pibCol = colArr("pib_mil");
    const pibPcCol = colArr("pib_pc");
    const vincCol = colArr("vinculos");
    const matSupCol = colArr("mat_superior");
    const idebCol = colArr("ideb_medio");
    const leitosCol = colArr("leitos");
    const idhmCol = colArr("idhm");
    const giniCol = colArr("gini");
    const partCol = colArr("participacao_pct");
    const homCol = colArr("homicidio_100k");
    const rouboCol = colArr("roubo_100k");
    const baixaCol = colArr("baixa_populacao");
    const sanCol = colArr("saneamento_pct");
    const bfCol = colArr("bf_familias");
    const recPcCol = colArr("receita_pc");
    const autCol = colArr("autonomia_fiscal_pct");
    const blDensCol = colArr("banda_larga_dens");
    const blAcCol = colArr("banda_larga_acessos");
    const focosCol = colArr("focos_calor");
    const mortCol = colArr("mortalidade_infantil");
    const aguaCol = colArr("agua_rede_pct");
    const aeroCol = colArr("aerodromos_publicos");
    const cagedAdmCol = colArr("caged_admissoes_12m");
    const cagedSaldoCol = colArr("caged_saldo_12m");
    const cetPcCol = colArr("ciencia_tec_pc");
    const crescCol = colArr("crescimento_2010_2022_pct");
    const idadeCol = colArr("idade_mediana");
    const alfabCol = colArr("alfabetizacao_pct");
    const prodesCol = colArr("desmatamento_prodes_km2");
    const arrIdxCol = colArr("arranjo_idx");

    const municipios: ExplorerRow[] = new Array(cdCol.length);
    for (let i = 0; i < cdCol.length; i++) {
      const rawAIdx = arrIdxCol[i];
      const aIdx: number = typeof rawAIdx === "number" ? rawAIdx : -1;
      const rawUf = ufCol[i];
      const rawReg = regCol[i];
      municipios[i] = {
        cd_mun: String(cdCol[i] ?? ""),
        uf: typeof rawUf === "string" ? rawUf : undefined,
        regiao: typeof rawReg === "string" ? rawReg : undefined,
        nome: String(nomeCol[i] ?? ""),
        x: Number(xCol[i] ?? 500),
        y: Number(yCol[i] ?? 350),
        hex_idx: Number(hexCol[i] ?? -1),
        pop: Number(popCol[i] ?? 0),
        area_km2: nullableNumber(areaCol[i]),
        densidade_hab_km2: nullableNumber(densCol[i]),
        pib_mil: Number(pibCol[i] ?? 0),
        pib_pc: nullableNumber(pibPcCol[i]),
        vinculos: nullableNumber(vincCol[i]),
        mat_superior: nullableNumber(matSupCol[i]),
        ideb_medio: nullableNumber(idebCol[i]),
        leitos: nullableNumber(leitosCol[i]),
        idhm: nullableNumber(idhmCol[i]),
        gini: nullableNumber(giniCol[i]),
        participacao_pct: nullableNumber(partCol[i]),
        homicidio_100k: nullableNumber(homCol[i]),
        roubo_100k: nullableNumber(rouboCol[i]),
        baixa_populacao: Boolean(baixaCol[i]),
        saneamento_pct: nullableNumber(sanCol[i]),
        bf_familias: nullableNumber(bfCol[i]),
        receita_pc: nullableNumber(recPcCol[i]),
        autonomia_fiscal_pct: nullableNumber(autCol[i]),
        banda_larga_dens: nullableNumber(blDensCol[i]),
        banda_larga_acessos: nullableNumber(blAcCol[i]),
        focos_calor: nullableNumber(focosCol[i]),
        mortalidade_infantil: nullableNumber(mortCol[i]),
        agua_rede_pct: nullableNumber(aguaCol[i]),
        aerodromos_publicos: nullableNumber(aeroCol[i]),
        caged_admissoes_12m: nullableNumber(cagedAdmCol[i]),
        caged_saldo_12m: nullableNumber(cagedSaldoCol[i]),
        ciencia_tec_pc: nullableNumber(cetPcCol[i]),
        crescimento_2010_2022_pct: nullableNumber(crescCol[i]),
        idade_mediana: nullableNumber(idadeCol[i]),
        alfabetizacao_pct: nullableNumber(alfabCol[i]),
        desmatamento_prodes_km2: nullableNumber(prodesCol[i]),
        arranjo: aIdx >= 0 && aIdx < arranjosDict.length ? (arranjosDict[aIdx] ?? null) : null,
      };
    }
    return { uf: raw.uf, municipios };
  }
  if (!Array.isArray(raw.municipios)) {
    throw new Error("explorer.json inválido");
  }
  const municipios: ExplorerRow[] = raw.municipios.map((entry) => {
    if (!isRecord(entry) || typeof entry.cd_mun !== "string" || typeof entry.nome !== "string") {
      throw new Error("Linha inválida em explorer.json");
    }
    return {
      cd_mun: entry.cd_mun,
      uf: typeof entry.uf === "string" ? entry.uf : undefined,
      regiao: typeof entry.regiao === "string" ? entry.regiao : undefined,
      nome: entry.nome,
      x: Number(entry.x ?? 500),
      y: Number(entry.y ?? 350),
      hex_idx: Number(entry.hex_idx ?? -1),
      pop: Number(entry.pop ?? 0),
      area_km2: nullableNumber(entry.area_km2),
      densidade_hab_km2: nullableNumber(entry.densidade_hab_km2),
      pib_mil: Number(entry.pib_mil ?? 0),
      pib_pc: nullableNumber(entry.pib_pc),
      vinculos: nullableNumber(entry.vinculos),
      mat_superior: nullableNumber(entry.mat_superior),
      ideb_medio: nullableNumber(entry.ideb_medio),
      leitos: nullableNumber(entry.leitos),
      idhm: nullableNumber(entry.idhm),
      gini: nullableNumber(entry.gini),
      participacao_pct: nullableNumber(entry.participacao_pct),
      homicidio_100k: nullableNumber(entry.homicidio_100k),
      roubo_100k: nullableNumber(entry.roubo_100k),
      baixa_populacao: Boolean(entry.baixa_populacao),
      saneamento_pct: nullableNumber(entry.saneamento_pct),
      bf_familias: nullableNumber(entry.bf_familias),
      receita_pc: nullableNumber(entry.receita_pc),
      autonomia_fiscal_pct: nullableNumber(entry.autonomia_fiscal_pct),
      banda_larga_dens: nullableNumber(entry.banda_larga_dens),
      banda_larga_acessos: nullableNumber(entry.banda_larga_acessos),
      focos_calor: nullableNumber(entry.focos_calor),
      mortalidade_infantil: nullableNumber(entry.mortalidade_infantil),
      agua_rede_pct: nullableNumber(entry.agua_rede_pct),
      aerodromos_publicos: nullableNumber(entry.aerodromos_publicos),
      caged_admissoes_12m: nullableNumber(entry.caged_admissoes_12m),
      caged_saldo_12m: nullableNumber(entry.caged_saldo_12m),
      ciencia_tec_pc: nullableNumber(entry.ciencia_tec_pc),
      crescimento_2010_2022_pct: nullableNumber(entry.crescimento_2010_2022_pct),
      idade_mediana: nullableNumber(entry.idade_mediana),
      alfabetizacao_pct: nullableNumber(entry.alfabetizacao_pct),
      desmatamento_prodes_km2: nullableNumber(entry.desmatamento_prodes_km2),
      arranjo: typeof entry.arranjo === "string" ? entry.arranjo : null,
    };
  });
  return { uf: raw.uf, municipios };
}

export interface ArranjoHighlight {
  readonly id: string;
  readonly label: string;
  readonly valor: number;
  readonly media_br: number;
  readonly ratio: number;
}

export interface ArranjoMunicipio {
  readonly cd_mun: string;
  readonly nome: string;
  readonly uf: string;
  readonly pop: number;
  readonly is_nucleo: boolean;
}

export interface ArranjoProfile {
  readonly slug: string;
  readonly nome: string;
  readonly ufs: readonly string[];
  readonly mun_count: number;
  readonly pop: number;
  readonly pib_mil: number;
  readonly top_lenses: readonly ArranjoHighlight[];
  readonly municipios: readonly ArranjoMunicipio[];
}

export interface ArranjosDataset {
  readonly count: number;
  readonly arranjos: readonly ArranjoProfile[];
}

export function parseArranjosDataset(raw: unknown): ArranjosDataset {
  if (!isRecord(raw) || !Array.isArray(raw.arranjos)) {
    throw new Error("arranjos.json inválido");
  }
  const arranjos: ArranjoProfile[] = raw.arranjos
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .map((entry) => ({
      slug: String(entry.slug ?? ""),
      nome: String(entry.nome ?? ""),
      ufs: Array.isArray(entry.ufs) ? entry.ufs.map((u) => String(u)) : [],
      mun_count: Number(entry.mun_count ?? 0),
      pop: Number(entry.pop ?? 0),
      pib_mil: Number(entry.pib_mil ?? 0),
      top_lenses: Array.isArray(entry.top_lenses)
        ? entry.top_lenses
            .filter((h): h is Record<string, unknown> => isRecord(h))
            .map((h) => ({
              id: String(h.id ?? ""),
              label: String(h.label ?? ""),
              valor: Number(h.valor ?? 0),
              media_br: Number(h.media_br ?? 0),
              ratio: Number(h.ratio ?? 1),
            }))
        : [],
      municipios: Array.isArray(entry.municipios)
        ? entry.municipios
            .filter((m): m is Record<string, unknown> => isRecord(m))
            .map((m) => ({
              cd_mun: String(m.cd_mun ?? ""),
              nome: String(m.nome ?? ""),
              uf: String(m.uf ?? ""),
              pop: Number(m.pop ?? 0),
              is_nucleo: Boolean(m.is_nucleo),
            }))
        : [],
    }));
  return { count: Number(raw.count ?? arranjos.length), arranjos };
}

export interface ConselheiroMessage {
  readonly conselheiro: string;
  readonly titulo: string;
  readonly regra: string;
  readonly fonte: string;
  readonly ano: number;
  readonly texto: string;
}

export interface ConselheirosUfDataset {
  readonly uf: string;
  readonly count: number;
  readonly by_mun: Readonly<Record<string, readonly ConselheiroMessage[]>>;
}

export function parseConselheirosUfDataset(raw: unknown): ConselheirosUfDataset {
  if (!isRecord(raw) || typeof raw.uf !== "string" || !isRecord(raw.by_mun)) {
    throw new Error("conselheiros UF JSON inválido");
  }
  const byMun: Record<string, ConselheiroMessage[]> = {};

  if (raw.schema_version === 2 && Array.isArray(raw.templates)) {
    const templates = raw.templates.map((t) => {
      if (!isRecord(t)) {
        throw new Error("Template inválido em conselheiros UF v2");
      }
      return {
        conselheiro: String(t.conselheiro ?? ""),
        titulo: String(t.titulo ?? ""),
        regra: String(t.regra ?? ""),
        fonte: String(t.fonte ?? ""),
        ano: Number(t.ano ?? 0),
        media_uf: String(t.media_uf ?? ""),
        template: String(t.template ?? ""),
      };
    });

    for (const [cd, entry] of Object.entries(raw.by_mun)) {
      if (!Array.isArray(entry) || entry.length === 0) continue;
      const municipio = String(entry[0] ?? "");
      const msgs: ConselheiroMessage[] = [];
      for (let i = 1; i < entry.length; i++) {
        const pair = entry[i];
        if (!Array.isArray(pair) || pair.length < 2) continue;
        const tplIdx = Number(pair[0]);
        const valor = String(pair[1] ?? "");
        const tpl = templates[tplIdx];
        if (!tpl) continue;
        const texto = tpl.template
          .replace("{municipio}", municipio)
          .replace("{valor}", valor)
          .replace("{media_uf}", tpl.media_uf)
          .replace("{fonte}", tpl.fonte)
          .replace("{ano}", String(tpl.ano));
        msgs.push({
          conselheiro: tpl.conselheiro,
          titulo: tpl.titulo,
          regra: tpl.regra,
          fonte: tpl.fonte,
          ano: tpl.ano,
          texto,
        });
      }
      byMun[cd] = msgs;
    }
    return {
      uf: raw.uf,
      count: Number(raw.count ?? Object.keys(byMun).length),
      by_mun: byMun,
    };
  }

  for (const [cd, list] of Object.entries(raw.by_mun)) {
    if (!Array.isArray(list)) continue;
    byMun[cd] = list
      .filter((item): item is Record<string, unknown> => isRecord(item))
      .map((item) => ({
        conselheiro: String(item.conselheiro ?? ""),
        titulo: String(item.titulo ?? ""),
        regra: String(item.regra ?? ""),
        fonte: String(item.fonte ?? ""),
        ano: Number(item.ano ?? 0),
        texto: String(item.texto ?? ""),
      }));
  }
  return {
    uf: raw.uf,
    count: Number(raw.count ?? Object.keys(byMun).length),
    by_mun: byMun,
  };
}

export function tryParseOptional<T>(raw: unknown, parser: (value: unknown) => T): T | null {
  if (raw === null || raw === undefined) return null;
  try {
    return parser(raw);
  } catch {
    return null;
  }
}



