from __future__ import annotations

import json
import math
from collections.abc import Mapping
from dataclasses import dataclass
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

RECORRM_FILENAME = "recorrm.json"
RECORRM_URL = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='RECORRM')"
RECTRIBM_FILENAME = "rectribm.json"
RECTRIBM_URL = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='RECTRIBM')"


@dataclass(frozen=True, slots=True)
class MunicipioFinbra:
    cd_mun: CdMun
    receita_corrente_brl: float
    receita_tributaria_brl: float | None
    receita_corrente_pc: float | None
    autonomia_fiscal_pct: float | None
    ano_ref: int


def _load_latest_mun_series(
    path: Path,
    min_year: int = 2020,
) -> dict[CdMun, tuple[int, float]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("value"), list):
        raise ValueError(f"JSON STN/FINBRA inválido: {path}")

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
        year = int(date_str[:4])
        if year < min_year:
            continue
        date_key = date_str[:10]
        cd_mun = parse_cd_mun(ter_code)
        prev = best_by_mun.get(cd_mun)
        if prev is None or date_key > prev[0]:
            best_by_mun[cd_mun] = (date_key, val_f)

    if not best_by_mun:
        raise ValueError(f"Nenhum registro municipal válido lido de {path}")

    return {
        cd: (int(date_key[:4]), val)
        for cd, (date_key, val) in sorted(best_by_mun.items())
    }


def load_finbra_from_files(
    recorrm_path: Path,
    rectribm_path: Path | None = None,
    pop_by_mun: Mapping[CdMun, int] | None = None,
) -> dict[CdMun, MunicipioFinbra]:
    recorrm = _load_latest_mun_series(recorrm_path)
    rectribm = _load_latest_mun_series(rectribm_path) if rectribm_path is not None else {}

    out: dict[CdMun, MunicipioFinbra] = {}
    for cd, (ano_rec, rec_val) in recorrm.items():
        trib_entry = rectribm.get(cd)
        trib_val = trib_entry[1] if trib_entry is not None else None
        pop = pop_by_mun.get(cd, 0) if pop_by_mun is not None else 0
        rec_pc = round(rec_val / float(pop), 2) if pop > 0 else None
        autonomia = (
            round(min(100.0, 100.0 * trib_val / rec_val), 2)
            if trib_val is not None and rec_val > 0.0
            else None
        )
        out[cd] = MunicipioFinbra(
            cd_mun=cd,
            receita_corrente_brl=rec_val,
            receita_tributaria_brl=trib_val,
            receita_corrente_pc=rec_pc,
            autonomia_fiscal_pct=autonomia,
            ano_ref=ano_rec,
        )
    return out


def ensure_finbra_raw_files(
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
    pop_by_mun: Mapping[CdMun, int] | None = None,
) -> tuple[ArtifactSync, ArtifactSync, dict[CdMun, MunicipioFinbra]]:
    rec_sync = ensure_raw_artifact(
        source_id="stn_finbra",
        filename=RECORRM_FILENAME,
        url=RECORRM_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    trib_sync = ensure_raw_artifact(
        source_id="stn_finbra",
        filename=RECTRIBM_FILENAME,
        url=RECTRIBM_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_finbra_from_files(
        rec_sync.path,
        rectribm_path=trib_sync.path,
        pop_by_mun=pop_by_mun,
    )
    import hashlib
    from datetime import UTC, datetime

    manifest = read_manifest(manifest_path)
    for key, url, desc, sync_obj in (
        (
            f"stn_finbra/{RECORRM_FILENAME}",
            RECORRM_URL,
            "Receita Corrente Bruta Municipal (SICONFI/FINBRA)",
            rec_sync,
        ),
        (
            f"stn_finbra/{RECTRIBM_FILENAME}",
            RECTRIBM_URL,
            "Receita Tributária Própria Municipal (SICONFI/FINBRA)",
            trib_sync,
        ),
    ):
        entry = manifest.setdefault(key, {})
        entry["url"] = url
        entry["orgao"] = "Secretaria do Tesouro Nacional · SICONFI / FINBRA (via Ipeadata)"
        entry["ano_ref"] = 2025
        entry["cobertura"] = "BR"
        entry["licenca"] = "Dados Abertos Gov.br"
        entry["descricao"] = desc
        if not entry.get("sha256"):
            entry["sha256"] = hashlib.sha256(sync_obj.path.read_bytes()).hexdigest()
        if not entry.get("fetched_at"):
            entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return rec_sync, trib_sync, records
