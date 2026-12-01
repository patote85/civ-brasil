from __future__ import annotations

import hashlib
import json
import unicodedata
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

ANAC_FILENAME = "AerodromosPublicos.json"
ANAC_URL = (
    "https://sistemas.anac.gov.br/dadosabertos/Aerodromos/"
    "Aer%C3%B3dromos%20P%C3%BAblicos/Lista%20de%20aer%C3%B3dromos%20p%C3%BAblicos/"
    "AerodromosPublicos.json"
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
class MunicipioAnac:
    cd_mun: CdMun
    aerodromos_publicos: int
    ano_ref: int


def _norm_geo(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value.strip().upper())
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return " ".join(ascii_only.replace("-", " ").split())


def load_anac_from_file(
    path: Path,
    mun_lookup: Mapping[tuple[str, str], CdMun],
) -> dict[CdMun, MunicipioAnac]:
    raw = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(raw, list):
        raise ValueError(f"JSON ANAC inválido: {path}")

    counts: Counter[CdMun] = Counter()
    for row in raw:
        if not isinstance(row, dict):
            continue
        uf_raw = str(row.get("UFSERVIDO") or row.get("UF") or "").strip()
        uf = _UF_NAME_TO_CODE.get(_norm_geo(uf_raw))
        if uf is None:
            continue
        mun_raw = str(row.get("MunicípioServido") or row.get("Município") or "").strip()
        cd = mun_lookup.get((uf, _norm_geo(mun_raw)))
        if cd is None:
            mun_alt = str(row.get("Município") or "").strip()
            cd = mun_lookup.get((uf, _norm_geo(mun_alt)))
        if cd is not None:
            counts[cd] += 1

    return {
        cd: MunicipioAnac(cd_mun=cd, aerodromos_publicos=counts.get(cd, 0), ano_ref=2026)
        for cd in sorted(set(mun_lookup.values()))
    }


def ensure_anac_raw_file(
    mun_lookup: Mapping[tuple[str, str], CdMun],
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioAnac]]:
    sync = ensure_raw_artifact(
        source_id="anac",
        filename=ANAC_FILENAME,
        url=ANAC_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_anac_from_file(sync.path, mun_lookup=mun_lookup)
    manifest = read_manifest(manifest_path)
    entry = manifest.setdefault(f"anac/{ANAC_FILENAME}", {})
    entry["url"] = ANAC_URL
    entry["orgao"] = "ANAC · Dados Abertos (Aeródromos Públicos)"
    entry["ano_ref"] = 2026
    entry["cobertura"] = "BR"
    entry["licenca"] = "Dados Abertos Gov.br"
    entry["descricao"] = "Cadastro oficial de aeródromos públicos por município"
    if not entry.get("sha256"):
        entry["sha256"] = hashlib.sha256(sync.path.read_bytes()).hexdigest()
    if not entry.get("fetched_at"):
        entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return sync, records
