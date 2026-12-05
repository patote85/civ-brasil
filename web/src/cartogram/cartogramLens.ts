import type {
  ExplorerRow,
  LensMetadata,
  PositionalLensData,
  UfGridDataset,
} from "../data";

const UNSUPPORTED_CARTOGRAM_LENSES = new Set([
  "comida",
  "servicos",
  "mina_petroleo",
  "usinas",
  "maravilhas",
]);

const LEGACY_LENS_ALIASES: Readonly<Record<string, string>> = {
  ciencia_educacao: "ciencia",
  desenvolvimento: "amenidades",
  populacao: "cidadaos",
};

export function resolveLensAlias(lensId: string | null): string | null {
  if (!lensId) return null;
  return LEGACY_LENS_ALIASES[lensId] ?? lensId;
}

export function isCartogramLensSupported(lensId: string): boolean {
  return !UNSUPPORTED_CARTOGRAM_LENSES.has(lensId);
}

export function extractMunMetric(
  lensId: string,
  meta: Pick<LensMetadata, "unit">,
  row: ExplorerRow | undefined,
  areaKm2: number,
  turno: "2010" | "2022" = "2022",
): number | null {
  if (!row) return null;
  switch (lensId) {
    case "ouro":
      return meta.unit === "R$/hab" ? row.pib_pc : row.pib_mil;
    case "producao":
      return row.pib_mil;
    case "comida":
    case "servicos":
    case "distritos":
    case "mina_petroleo":
    case "usinas":
    case "maravilhas":
      return null;
    case "cidadaos":
    case "populacao": {
      if (turno === "2010") {
        const g = row.crescimento_2010_2022_pct;
        if (g !== null && g !== undefined && Number.isFinite(g) && g > -99) {
          return Math.round(row.pop / Math.pow(1 + g / 100, 12));
        }
      }
      return row.pop;
    }
    case "tesouro":
      return row.receita_pc ?? null;
    case "autonomia_fiscal":
      return row.autonomia_fiscal_pct ?? null;
    case "conectividade":
      return row.banda_larga_dens ?? null;
    case "dinamismo":
      return row.caged_admissoes_12m ?? null;
    case "caged_saldo":
      return row.caged_saldo_12m ?? null;
    case "trabalho_formal":
      return row.vinculos;
    case "ciencia":
    case "ciencia_educacao":
      return row.mat_superior ?? null;
    case "educacao":
      return row.ideb_medio;
    case "saude":
      return row.leitos;
    case "saude_preventiva":
      return row.mortalidade_infantil ?? null;
    case "queimadas":
      return row.focos_calor ?? null;
    case "agua":
      return row.agua_rede_pct ?? null;
    case "infra":
      return null;
    case "saneamento":
      return row.saneamento_pct ?? null;
    case "porto_aerodromo":
      return row.aerodromos_publicos ?? null;
    case "lealdade":
      return row.participacao_pct;
    case "desenvolvimento":
    case "amenidades":
      return row.idhm;
    case "desigualdade":
      return row.gini;
    case "descontentamento":
      return row.homicidio_100k;
    case "assistencia":
      return row.bf_familias ?? null;
    case "densidade":
      return (
        row.densidade_hab_km2 ??
        (row.area_km2 && row.area_km2 > 0
          ? row.pop / row.area_km2
          : areaKm2 > 0
            ? row.pop / areaKm2
            : null)
      );
    case "crescimento":
      return row.crescimento_2010_2022_pct ?? null;
    case "alfabetizacao":
      return row.alfabetizacao_pct ?? null;
    case "idade_mediana":
      return row.idade_mediana ?? null;
    case "desmatamento":
      return row.desmatamento_prodes_km2 ?? null;
    default:
      return null;
  }
}

export function buildCartogramLens(
  lensId: string,
  meta: LensMetadata,
  grid: UfGridDataset,
  rowsByCd: ReadonlyMap<string, ExplorerRow>,
  turno: "2010" | "2022" = "2022",
): PositionalLensData {
  const cdMuns = grid.cd_muns ?? [];
  const values: (number | null)[] = new Array<number | null>(grid.hex_count);
  const finite: number[] = [];
  let sum = 0;

  for (let i = 0; i < grid.hex_count; i++) {
    const cd = cdMuns[i] ?? "";
    const val = extractMunMetric(lensId, meta, rowsByCd.get(cd), grid.area_km2[i] ?? 0, turno);
    if (val !== null && Number.isFinite(val)) {
      values[i] = val;
      finite.push(val);
      sum += val;
    } else {
      values[i] = null;
    }
  }

  if (finite.length === 0) {
    return {
      id: lensId,
      unit: meta.unit,
      kind: meta.kind,
      total: meta.kind === "sum" ? 0 : null,
      min: 0,
      max: 0,
      breaks: [0, 0, 0, 0],
      values,
    };
  }

  finite.sort((a, b) => a - b);
  const minVal = finite[0] ?? 0;
  const maxVal = finite[finite.length - 1] ?? 0;
  const pickFrom = (arr: readonly number[], q: number): number =>
    arr[Math.min(arr.length - 1, Math.floor(q * (arr.length - 1)))] ?? minVal;

  let breaks: [number, number, number, number];
  const minCount = finite.filter((v) => v <= minVal).length;
  if (minCount / finite.length > 0.2) {
    const nonMin = finite.filter((v) => v > minVal);
    breaks =
      nonMin.length > 0
        ? [minVal, pickFrom(nonMin, 0.25), pickFrom(nonMin, 0.5), pickFrom(nonMin, 0.75)]
        : [minVal, minVal, minVal, minVal];
  } else {
    breaks = [
      pickFrom(finite, 0.2),
      pickFrom(finite, 0.4),
      pickFrom(finite, 0.6),
      pickFrom(finite, 0.8),
    ];
  }

  return {
    id: lensId,
    unit: meta.unit,
    kind: meta.kind,
    total: meta.kind === "sum" ? sum : null,
    min: minVal,
    max: maxVal,
    breaks,
    values,
  };
}

export function scaleBrPopForTurno(
  popLens: PositionalLensData,
  growthLens: PositionalLensData | undefined,
  turno: "2010" | "2022",
): PositionalLensData {
  if (turno === "2022" || !growthLens) return popLens;
  const values: (number | null)[] = new Array<number | null>(popLens.values.length);
  const finite: number[] = [];
  let sum = 0;
  for (let i = 0; i < popLens.values.length; i++) {
    const v = popLens.values[i] ?? null;
    const g = growthLens.values[i] ?? null;
    const scaled =
      v !== null && g !== null && Number.isFinite(v) && Number.isFinite(g) && g > -99
        ? Math.round(v / Math.pow(1 + g / 100, 12))
        : v;
    values[i] = scaled;
    if (scaled !== null) {
      finite.push(scaled);
      sum += scaled;
    }
  }
  finite.sort((a, b) => a - b);
  const pick = (q: number): number =>
    finite[Math.min(finite.length - 1, Math.floor(q * (finite.length - 1)))] ?? 0;
  return {
    ...popLens,
    total: popLens.kind === "sum" ? sum : null,
    min: finite[0] ?? 0,
    max: finite[finite.length - 1] ?? 0,
    breaks: [pick(0.2), pick(0.4), pick(0.6), pick(0.8)],
    values,
  };
}

