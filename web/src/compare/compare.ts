import type { BrUfSummary } from "../br/brData";
import { formatPtBrCompact, type ExplorerRow } from "../data";

export interface CityRankSummary {
  readonly uf: string;
  readonly rankPopUf: number;
  readonly totalUf: number;
  readonly rankPopBr: number;
  readonly totalBr: number;
  readonly rankPibPcUf: number;
}

export function computeCityRanks(
  cdMun: string,
  rows: readonly ExplorerRow[],
): CityRankSummary | null {
  const target = rows.find((r) => r.cd_mun === cdMun);
  if (!target) return null;

  const targetUf = target.uf ?? "";
  const ufRows = targetUf ? rows.filter((r) => r.uf === targetUf) : [...rows];

  const byPopBr = [...rows].sort((a, b) => b.pop - a.pop);
  const rankPopBr = byPopBr.findIndex((r) => r.cd_mun === cdMun) + 1;

  const byPopUf = [...ufRows].sort((a, b) => b.pop - a.pop);
  const rankPopUf = byPopUf.findIndex((r) => r.cd_mun === cdMun) + 1;

  const byPibPcUf = [...ufRows].sort((a, b) => (b.pib_pc ?? 0) - (a.pib_pc ?? 0));
  const rankPibPcUf = byPibPcUf.findIndex((r) => r.cd_mun === cdMun) + 1;

  return {
    uf: targetUf,
    rankPopUf,
    totalUf: ufRows.length,
    rankPopBr,
    totalBr: rows.length,
    rankPibPcUf,
  };
}

export interface CompareMetricRow {
  readonly key: string;
  readonly label: string;
  readonly valA: number | null;
  readonly valB: number | null;
  readonly formattedA: string;
  readonly formattedB: string;
  readonly pctA: number;
  readonly pctB: number;
  readonly winner: "A" | "B" | "tie" | null;
  readonly lowerIsBetter: boolean;
}

export interface CompareResult {
  readonly labelA: string;
  readonly labelB: string;
  readonly winsA: number;
  readonly winsB: number;
  readonly metrics: readonly CompareMetricRow[];
}

interface MetricSpec<T> {
  key: string;
  label: string;
  unit: string;
  lowerIsBetter?: boolean;
  isSizeTotal?: boolean;
  get: (item: T) => number | null;
  format?: (val: number) => string;
}

function buildCompareResult<T>(
  labelA: string,
  labelB: string,
  itemA: T,
  itemB: T,
  specs: readonly MetricSpec<T>[],
): CompareResult {
  let winsA = 0;
  let winsB = 0;
  const metrics: CompareMetricRow[] = specs.map((spec) => {
    const valA = spec.get(itemA);
    const valB = spec.get(itemB);
    const lowerIsBetter = Boolean(spec.lowerIsBetter);
    const fmt = (v: number | null): string => {
      if (v === null || !Number.isFinite(v)) return "Sem dado";
      return spec.format ? spec.format(v) : formatPtBrCompact(v, spec.unit);
    };

    let winner: "A" | "B" | "tie" | null = null;
    let pctA = 0;
    let pctB = 0;
    if (valA !== null && valB !== null && Number.isFinite(valA) && Number.isFinite(valB)) {
      const maxAbs = Math.max(Math.abs(valA), Math.abs(valB), 1e-9);
      pctA = Math.round((Math.max(0, valA) / maxAbs) * 100);
      pctB = Math.round((Math.max(0, valB) / maxAbs) * 100);
      if (Math.abs(valA - valB) < 1e-6) {
        winner = "tie";
      } else if (lowerIsBetter ? valA < valB : valA > valB) {
        winner = "A";
        if (!spec.isSizeTotal) winsA++;
      } else {
        winner = "B";
        if (!spec.isSizeTotal) winsB++;
      }
    }

    return {
      key: spec.key,
      label: spec.label,
      valA,
      valB,
      formattedA: fmt(valA),
      formattedB: fmt(valB),
      pctA,
      pctB,
      winner,
      lowerIsBetter,
    };
  });

  return { labelA, labelB, winsA, winsB, metrics };
}

const MUN_SPECS: readonly MetricSpec<ExplorerRow>[] = [
  {
    key: "pop",
    label: "Habitantes (População 2022)",
    unit: "hab.",
    isSizeTotal: true,
    get: (r) => r.pop,
    format: (v) => `${Math.round(v).toLocaleString("pt-BR")} hab.`,
  },
  {
    key: "densidade_hab_km2",
    label: "Densidade Populacional",
    unit: "hab/km²",
    get: (r) =>
      r.densidade_hab_km2 ?? (r.area_km2 && r.area_km2 > 0 ? r.pop / r.area_km2 : null),
    format: (v) =>
      `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hab/km²`,
  },
  {
    key: "area_km2",
    label: "Área Territorial",
    unit: "km²",
    isSizeTotal: true,
    get: (r) => r.area_km2 ?? null,
    format: (v) =>
      `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km²`,
  },
  { key: "pib_mil", label: "Ouro Total (PIB)", unit: "R$ mil", isSizeTotal: true, get: (r) => r.pib_mil },
  { key: "pib_pc", label: "Ouro/hab (PIB per capita)", unit: "R$/hab", get: (r) => r.pib_pc },
  {
    key: "receita_pc",
    label: "Tesouro (Receita/hab SICONFI)",
    unit: "R$/hab",
    get: (r) => r.receita_pc ?? null,
  },
  {
    key: "autonomia_fiscal_pct",
    label: "Autonomia Fiscal (% tributos próprios)",
    unit: "%",
    get: (r) => r.autonomia_fiscal_pct ?? null,
    format: (v) => `${v.toFixed(1).replace(".", ",")}%`,
  },
  {
    key: "banda_larga_dens",
    label: "Conectividade (Banda Larga /100 hab)",
    unit: "/100 hab",
    get: (r) => r.banda_larga_dens ?? null,
    format: (v) => `${v.toFixed(1).replace(".", ",")} /100`,
  },
  {
    key: "vinculos",
    label: "Vínculos Formais (RAIS)",
    unit: "vínculos",
    isSizeTotal: true,
    get: (r) => r.vinculos,
  },
  {
    key: "ideb_medio",
    label: "Educação (IDEB)",
    unit: "nota",
    get: (r) => r.ideb_medio,
    format: (v) => v.toFixed(1).replace(".", ","),
  },
  { key: "leitos", label: "Saúde (Leitos CNES)", unit: "leitos", isSizeTotal: true, get: (r) => r.leitos },
  {
    key: "idhm",
    label: "Amenidades (IDHM 2010)",
    unit: "índice",
    get: (r) => r.idhm,
    format: (v) => v.toFixed(3).replace(".", ","),
  },
  {
    key: "gini",
    label: "Desigualdade (Gini · menor melhor)",
    unit: "índice",
    lowerIsBetter: true,
    get: (r) => r.gini,
    format: (v) => v.toFixed(3).replace(".", ","),
  },
  {
    key: "homicidio_100k",
    label: "Segurança (Homic./100k · menor melhor)",
    unit: "/100k",
    lowerIsBetter: true,
    get: (r) => r.homicidio_100k,
    format: (v) => `${v.toFixed(1).replace(".", ",")} /100k`,
  },
  {
    key: "mortalidade_infantil",
    label: "Saúde Preventiva (Mort. Inf./1k · menor melhor)",
    unit: "/1k",
    lowerIsBetter: true,
    get: (r) => r.mortalidade_infantil ?? null,
    format: (v) => `${v.toFixed(1).replace(".", ",")} /1k`,
  },
  {
    key: "focos_calor",
    label: "Pressão Ambiental (Focos 2025 · menor melhor)",
    unit: "focos",
    lowerIsBetter: true,
    isSizeTotal: true,
    get: (r) => r.focos_calor ?? null,
  },
  {
    key: "agua_rede_pct",
    label: "Água Tratada (Rede Geral %)",
    unit: "%",
    get: (r) => r.agua_rede_pct ?? null,
    format: (v) => `${v.toFixed(1).replace(".", ",")}%`,
  },
  {
    key: "aerodromos_publicos",
    label: "Aeródromos Públicos (ANAC)",
    unit: "aeródromos",
    isSizeTotal: true,
    get: (r) => r.aerodromos_publicos ?? null,
  },
  {
    key: "caged_saldo_12m",
    label: "Dinamismo (Saldo CAGED 12m)",
    unit: "vagas",
    get: (r) => r.caged_saldo_12m ?? null,
  },
  {
    key: "ciencia_tec_pc",
    label: "Ciência & Tec. (STN R$/hab)",
    unit: "R$/hab",
    get: (r) => r.ciencia_tec_pc ?? null,
  },
  {
    key: "crescimento_2010_2022_pct",
    label: "Crescimento 2010–22 (% a.a.)",
    unit: "%",
    isSizeTotal: true,
    get: (r) => r.crescimento_2010_2022_pct ?? null,
    format: (v) => `${v.toFixed(2).replace(".", ",")}%`,
  },
  {
    key: "idade_mediana",
    label: "Idade Mediana (Censo 2022)",
    unit: "anos",
    isSizeTotal: true,
    get: (r) => r.idade_mediana ?? null,
    format: (v) => `${v.toFixed(1).replace(".", ",")} anos`,
  },
  {
    key: "alfabetizacao_pct",
    label: "Alfabetização 15+ (Censo 2022)",
    unit: "%",
    get: (r) => r.alfabetizacao_pct ?? null,
    format: (v) => `${v.toFixed(1).replace(".", ",")}%`,
  },
];

const UF_SPECS: readonly MetricSpec<BrUfSummary>[] = [
  { key: "pop", label: "Cidadãos (População)", unit: "habitantes", isSizeTotal: true, get: (u) => u.pop },
  { key: "pib_mil", label: "Ouro Total (PIB)", unit: "R$ mil", isSizeTotal: true, get: (u) => u.pib_mil },
  {
    key: "pib_pc",
    label: "Ouro/hab (PIB per capita)",
    unit: "R$/hab",
    get: (u) => (u.pop > 0 ? (u.pib_mil * 1000) / u.pop : null),
  },
  {
    key: "mun_count",
    label: "Municípios",
    unit: "mun.",
    isSizeTotal: true,
    get: (u) => u.mun_count,
    format: (v) => v.toLocaleString("pt-BR"),
  },
  {
    key: "area_km2",
    label: "Área Territorial",
    unit: "km²",
    isSizeTotal: true,
    get: (u) => u.area_km2,
    format: (v) => `${Math.round(v).toLocaleString("pt-BR")} km²`,
  },
  {
    key: "densidade",
    label: "Densidade Demográfica",
    unit: "hab/km²",
    get: (u) => (u.area_km2 > 0 ? u.pop / u.area_km2 : null),
    format: (v) => `${v.toFixed(1).replace(".", ",")} hab/km²`,
  },
];

export function findSimilarCities(
  target: ExplorerRow,
  rows: readonly ExplorerRow[],
  limit = 3,
): ExplorerRow[] {
  const targetPop = Math.max(1, target.pop);
  return rows
    .filter((r) => r.cd_mun !== target.cd_mun && r.pop > 0)
    .map((r) => {
      const sameUfFactor = target.uf && r.uf === target.uf ? 0.75 : 1;
      const relDiff = (Math.abs(r.pop - targetPop) / targetPop) * sameUfFactor;
      return { row: r, relDiff };
    })
    .sort((a, b) => a.relDiff - b.relDiff)
    .slice(0, limit)
    .map((entry) => entry.row);
}

export function compareMunicipalities(rowA: ExplorerRow, rowB: ExplorerRow): CompareResult {
  const labelA = rowA.uf ? `${rowA.nome} (${rowA.uf})` : rowA.nome;
  const labelB = rowB.uf ? `${rowB.nome} (${rowB.uf})` : rowB.nome;
  return buildCompareResult(labelA, labelB, rowA, rowB, MUN_SPECS);
}

export function compareUfs(ufA: BrUfSummary, ufB: BrUfSummary): CompareResult {
  return buildCompareResult(
    `${ufA.nome} (${ufA.uf})`,
    `${ufB.nome} (${ufB.uf})`,
    ufA,
    ufB,
    UF_SPECS,
  );
}
