from __future__ import annotations

import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any

import h3
import pyarrow.parquet as pq

from pipeline.civ.almanac import write_sources_catalog
from pipeline.sources._common import atomic_write_bytes

_UF_TO_REGION: dict[str, str] = {
    "AC": "N",
    "AP": "N",
    "AM": "N",
    "PA": "N",
    "RO": "N",
    "RR": "N",
    "TO": "N",
    "AL": "NE",
    "BA": "NE",
    "CE": "NE",
    "MA": "NE",
    "PB": "NE",
    "PE": "NE",
    "PI": "NE",
    "RN": "NE",
    "SE": "NE",
    "DF": "CO",
    "GO": "CO",
    "MT": "CO",
    "MS": "CO",
    "ES": "SE",
    "MG": "SE",
    "RJ": "SE",
    "SP": "SE",
    "PR": "S",
    "RS": "S",
    "SC": "S",
}


def region_for_uf(uf: str) -> str:
    return _UF_TO_REGION.get(uf.strip().upper(), "SE")


def slugify_arranjo(name: str) -> str:
    decomposed = unicodedata.normalize("NFKD", name.strip().lower())
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "-", ascii_only).strip("-")


BR_22_LENSES: tuple[dict[str, Any], ...] = (
    {
        "id": "ouro",
        "group": "Economia",
        "civ_name": "Ouro",
        "br_name": "PIB per capita",
        "source_id": "ibge_pib",
        "source_label": "IBGE · PIB dos Municípios",
        "ano_ref": 2021,
        "kind": "rate",
        "unit": "R$/hab",
        "scale": "quantile",
        "palette": "gold",
        "note": "PIB municipal por habitante reconciliado na malha H3.",
    },
    {
        "id": "tesouro",
        "group": "Economia",
        "civ_name": "Tesouro",
        "br_name": "Receita Corrente per capita",
        "source_id": "stn_finbra",
        "source_label": "Tesouro Nacional · SICONFI / FINBRA",
        "ano_ref": 2025,
        "kind": "rate",
        "unit": "R$/hab",
        "scale": "quantile",
        "palette": "gold",
        "note": "Receita corrente bruta municipal por habitante (SICONFI/FINBRA).",
    },
    {
        "id": "autonomia_fiscal",
        "group": "Economia",
        "civ_name": "Autonomia Fiscal",
        "br_name": "Receita Própria (% Siconfi)",
        "source_id": "stn_finbra",
        "source_label": "Tesouro Nacional · SICONFI / FINBRA",
        "ano_ref": 2025,
        "kind": "rate",
        "unit": "%",
        "scale": "quantile",
        "palette": "gold",
        "note": "Participação da receita tributária própria na receita corrente municipal.",
    },
    {
        "id": "producao",
        "group": "Economia",
        "civ_name": "Produção",
        "br_name": "PIB Total",
        "source_id": "ibge_pib",
        "source_label": "IBGE · PIB dos Municípios",
        "ano_ref": 2021,
        "kind": "sum",
        "unit": "R$ mil",
        "scale": "quantile",
        "palette": "production",
        "note": "PIB municipal total a preços correntes (R$ mil).",
    },
    {
        "id": "comida",
        "group": "Infraestrutura",
        "civ_name": "Comida",
        "br_name": "Agropecuária & Abastecimento",
        "source_id": "ibge_pib",
        "source_label": "IBGE · VAB Agropecuária",
        "ano_ref": 2021,
        "kind": "sum",
        "unit": "R$ mil",
        "scale": "quantile",
        "palette": "food",
        "note": "Valor Adicionado Bruto da Agropecuária reconciliado pela Grade 1 km.",
    },
    {
        "id": "servicos",
        "group": "Economia",
        "civ_name": "Serviços",
        "br_name": "VAB Serviços",
        "source_id": "ibge_pib",
        "source_label": "IBGE · PIB dos Municípios",
        "ano_ref": 2021,
        "kind": "sum",
        "unit": "R$ mil",
        "scale": "quantile",
        "palette": "gold",
        "note": "Valor Adicionado Bruto de Serviços e Comércio.",
    },
    {
        "id": "cidadaos",
        "group": "Pessoas",
        "civ_name": "Cidadãos",
        "br_name": "População Residente",
        "source_id": "ibge_censo",
        "source_label": "IBGE · Censo Demográfico",
        "ano_ref": 2022,
        "kind": "sum",
        "unit": "habitantes",
        "scale": "quantile",
        "palette": "citizens",
        "note": "População residente do Censo 2022 em projeção equivalente de área.",
    },
    {
        "id": "trabalho_formal",
        "group": "Economia",
        "civ_name": "Trabalho Formal",
        "br_name": "Vínculos RAIS",
        "source_id": "rais",
        "source_label": "MTE · RAIS Estabelecimentos",
        "ano_ref": 2025,
        "kind": "sum",
        "unit": "vínculos",
        "scale": "quantile",
        "palette": "production",
        "note": "Total de vínculos formais ativos registrados na RAIS.",
    },
    {
        "id": "dinamismo",
        "group": "Economia",
        "civ_name": "Dinamismo",
        "br_name": "Admissões Novo CAGED (12m)",
        "source_id": "mte_caged",
        "source_label": "MTE · Novo CAGED",
        "ano_ref": 2026,
        "kind": "sum",
        "unit": "admissões",
        "scale": "quantile",
        "palette": "production",
        "note": "Admissões formais nos últimos 12 meses (Novo CAGED até out/2026).",
    },
    {
        "id": "caged_saldo",
        "group": "Economia",
        "civ_name": "Saldo CAGED 12m",
        "br_name": "Saldo de Empregos (12m)",
        "source_id": "mte_caged",
        "source_label": "MTE · Novo CAGED",
        "ano_ref": 2026,
        "kind": "sum",
        "unit": "vagas",
        "scale": "quantile",
        "palette": "production",
        "note": "Saldo líquido de admissões menos desligamentos formais nos últimos 12 meses.",
    },
    {
        "id": "distritos",
        "group": "Economia",
        "civ_name": "Distritos",
        "br_name": "Especialização Produtiva",
        "source_id": "rais",
        "source_label": "MTE · RAIS CNAE 2d",
        "ano_ref": 2025,
        "kind": "rate",
        "unit": "QL",
        "scale": "quantile",
        "palette": "districts",
        "note": "Quociente Locacional máximo por divisão CNAE 2 dígitos.",
    },
    {
        "id": "ciencia",
        "group": "Serviços",
        "civ_name": "Ciência",
        "br_name": "Ensino Superior (INEP)",
        "source_id": "inep_superior",
        "source_label": "INEP · Censo da Educação Superior",
        "ano_ref": 2025,
        "kind": "sum",
        "unit": "matrículas",
        "scale": "quantile",
        "palette": "science",
        "note": "Matrículas presenciais e vinculadas ao município no Ensino Superior.",
    },
    {
        "id": "conectividade",
        "group": "Serviços",
        "civ_name": "Conectividade",
        "br_name": "Banda Larga Fixa (ANATEL)",
        "source_id": "anatel",
        "source_label": "ANATEL · Dados Abertos",
        "ano_ref": 2025,
        "kind": "rate",
        "unit": "/100 hab",
        "scale": "quantile",
        "palette": "science",
        "note": "Densidade de acessos de banda larga fixa por 100 habitantes (ANATEL).",
    },
    {
        "id": "educacao",
        "group": "Serviços",
        "civ_name": "Educação",
        "br_name": "IDEB & Educação Básica",
        "source_id": "inep_ideb",
        "source_label": "INEP · IDEB & Censo Escolar",
        "ano_ref": 2025,
        "kind": "rate",
        "unit": "nota",
        "scale": "linear",
        "palette": "science",
        "note": "Nota oficial do IDEB nos anos finais e matrículas da educação básica.",
    },
    {
        "id": "saude",
        "group": "Serviços",
        "civ_name": "Saúde",
        "br_name": "Leitos Hospitalares (CNES)",
        "source_id": "cnes",
        "source_label": "Ministério da Saúde · CNES",
        "ano_ref": 2025,
        "kind": "sum",
        "unit": "leitos",
        "scale": "quantile",
        "palette": "health",
        "note": "Leitos hospitalares existentes cadastrados no CNES.",
    },
    {
        "id": "saude_preventiva",
        "group": "Serviços",
        "civ_name": "Saúde Preventiva",
        "br_name": "Mortalidade Infantil",
        "source_id": "datasus_mortalidade",
        "source_label": "DATASUS / Atlas Brasil · Mortalidade Infantil",
        "ano_ref": 2010,
        "kind": "rate",
        "unit": "/1k nasc.",
        "scale": "quantile",
        "palette": "unrest",
        "note": "Taxa de mortalidade até 1 ano por 1.000 nascidos vivos (menor melhor).",
    },
    {
        "id": "amenidades",
        "group": "Pessoas",
        "civ_name": "Amenidades",
        "br_name": "IDHM (Atlas Brasil)",
        "source_id": "ipea_idhm",
        "source_label": "IPEA / PNUD · Atlas Brasil",
        "ano_ref": 2010,
        "kind": "rate",
        "unit": "índice",
        "scale": "quantile",
        "palette": "development",
        "note": "IDHM referente ao Censo 2010; os 5 municípios emancipados pós-2010 são nulos.",
    },
    {
        "id": "desigualdade",
        "group": "Pessoas",
        "civ_name": "Desigualdade",
        "br_name": "Índice de Gini",
        "source_id": "ipea_idhm",
        "source_label": "IPEA / PNUD · Atlas Brasil",
        "ano_ref": 2010,
        "kind": "rate",
        "unit": "índice",
        "scale": "quantile",
        "palette": "unrest",
        "note": "Desigualdade de renda municipal (Gini 2010).",
    },
    {
        "id": "assistencia",
        "group": "Sociedade",
        "civ_name": "Assistência",
        "br_name": "Bolsa Família (MDS)",
        "source_id": "mds_bolsa",
        "source_label": "MDS / Ipeadata · Bolsa Família",
        "ano_ref": 2025,
        "kind": "sum",
        "unit": "famílias",
        "scale": "quantile",
        "palette": "citizens",
        "note": "Famílias beneficiárias do Programa Bolsa Família por município.",
    },
    {
        "id": "saneamento",
        "group": "Sociedade",
        "civ_name": "Saneamento",
        "br_name": "Esgotamento Adequado",
        "source_id": "ibge_saneamento",
        "source_label": "IBGE · Censo 2022 (SIDRA 6805)",
        "ano_ref": 2022,
        "kind": "rate",
        "unit": "%",
        "scale": "linear",
        "palette": "development",
        "note": "Percentual de domicílios com rede geral ou fossa ligada à rede.",
    },
    {
        "id": "descontentamento",
        "group": "Sociedade",
        "civ_name": "Descontentamento",
        "br_name": "Homicídios por 100 mil hab.",
        "source_id": "ipea_atlas_violencia",
        "source_label": "IPEA / FBSP · Atlas da Violência",
        "ano_ref": 2022,
        "kind": "rate",
        "unit": "/100k",
        "scale": "quantile",
        "palette": "unrest",
        "note": (
            "Taxa municipal de homicídios do Atlas da Violência "
            "(série nacional homogênea; flag < 20k hab)."
        ),
    },
    {
        "id": "lealdade",
        "group": "Sociedade",
        "civ_name": "Lealdade",
        "br_name": "Participação Eleitoral",
        "source_id": "tse",
        "source_label": "TSE · Eleições Municipais 2024",
        "ano_ref": 2024,
        "kind": "rate",
        "unit": "%",
        "scale": "quantile",
        "palette": "loyalty",
        "note": (
            "Comparecimento eleitoral sobre eleitorado apto "
            "(1º turno 2024, sem juízo partidário)."
        ),
    },
    {
        "id": "porto_aerodromo",
        "group": "Infraestrutura",
        "civ_name": "Aeródromos & Portos",
        "br_name": "Aeródromos Públicos (ANAC)",
        "source_id": "anac",
        "source_label": "ANAC · Aeródromos Públicos",
        "ano_ref": 2026,
        "kind": "sum",
        "unit": "aeródromos",
        "scale": "quantile",
        "palette": "infra",
        "note": "Aeródromos públicos cadastrados na ANAC por município.",
    },
    {
        "id": "agua",
        "group": "Infraestrutura",
        "civ_name": "Água Tratada",
        "br_name": "Abastecimento de Água (Rede)",
        "source_id": "ibge_agua",
        "source_label": "IBGE · Censo 2022 (SIDRA 6804)",
        "ano_ref": 2022,
        "kind": "rate",
        "unit": "%",
        "scale": "linear",
        "palette": "development",
        "note": "Percentual de domicílios abastecidos por rede geral de distribuição de água.",
    },
    {
        "id": "mina_petroleo",
        "group": "Infraestrutura",
        "civ_name": "Energia & Extração",
        "br_name": "Base Extrativa & Industrial",
        "source_id": "ibge_pib",
        "source_label": "IBGE · PIB & Indústria",
        "ano_ref": 2021,
        "kind": "sum",
        "unit": "R$ mil",
        "scale": "quantile",
        "palette": "production",
        "note": "Indicador de densidade produtiva industrial e extrativa municipal.",
    },
    {
        "id": "usinas",
        "group": "Infraestrutura",
        "civ_name": "Usinas",
        "br_name": "Potência Elétrica Instalada",
        "source_id": "aneel_siga",
        "source_label": "ANEEL · SIGA Geração",
        "ano_ref": 2026,
        "kind": "sum",
        "unit": "MW",
        "scale": "quantile",
        "palette": "infra",
        "note": "Potência outorgada das usinas em operação comercial por coordenada.",
    },
    {
        "id": "densidade",
        "group": "Pessoas",
        "civ_name": "Densidade",
        "br_name": "Densidade Demográfica",
        "source_id": "ibge_censo",
        "source_label": "IBGE · Censo 2022 + Malha Municipal",
        "ano_ref": 2022,
        "kind": "rate",
        "unit": "hab/km²",
        "scale": "quantile",
        "palette": "food",
        "note": "Habitantes por km² calculados sobre projeção equivalente de área.",
    },
    {
        "id": "terreno",
        "group": "Território",
        "civ_name": "Terreno",
        "br_name": "Biomas & Cobertura do Solo",
        "source_id": "mapbiomas",
        "source_label": "MapBiomas · Estatísticas Municipais",
        "ano_ref": 2023,
        "kind": "rate",
        "unit": "bioma",
        "scale": "linear",
        "palette": "food",
        "note": (
            "Classe dominante e cobertura vegetal nativa por município "
            "(camadas Desmatamento e Clima integradas)."
        ),
    },
    {
        "id": "queimadas",
        "group": "Território",
        "civ_name": "Queimadas",
        "br_name": "Focos de Calor (INPE)",
        "source_id": "inpe_queimadas",
        "source_label": "INPE · Programa Queimadas",
        "ano_ref": 2025,
        "kind": "sum",
        "unit": "focos",
        "scale": "quantile",
        "palette": "unrest",
        "note": "Focos de calor anuais detectados pelo satélite de referência (INPE 2025).",
    },
    {
        "id": "maravilhas",
        "group": "Território",
        "civ_name": "Maravilhas",
        "br_name": "UCs Federais & Marcos",
        "source_id": "icmbio",
        "source_label": "ICMBio · Visitação em UCs + Marcos BR",
        "ano_ref": 2024,
        "kind": "sum",
        "unit": "marcos",
        "scale": "quantile",
        "palette": "gold",
        "note": "Top 30 UCs federais por visitação, maiores usinas, portos e universidades.",
    },
)

BR_ACTIVE_NATIONAL_LENSES: tuple[str, ...] = (
    "terreno",
    "queimadas",
    "ouro",
    "tesouro",
    "autonomia_fiscal",
    "producao",
    "trabalho_formal",
    "dinamismo",
    "caged_saldo",
    "cidadaos",
    "densidade",
    "amenidades",
    "desigualdade",
    "ciencia",
    "conectividade",
    "educacao",
    "saude",
    "saude_preventiva",
    "assistencia",
    "saneamento",
    "agua",
    "porto_aerodromo",
    "descontentamento",
    "lealdade",
)


def _round_opt(val: Any, digits: int = 2) -> float | None:
    if val is None:
        return None
    f = float(val)
    return round(f, digits)


def _load_mun_areas_km2(processed_dir: Path) -> dict[str, float]:
    areas: dict[str, float] = {}
    for p_path in sorted(processed_dir.glob("*_municipio_hex.parquet")):
        tbl = pq.read_table(p_path, columns=["cd_mun", "area_km2"])
        for cd_raw, area_raw in zip(
            tbl["cd_mun"].to_pylist(),
            tbl["area_km2"].to_pylist(),
            strict=True,
        ):
            cd = str(cd_raw)
            areas[cd] = areas.get(cd, 0.0) + float(area_raw or 0.0)
    return areas


def build_br_explorer_dataset(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    arranjos_path: Path = Path("data/processed/br_arranjos.parquet"),
) -> dict[str, Any]:
    ind_rows = pq.read_table(indicators_path).to_pylist()
    arr_rows = pq.read_table(arranjos_path).to_pylist() if arranjos_path.is_file() else []
    arr_by_mun = {str(r["cd_mun"]): str(r["nome_arranjo"]) for r in arr_rows}
    area_by_mun = _load_mun_areas_km2(indicators_path.parent)

    municipios: list[dict[str, Any]] = []
    for row in ind_rows:
        cd = str(row["cd_mun"])
        uf = str(row["uf"])
        pop = int(row["pop_2022"] or 0)
        area_km2 = area_by_mun.get(cd, 0.0)
        area_rounded = round(area_km2, 1) if area_km2 > 0 else None
        densidade = round(pop / area_rounded, 1) if area_rounded and area_rounded > 0 else None
        pib_mil = float(row["pib_mil_2021"] or 0.0)
        pib_pc = round((pib_mil * 1000.0) / pop, 1) if pop > 0 else None
        aptos = row.get("tse_aptos")
        comp = row.get("tse_comparecimento")
        part_pct = (
            round((float(comp) / float(aptos)) * 100.0, 2)
            if aptos and comp is not None and float(aptos) > 0
            else None
        )
        municipios.append({
            "cd_mun": cd,
            "uf": uf,
            "regiao": region_for_uf(uf),
            "nome": str(row["nome"]),
            "pop": pop,
            "area_km2": area_rounded,
            "densidade_hab_km2": densidade,
            "pib_mil": round(pib_mil, 1),
            "pib_pc": pib_pc,
            "vinculos": int(row["vinculos_rais"]) if row.get("vinculos_rais") is not None else None,
            "mat_superior": (
                int(row["mat_superior"]) if row.get("mat_superior") is not None else None
            ),
            "ideb_medio": _round_opt(row.get("ideb_af"), 2),
            "leitos": int(row["leitos_cnes"]) if row.get("leitos_cnes") is not None else None,
            "idhm": _round_opt(row.get("idhm_2010"), 3),
            "gini": _round_opt(row.get("gini_2010"), 3),
            "participacao_pct": part_pct,
            "homicidio_100k": _round_opt(row.get("homic_taxa_atlas"), 2),
            "roubo_100k": None,
            "baixa_populacao": bool(row.get("homic_baixa_pop") or pop < 20_000),
            "saneamento_pct": _round_opt(row.get("saneamento_esgoto_pct"), 1),
            "bf_familias": int(row["bf_familias"]) if row.get("bf_familias") is not None else None,
            "receita_pc": _round_opt(row.get("receita_corrente_pc"), 2),
            "autonomia_fiscal_pct": _round_opt(row.get("autonomia_fiscal_pct"), 1),
            "banda_larga_dens": _round_opt(row.get("banda_larga_densidade"), 2),
            "banda_larga_acessos": (
                int(row["banda_larga_acessos"])
                if row.get("banda_larga_acessos") is not None
                else None
            ),
            "focos_calor": int(row["focos_calor"]) if row.get("focos_calor") is not None else None,
            "mortalidade_infantil": _round_opt(row.get("mortalidade_infantil"), 2),
            "agua_rede_pct": _round_opt(row.get("agua_rede_pct"), 1),
            "aerodromos_publicos": (
                int(row["aerodromos_publicos"])
                if row.get("aerodromos_publicos") is not None
                else None
            ),
            "caged_admissoes_12m": (
                int(row["caged_admissoes_12m"])
                if row.get("caged_admissoes_12m") is not None
                else None
            ),
            "caged_saldo_12m": (
                int(row["caged_saldo_12m"])
                if row.get("caged_saldo_12m") is not None
                else None
            ),
            "ciencia_tec_pc": _round_opt(row.get("ciencia_tec_pc"), 2),
            "arranjo": arr_by_mun.get(cd),
        })

    municipios.sort(key=lambda m: (-m["pop"], m["cd_mun"]))
    return {"uf": "BR", "mun_count": len(municipios), "municipios": municipios}


def build_arranjos_dataset(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    arranjos_path: Path = Path("data/processed/br_arranjos.parquet"),
) -> dict[str, Any]:
    ind_rows = pq.read_table(indicators_path).to_pylist()
    arr_rows = pq.read_table(arranjos_path).to_pylist()
    ind_by_mun = {str(r["cd_mun"]): r for r in ind_rows}

    total_pop = sum(float(r["pop_2022"] or 0) for r in ind_rows)
    total_pib = sum(float(r["pib_mil_2021"] or 0.0) for r in ind_rows)
    total_vinc = sum(float(r["vinculos_rais"] or 0) for r in ind_rows)
    total_sup = sum(float(r["mat_superior"] or 0) for r in ind_rows)
    total_leitos = sum(float(r["leitos_cnes"] or 0) for r in ind_rows)
    total_bf = sum(float(r["bf_familias"] or 0) for r in ind_rows)

    nat_pib_pc = (total_pib * 1000.0) / max(1.0, total_pop)
    nat_vinc_1k = (total_vinc * 1000.0) / max(1.0, total_pop)
    nat_sup_1k = (total_sup * 1000.0) / max(1.0, total_pop)
    nat_leitos_10k = (total_leitos * 10_000.0) / max(1.0, total_pop)
    nat_bf_1k = (total_bf * 1000.0) / max(1.0, total_pop)

    def _nat_weighted_avg(field: str) -> float:
        num = 0.0
        den = 0.0
        for r in ind_rows:
            v = r.get(field)
            p = float(r.get("pop_2022") or 0)
            if v is not None and p > 0:
                num += float(v) * p
                den += p
        return num / max(1.0, den)

    nat_idhm = _nat_weighted_avg("idhm_2010")
    nat_san = _nat_weighted_avg("saneamento_esgoto_pct")
    nat_ideb = _nat_weighted_avg("ideb_af")

    grouped: dict[str, list[dict[str, Any]]] = {}
    for ar in arr_rows:
        grouped.setdefault(str(ar["nome_arranjo"]), []).append(ar)

    arranjos: list[dict[str, Any]] = []
    for nome_arr, members in grouped.items():
        muns: list[dict[str, Any]] = []
        ufs: set[str] = set()
        pop_sum = 0
        pib_sum = 0.0
        vinc_sum = 0.0
        sup_sum = 0.0
        leitos_sum = 0.0
        bf_sum = 0.0
        idhm_num = 0.0
        idhm_den = 0.0
        san_num = 0.0
        san_den = 0.0
        ideb_num = 0.0
        ideb_den = 0.0

        for m in members:
            cd = str(m["cd_mun"])
            ind = ind_by_mun.get(cd)
            if not ind:
                continue
            uf = str(ind["uf"])
            ufs.add(uf)
            pop = int(ind["pop_2022"] or 0)
            pib = float(ind["pib_mil_2021"] or 0.0)
            pop_sum += pop
            pib_sum += pib
            vinc_sum += float(ind.get("vinculos_rais") or 0)
            sup_sum += float(ind.get("mat_superior") or 0)
            leitos_sum += float(ind.get("leitos_cnes") or 0)
            bf_sum += float(ind.get("bf_familias") or 0)
            if ind.get("idhm_2010") is not None and pop > 0:
                idhm_num += float(ind["idhm_2010"]) * pop
                idhm_den += pop
            if ind.get("saneamento_esgoto_pct") is not None and pop > 0:
                san_num += float(ind["saneamento_esgoto_pct"]) * pop
                san_den += pop
            if ind.get("ideb_af") is not None and pop > 0:
                ideb_num += float(ind["ideb_af"]) * pop
                ideb_den += pop

            muns.append({
                "cd_mun": cd,
                "nome": str(ind["nome"]),
                "uf": uf,
                "pop": pop,
                "is_nucleo": bool(m.get("is_nucleo")),
            })

        if not muns or pop_sum <= 0:
            continue
        muns.sort(key=lambda x: (-x["pop"], x["cd_mun"]))

        candidates = [
            ("ouro", "Ouro (PIB/hab)", (pib_sum * 1000.0) / pop_sum, nat_pib_pc),
            ("trabalho_formal", "Trabalho Formal", (vinc_sum * 1000.0) / pop_sum, nat_vinc_1k),
            ("ciencia", "Ciência (Ens. Sup.)", (sup_sum * 1000.0) / pop_sum, nat_sup_1k),
            ("saude", "Saúde (Leitos)", (leitos_sum * 10_000.0) / pop_sum, nat_leitos_10k),
            ("assistencia", "Assistência (PBF)", (bf_sum * 1000.0) / pop_sum, nat_bf_1k),
            ("amenidades", "Amenidades (IDHM)", idhm_num / max(1.0, idhm_den), nat_idhm),
            ("saneamento", "Saneamento", san_num / max(1.0, san_den), nat_san),
            ("educacao", "Educação (IDEB)", ideb_num / max(1.0, ideb_den), nat_ideb),
        ]
        highlights: list[dict[str, Any]] = [
            {
                "id": lens_id,
                "label": label,
                "valor": round(val, 2),
                "media_br": round(nat_val, 2),
                "ratio": round(val / max(1e-6, nat_val), 3),
            }
            for lens_id, label, val, nat_val in candidates
            if nat_val > 0
        ]
        highlights.sort(key=lambda h: (-float(h["ratio"]), str(h["id"])))

        arranjos.append({
            "slug": slugify_arranjo(nome_arr),
            "nome": nome_arr,
            "ufs": sorted(ufs),
            "mun_count": len(muns),
            "pop": pop_sum,
            "pib_mil": round(pib_sum, 1),
            "top_lenses": highlights[:5],
            "municipios": muns,
        })

    arranjos.sort(key=lambda a: (-a["pop"], a["slug"]))
    return {"count": len(arranjos), "arranjos": arranjos}


def build_br_explorer_columnar(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    arranjos_path: Path = Path("data/processed/br_arranjos.parquet"),
) -> dict[str, Any]:
    row_ds = build_br_explorer_dataset(indicators_path, arranjos_path)
    rows: list[dict[str, Any]] = row_ds["municipios"]

    arr_index: dict[str, int] = {}
    arr_dict: list[str] = []
    arr_idx_col: list[int] = []
    for r in rows:
        arr = r.get("arranjo")
        if not arr:
            arr_idx_col.append(-1)
        else:
            key = str(arr)
            idx = arr_index.get(key)
            if idx is None:
                idx = len(arr_dict)
                arr_index[key] = idx
                arr_dict.append(key)
            arr_idx_col.append(idx)

    return {
        "uf": "BR",
        "format": "columnar",
        "mun_count": len(rows),
        "arranjos_dict": arr_dict,
        "cols": {
            "cd_mun": [r["cd_mun"] for r in rows],
            "uf": [r["uf"] for r in rows],
            "regiao": [r["regiao"] for r in rows],
            "nome": [r["nome"] for r in rows],
            "pop": [r["pop"] for r in rows],
            "area_km2": [r["area_km2"] for r in rows],
            "densidade_hab_km2": [r["densidade_hab_km2"] for r in rows],
            "pib_mil": [r["pib_mil"] for r in rows],
            "pib_pc": [r["pib_pc"] for r in rows],
            "vinculos": [r["vinculos"] for r in rows],
            "mat_superior": [r["mat_superior"] for r in rows],
            "ideb_medio": [r["ideb_medio"] for r in rows],
            "leitos": [r["leitos"] for r in rows],
            "idhm": [r["idhm"] for r in rows],
            "gini": [r["gini"] for r in rows],
            "participacao_pct": [r["participacao_pct"] for r in rows],
            "homicidio_100k": [r["homicidio_100k"] for r in rows],
            "baixa_populacao": [1 if r["baixa_populacao"] else 0 for r in rows],
            "saneamento_pct": [r["saneamento_pct"] for r in rows],
            "bf_familias": [r["bf_familias"] for r in rows],
            "receita_pc": [r["receita_pc"] for r in rows],
            "autonomia_fiscal_pct": [r["autonomia_fiscal_pct"] for r in rows],
            "banda_larga_dens": [r["banda_larga_dens"] for r in rows],
            "banda_larga_acessos": [r["banda_larga_acessos"] for r in rows],
            "focos_calor": [r["focos_calor"] for r in rows],
            "mortalidade_infantil": [r["mortalidade_infantil"] for r in rows],
            "agua_rede_pct": [r["agua_rede_pct"] for r in rows],
            "aerodromos_publicos": [r["aerodromos_publicos"] for r in rows],
            "caged_admissoes_12m": [r["caged_admissoes_12m"] for r in rows],
            "caged_saldo_12m": [r["caged_saldo_12m"] for r in rows],
            "ciencia_tec_pc": [r["ciencia_tec_pc"] for r in rows],
            "arranjo_idx": arr_idx_col,
        },
    }


def _quantile_breaks(values: list[float | None]) -> list[float]:
    clean = sorted(v for v in values if v is not None)
    if not clean:
        return [0.0, 0.0, 0.0, 0.0]
    n = len(clean)
    return [
        round(clean[min(n - 1, int(q * (n - 1)))], 3)
        for q in (0.2, 0.4, 0.6, 0.8)
    ]


def export_br_national_lenses(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    processed_dir: Path = Path("data/processed"),
    web_br_dir: Path = Path("web/public/data/br"),
) -> dict[str, int]:
    ind_rows = pq.read_table(indicators_path).to_pylist()
    ind_by_mun: dict[str, dict[str, Any]] = {str(r["cd_mun"]): r for r in ind_rows}

    sum_specs: tuple[tuple[str, str, int], ...] = (
        ("cidadaos", "pop_2022", 0),
        ("trabalho_formal", "vinculos_rais", 0),
        ("dinamismo", "caged_admissoes_12m", 0),
        ("caged_saldo", "caged_saldo_12m", 0),
        ("ciencia", "mat_superior", 0),
        ("saude", "leitos_cnes", 0),
        ("assistencia", "bf_familias", 0),
        ("queimadas", "focos_calor", 0),
        ("porto_aerodromo", "aerodromos_publicos", 0),
    )
    rate_specs: tuple[tuple[str, str, int], ...] = (
        ("tesouro", "receita_corrente_pc", 2),
        ("autonomia_fiscal", "autonomia_fiscal_pct", 1),
        ("conectividade", "banda_larga_densidade", 2),
        ("saude_preventiva", "mortalidade_infantil", 2),
        ("agua", "agua_rede_pct", 1),
        ("educacao", "ideb_af", 2),
        ("amenidades", "idhm_2010", 3),
        ("desigualdade", "gini_2010", 3),
        ("saneamento", "saneamento_esgoto_pct", 1),
        ("descontentamento", "homic_taxa_atlas", 2),
        ("lealdade", "_tse_part_pct", 2),
    )

    def _mun_val(cd: str, field: str) -> float | None:
        row = ind_by_mun.get(cd)
        if not row:
            return None
        if field == "_tse_part_pct":
            aptos = row.get("tse_aptos")
            comp = row.get("tse_comparecimento")
            if aptos and comp is not None and float(aptos) > 0:
                return (float(comp) / float(aptos)) * 100.0
            return None
        raw = row.get(field)
        return None if raw is None else float(raw)

    res3_sum_acc: dict[str, dict[str, float]] = {
        lid: defaultdict(float) for lid, _, _ in sum_specs
    }
    res3_rate_num: dict[str, dict[str, float]] = {
        lid: defaultdict(float) for lid, _, _ in rate_specs
    }
    res3_rate_den: dict[str, dict[str, float]] = {
        lid: defaultdict(float) for lid, _, _ in rate_specs
    }

    written_files = 0
    max_file_bytes = 0

    for uf_grid_path in sorted(web_br_dir.glob("*_grid.json")):
        uf_slug = uf_grid_path.name.replace("_grid.json", "")
        weights_path = processed_dir / f"{uf_slug}_dasymetric_weights.parquet"
        if not weights_path.is_file():
            continue

        grid_payload = json.loads(uf_grid_path.read_text(encoding="utf-8"))
        ordered_cells: list[str] = grid_payload["h3"]
        weights_rows = pq.read_table(weights_path).to_pylist()

        uf_sum_acc: dict[str, dict[str, float]] = {
            lid: defaultdict(float) for lid, _, _ in sum_specs
        }
        uf_rate_num: dict[str, dict[str, float]] = {
            lid: defaultdict(float) for lid, _, _ in rate_specs
        }
        uf_rate_den: dict[str, dict[str, float]] = {
            lid: defaultdict(float) for lid, _, _ in rate_specs
        }

        for wr in weights_rows:
            cd = str(wr["cd_mun"])
            cell = str(wr["h3"])
            w = float(wr["weight"])
            if w <= 0.0:
                continue
            parent3 = str(h3.cell_to_parent(cell, 3))
            mun_pop = _mun_val(cd, "pop_2022") or 0.0
            pop_weight = mun_pop * w

            for lid, field, _ in sum_specs:
                v = _mun_val(cd, field)
                if v is not None:
                    delta = v * w
                    uf_sum_acc[lid][cell] += delta
                    res3_sum_acc[lid][parent3] += delta

            if pop_weight > 0.0:
                for lid, field, _ in rate_specs:
                    v = _mun_val(cd, field)
                    if v is not None:
                        uf_rate_num[lid][cell] += v * pop_weight
                        uf_rate_den[lid][cell] += pop_weight
                        res3_rate_num[lid][parent3] += v * pop_weight
                        res3_rate_den[lid][parent3] += pop_weight

        lenses_dir = web_br_dir / f"{uf_slug}_lenses"
        lenses_dir.mkdir(parents=True, exist_ok=True)

        for lid, _, digits in sum_specs:
            acc = uf_sum_acc[lid]
            vals: list[float | None] = [
                round(acc.get(c, 0.0), digits) if digits > 0 else float(round(acc.get(c, 0.0)))
                for c in ordered_cells
            ]
            out_bytes = json.dumps(
                {"breaks": _quantile_breaks(vals), "values": vals},
                separators=(",", ":"),
            ).encode("utf-8")
            atomic_write_bytes(lenses_dir / f"{lid}.json", out_bytes)
            written_files += 1
            max_file_bytes = max(max_file_bytes, len(out_bytes))

        for lid, _, digits in rate_specs:
            num_map = uf_rate_num[lid]
            den_map = uf_rate_den[lid]
            vals = [
                round(num_map[c] / den_map[c], digits) if den_map.get(c, 0.0) > 0.0 else None
                for c in ordered_cells
            ]
            out_bytes = json.dumps(
                {"breaks": _quantile_breaks(vals), "values": vals},
                separators=(",", ":"),
            ).encode("utf-8")
            atomic_write_bytes(lenses_dir / f"{lid}.json", out_bytes)
            written_files += 1
            max_file_bytes = max(max_file_bytes, len(out_bytes))

    br_res3_path = web_br_dir / "br_res3.json"
    if br_res3_path.is_file():
        br3 = json.loads(br_res3_path.read_text(encoding="utf-8"))
        res3_cells: list[str] = br3["h3"]
        lenses_obj: dict[str, Any] = br3.setdefault("lenses", {})

        for lid, _, digits in sum_specs:
            acc = res3_sum_acc[lid]
            vals = [
                round(acc.get(c, 0.0), digits) if digits > 0 else float(round(acc.get(c, 0.0)))
                for c in res3_cells
            ]
            lenses_obj[lid] = {"breaks": _quantile_breaks(vals), "values": vals}

        for lid, _, digits in rate_specs:
            num_map = res3_rate_num[lid]
            den_map = res3_rate_den[lid]
            vals = [
                round(num_map[c] / den_map[c], digits) if den_map.get(c, 0.0) > 0.0 else None
                for c in res3_cells
            ]
            lenses_obj[lid] = {"breaks": _quantile_breaks(vals), "values": vals}

        br3_bytes = json.dumps(br3, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
        atomic_write_bytes(br_res3_path, br3_bytes)

    return {"files_written": written_files, "max_file_bytes": max_file_bytes}


def export_br_pr10_bundle(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    arranjos_path: Path = Path("data/processed/br_arranjos.parquet"),
    output_dir: Path = Path("web/public/data/br"),
) -> dict[str, int]:
    output_dir.mkdir(parents=True, exist_ok=True)
    written: dict[str, int] = {}

    active_set = set(BR_ACTIVE_NATIONAL_LENSES)
    lenses_out = [{**lens, "available": lens["id"] in active_set} for lens in BR_22_LENSES]
    lenses_index_path = output_dir / "lenses_index.json"
    if lenses_index_path.is_file():
        existing_idx = json.loads(lenses_index_path.read_text(encoding="utf-8"))
        known_ids = {str(x["id"]) for x in lenses_out}
        for prev in existing_idx.get("lenses", []):
            if str(prev.get("id")) not in known_ids:
                lenses_out.append(prev)
    lenses_payload = {"uf": "BR", "lenses": lenses_out}
    lenses_bytes = json.dumps(lenses_payload, separators=(",", ":"), ensure_ascii=False).encode(
        "utf-8"
    )
    atomic_write_bytes(lenses_index_path, lenses_bytes)
    written["lenses_index.json"] = len(lenses_bytes)

    explorer_payload = build_br_explorer_columnar(indicators_path, arranjos_path)
    explorer_path = output_dir / "explorer_br.json"
    if explorer_path.is_file():
        prev_exp = json.loads(explorer_path.read_text(encoding="utf-8"))
        prev_cols = prev_exp.get("cols", {})
        cur_cols = explorer_payload["cols"]
        if prev_cols.get("cd_mun") == cur_cols.get("cd_mun"):
            for col_name, col_vals in prev_cols.items():
                if col_name not in cur_cols:
                    cur_cols[col_name] = col_vals
    explorer_bytes = json.dumps(explorer_payload, separators=(",", ":"), ensure_ascii=False).encode(
        "utf-8"
    )
    atomic_write_bytes(explorer_path, explorer_bytes)
    written["explorer_br.json"] = len(explorer_bytes)

    arranjos_payload = build_arranjos_dataset(indicators_path, arranjos_path)
    arranjos_bytes = json.dumps(arranjos_payload, separators=(",", ":"), ensure_ascii=False).encode(
        "utf-8"
    )
    atomic_write_bytes(output_dir / "arranjos.json", arranjos_bytes)
    written["arranjos.json"] = len(arranjos_bytes)

    return written


def sync_sp_explorer_from_br(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    arranjos_path: Path = Path("data/processed/br_arranjos.parquet"),
    sp_explorer_path: Path = Path("web/public/data/sp/explorer.json"),
) -> int:
    if not sp_explorer_path.is_file():
        return 0
    sp_payload = json.loads(sp_explorer_path.read_text(encoding="utf-8"))
    if not isinstance(sp_payload, dict) or not isinstance(sp_payload.get("municipios"), list):
        return 0

    br_ds = build_br_explorer_dataset(indicators_path, arranjos_path)
    br_by_cd = {str(r["cd_mun"]): r for r in br_ds["municipios"]}

    sync_fields = (
        "uf",
        "regiao",
        "pop",
        "area_km2",
        "densidade_hab_km2",
        "pib_mil",
        "pib_pc",
        "vinculos",
        "mat_superior",
        "ideb_medio",
        "leitos",
        "idhm",
        "gini",
        "participacao_pct",
        "homicidio_100k",
        "baixa_populacao",
        "saneamento_pct",
        "bf_familias",
        "receita_pc",
        "autonomia_fiscal_pct",
        "banda_larga_dens",
        "banda_larga_acessos",
        "focos_calor",
        "mortalidade_infantil",
        "agua_rede_pct",
        "aerodromos_publicos",
        "caged_admissoes_12m",
        "caged_saldo_12m",
        "ciencia_tec_pc",
        "arranjo",
    )
    updated = 0
    for row in sp_payload["municipios"]:
        if not isinstance(row, dict):
            continue
        cd = str(row.get("cd_mun") or "")
        br_row = br_by_cd.get(cd)
        if not br_row:
            continue
        for key in sync_fields:
            row[key] = br_row.get(key)
        updated += 1

    out_bytes = json.dumps(sp_payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    atomic_write_bytes(sp_explorer_path, out_bytes)
    return updated


if __name__ == "__main__":
    summary = export_br_pr10_bundle()
    lenses_summary = export_br_national_lenses()
    sp_synced = sync_sp_explorer_from_br()
    manifest_p = Path("data/manifest.json")
    rules_p = Path("pipeline/civ/civ_rules.yaml")
    src_br = write_sources_catalog(
        manifest_path=manifest_p,
        rules_path=rules_p,
        uf="BR",
        output_path=Path("web/public/data/sources.json"),
    )
    src_sp = write_sources_catalog(
        manifest_path=manifest_p,
        rules_path=rules_p,
        uf="SP",
        output_path=Path("web/public/data/sp/sources.json"),
    )
    print(
        json.dumps(
            {
                "bundle": summary,
                "national_lenses": lenses_summary,
                "sp_explorer_synced": sp_synced,
                "sources_json_bytes": {"br": src_br, "sp": src_sp},
            },
            indent=2,
        )
    )
