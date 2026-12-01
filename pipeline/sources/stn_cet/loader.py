from __future__ import annotations

import hashlib
import json
import math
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
from pipeline.types import CdMun, parse_cd_mun

DFCETM_FILENAME = "dfcetm.json"
DFCETM_URL = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='DFCETM')"


@dataclass(frozen=True, slots=True)
class MunicipioCet:
    cd_mun: CdMun
    despesa_cet_brl: float
    ciencia_tec_pc: float | None
    ano_ref: int


def load_cet_from_file(
    path: Path,
    pop_by_mun: Mapping[CdMun, int] | None = None,
) -> dict[CdMun, MunicipioCet]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("value"), list):
        raise ValueError(f"JSON STN C&T inválido: {path}")

    best_by_mun: dict[CdMun, tuple[str, float]] = {}
    for row in raw["value"]:
        if not isinstance(row, dict):
            continue
        if row.get("NIVNOME") != "Municípios":
            continue
        ter_code = str(row.get("TERCODIGO", "")).strip()
        if len(ter_code) != 7 or not ter_code.isdigit():
            continue
        val_raw = row.get("VALVALOR")
        if val_raw is None:
            continue
        val_f = float(val_raw)
        if not math.isfinite(val_f) or val_f < 0.0:
            continue
        date_str = str(row.get("VALDATA", "")).strip()
        if len(date_str) < 10 or not date_str[:4].isdigit():
            continue
        if int(date_str[:4]) < 2020:
            continue
        date_key = date_str[:10]
        cd_mun = parse_cd_mun(ter_code)
        prev = best_by_mun.get(cd_mun)
        if prev is None or date_key > prev[0]:
            best_by_mun[cd_mun] = (date_key, val_f)

    if not best_by_mun:
        raise ValueError(f"Nenhum registro municipal válido lido de {path}")

    out: dict[CdMun, MunicipioCet] = {}
    for cd, (date_key, val) in sorted(best_by_mun.items()):
        pop = pop_by_mun.get(cd, 0) if pop_by_mun is not None else 0
        pc = round(val / float(pop), 2) if pop > 0 else None
        out[cd] = MunicipioCet(
            cd_mun=cd,
            despesa_cet_brl=val,
            ciencia_tec_pc=pc,
            ano_ref=int(date_key[:4]),
        )
    return out


def ensure_cet_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
    pop_by_mun: Mapping[CdMun, int] | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioCet]]:
    sync = ensure_raw_artifact(
        source_id="stn_cet",
        filename=DFCETM_FILENAME,
        url=DFCETM_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_cet_from_file(sync.path, pop_by_mun=pop_by_mun)
    manifest = read_manifest(manifest_path)
    entry = manifest.setdefault(f"stn_cet/{DFCETM_FILENAME}", {})
    entry["url"] = DFCETM_URL
    entry["orgao"] = "Secretaria do Tesouro Nacional · FINBRA C&T (via Ipeadata)"
    entry["ano_ref"] = 2025
    entry["cobertura"] = "BR"
    entry["licenca"] = "Dados Abertos Gov.br"
    entry["descricao"] = "Despesa municipal em Ciência e Tecnologia per capita"
    if not entry.get("sha256"):
        entry["sha256"] = hashlib.sha256(sync.path.read_bytes()).hexdigest()
    if not entry.get("fetched_at"):
        entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return sync, records
