from __future__ import annotations

import csv
import hashlib
import io
import unicodedata
import zipfile
from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from pipeline.sources._common import (
    MANIFEST_PATH,
    ArtifactSync,
    Fetcher,
    ensure_raw_artifact,
    read_manifest,
    write_manifest,
)
from pipeline.types import CdMun, UfCode

QUEIMADAS_FILENAME = "focos_br_ref_2025.zip"
QUEIMADAS_URL = (
    "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual/"
    "Brasil_sat_ref/focos_br_ref_2025.zip"
)

_UF_NAME_TO_CODE: dict[str, UfCode] = {
    "ACRE": "AC",
    "ALAGOAS": "AL",
    "AMAPA": "AP",
    "AMAZONAS": "AM",
    "BAHIA": "BA",
    "CEARA": "CE",
    "DISTRITO FEDERAL": "DF",
    "ESPIRITO SANTO": "ES",
    "GOIAS": "GO",
    "MARANHAO": "MA",
    "MATO GROSSO": "MT",
    "MATO GROSSO DO SUL": "MS",
    "MINAS GERAIS": "MG",
    "PARA": "PA",
    "PARAIBA": "PB",
    "PARANA": "PR",
    "PERNAMBUCO": "PE",
    "PIAUI": "PI",
    "RIO DE JANEIRO": "RJ",
    "RIO GRANDE DO NORTE": "RN",
    "RIO GRANDE DO SUL": "RS",
    "RONDONIA": "RO",
    "RORAIMA": "RR",
    "SANTA CATARINA": "SC",
    "SAO PAULO": "SP",
    "SERGIPE": "SE",
    "TOCANTINS": "TO",
}


@dataclass(frozen=True, slots=True)
class MunicipioQueimadas:
    cd_mun: CdMun
    focos_calor: int
    ano_ref: int


def normalize_geo_name(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value.strip().upper())
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return " ".join(ascii_only.replace("-", " ").split())


def build_mun_name_lookup(
    muns: Mapping[CdMun, tuple[UfCode, str]],
) -> dict[tuple[str, str], CdMun]:
    lookup: dict[tuple[str, str], CdMun] = {}
    for cd, (uf, nome) in muns.items():
        lookup[(uf.upper(), normalize_geo_name(nome))] = cd
    return lookup


def _parse_queimadas_stream(
    stream: io.TextIOBase,
    mun_lookup: Mapping[tuple[str, str], CdMun],
) -> dict[CdMun, MunicipioQueimadas]:
    reader = csv.DictReader(stream)
    counts: Counter[CdMun] = Counter()
    ano_ref = 2025

    for row in reader:
        pais = normalize_geo_name(str(row.get("pais") or ""))
        if pais and pais != "BRASIL":
            continue
        estado_norm = normalize_geo_name(str(row.get("estado") or ""))
        uf = _UF_NAME_TO_CODE.get(estado_norm)
        if uf is None:
            continue
        mun_norm = normalize_geo_name(str(row.get("municipio") or ""))
        cd = mun_lookup.get((uf, mun_norm))
        if cd is None:
            continue
        counts[cd] += 1

    return {
        cd: MunicipioQueimadas(cd_mun=cd, focos_calor=counts.get(cd, 0), ano_ref=ano_ref)
        for cd in sorted(set(mun_lookup.values()))
    }


def load_queimadas_from_file(
    path: Path,
    mun_lookup: Mapping[tuple[str, str], CdMun],
) -> dict[CdMun, MunicipioQueimadas]:
    suffix = path.suffix.lower()
    if suffix == ".zip":
        with zipfile.ZipFile(path, "r") as zf:
            csv_names = [n for n in zf.namelist() if n.lower().endswith(".csv")]
            if not csv_names:
                raise ValueError(f"Nenhum CSV encontrado em {path}")
            with zf.open(csv_names[0], "r") as raw_f:
                text_stream = io.TextIOWrapper(raw_f, encoding="utf-8-sig", newline="")
                return _parse_queimadas_stream(text_stream, mun_lookup)
    if suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            return _parse_queimadas_stream(f, mun_lookup)
    raise ValueError(f"Formato INPE Queimadas não suportado: {path.suffix}")


def ensure_queimadas_raw_file(
    mun_lookup: Mapping[tuple[str, str], CdMun],
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioQueimadas]]:
    sync = ensure_raw_artifact(
        source_id="inpe_queimadas",
        filename=QUEIMADAS_FILENAME,
        url=QUEIMADAS_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_queimadas_from_file(sync.path, mun_lookup=mun_lookup)
    manifest = read_manifest(manifest_path)
    entry = manifest.setdefault(f"inpe_queimadas/{QUEIMADAS_FILENAME}", {})
    entry["url"] = QUEIMADAS_URL
    entry["orgao"] = "INPE · Programa Queimadas (Satélite de Referência)"
    entry["ano_ref"] = 2025
    entry["cobertura"] = "BR"
    entry["licenca"] = "Dados Abertos Gov.br"
    entry["descricao"] = "Focos de calor anuais por município (satélite de referência)"
    if not entry.get("sha256"):
        entry["sha256"] = hashlib.sha256(sync.path.read_bytes()).hexdigest()
    if not entry.get("fetched_at"):
        entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return sync, records
