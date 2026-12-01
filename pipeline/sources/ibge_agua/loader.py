from __future__ import annotations

import hashlib
import json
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
from pipeline.types import CdMun, parse_cd_mun, parse_sidra_number

AGUA_YEAR = 2022
AGUA_FILENAME = "br_agua_rede_2022.json"
AGUA_URL = (
    "https://apisidra.ibge.gov.br/values/t/6804/n6/all/v/1000381/p/2022/c301/31471"
)


@dataclass(frozen=True, slots=True)
class MunicipioAgua:
    cd_mun: CdMun
    agua_rede_pct: float | None
    ano_ref: int


def load_agua_from_file(path: Path) -> dict[CdMun, MunicipioAgua]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, list) or len(raw) < 2:
        raise ValueError(f"JSON SIDRA água inválido: {path}")

    records: dict[CdMun, MunicipioAgua] = {}
    for row in raw[1:]:
        if not isinstance(row, dict):
            continue
        cd_raw = str(row.get("D1C", "")).strip()
        if len(cd_raw) != 7 or not cd_raw.isdigit():
            continue
        cd_mun = parse_cd_mun(cd_raw)
        val = parse_sidra_number(row.get("V"))
        if val is not None and val < 0.0:
            val = None
        records[cd_mun] = MunicipioAgua(
            cd_mun=cd_mun,
            agua_rede_pct=val,
            ano_ref=AGUA_YEAR,
        )

    if not records:
        raise ValueError(f"Nenhum registro municipal de água encontrado em {path}")
    return records


def ensure_agua_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioAgua]]:
    sync = ensure_raw_artifact(
        source_id="ibge_agua",
        filename=AGUA_FILENAME,
        url=AGUA_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_agua_from_file(sync.path)
    manifest = read_manifest(manifest_path)
    entry = manifest.setdefault(f"ibge_agua/{AGUA_FILENAME}", {})
    entry["url"] = AGUA_URL
    entry["orgao"] = "IBGE · Censo Demográfico 2022 (SIDRA 6804)"
    entry["ano_ref"] = AGUA_YEAR
    entry["cobertura"] = "BR"
    entry["licenca"] = "Dados Abertos IBGE (CC BY 4.0)"
    entry["descricao"] = "Percentual de domicílios com abastecimento por rede geral de água"
    if not entry.get("sha256"):
        entry["sha256"] = hashlib.sha256(sync.path.read_bytes()).hexdigest()
    if not entry.get("fetched_at"):
        entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return sync, records
