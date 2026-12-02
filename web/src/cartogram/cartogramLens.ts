import type {
  ExplorerRow,
  LensMetadata,
  PositionalLensData,
  UfGridDataset,
} from "../data";

export function extractMunMetric(
  lensId: string,
  meta: Pick<LensMetadata, "unit">,
  row: ExplorerRow | undefined,
  areaKm2: number,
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
    case "populacao":
      return row.pop;
    case "tesouro":
      return row.receita_pc ?? null;
    case "conectividade":
      return row.banda_larga_dens ?? null;
    case "dinamismo":
      return row.caged_admissoes_12m ?? null;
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
    default:
      return null;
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
    const val = extractMunMetric(lensId, meta, rowsByCd.get(cd), grid.area_km2[i] ?? 0);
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
  const pick = (q: number): number =>
    finite[Math.min(finite.length - 1, Math.floor(q * (finite.length - 1)))] ?? 0;

  return {
    id: lensId,
    unit: meta.unit,
    kind: meta.kind,
    total: meta.kind === "sum" ? sum : null,
    min: finite[0] ?? 0,
    max: finite[finite.length - 1] ?? 0,
    breaks: [pick(0.2), pick(0.4), pick(0.6), pick(0.8)],
    values,
  };
}
