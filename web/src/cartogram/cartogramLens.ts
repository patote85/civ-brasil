import type {
  ExplorerRow,
  LensMetadata,
  PositionalLensData,
  UfGridDataset,
} from "../data";

function extractMunMetric(
  lensId: string,
  row: ExplorerRow | undefined,
  areaKm2: number,
): number | null {
  if (!row) return null;
  switch (lensId) {
    case "ouro":
      return row.pib_mil;
    case "cidadaos":
    case "populacao":
      return row.pop;
    case "producao":
    case "comida":
      return row.pib_pc;
    case "tesouro":
      return row.receita_pc ?? null;
    case "conectividade":
      return row.banda_larga_dens ?? null;
    case "dinamismo":
      return row.caged_saldo_12m ?? null;
    case "trabalho_formal":
    case "distritos":
      return row.vinculos;
    case "ciencia_educacao":
    case "educacao":
      return row.ideb_medio;
    case "ciencia":
      return row.ciencia_tec_pc ?? null;
    case "saude":
      return row.leitos;
    case "saude_preventiva":
      return row.mortalidade_infantil ?? null;
    case "queimadas":
      return row.focos_calor ?? null;
    case "agua":
    case "infra":
      return row.agua_rede_pct ?? null;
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
      return areaKm2 > 0 ? row.pop / areaKm2 : null;
    default:
      return row.pib_mil;
  }
}

export function buildCartogramLens(
  lensId: string,
  meta: LensMetadata,
  grid: UfGridDataset,
  rowsByCd: ReadonlyMap<string, ExplorerRow>,
): PositionalLensData {
  const cdMuns = grid.cd_muns ?? [];
  const values: (number | null)[] = new Array<number | null>(grid.hex_count);
  const finite: number[] = [];
  let sum = 0;

  for (let i = 0; i < grid.hex_count; i++) {
    const cd = cdMuns[i] ?? "";
    const val = extractMunMetric(lensId, rowsByCd.get(cd), grid.area_km2[i] ?? 0);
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
      breaks: [0, 0, 0],
      values,
    };
  }

  finite.sort((a, b) => a - b);
  const pick = (q: number): number => finite[Math.min(finite.length - 1, Math.floor(finite.length * q))] ?? 0;

  return {
    id: lensId,
    unit: meta.unit,
    kind: meta.kind,
    total: meta.kind === "sum" ? sum : null,
    min: finite[0] ?? 0,
    max: finite[finite.length - 1] ?? 0,
    breaks: [pick(0.25), pick(0.5), pick(0.75)],
    values,
  };
}
