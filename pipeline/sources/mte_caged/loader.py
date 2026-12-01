from __future__ import annotations

import hashlib
import json
import math
from collections import defaultdict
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

ADMISNC_FILENAME = "admisnc.json"
ADMISNC_URL = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='ADMISNC')"
DESLIGNC_FILENAME = "deslignc.json"
DESLIGNC_URL = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='DESLIGNC')"


@dataclass(frozen=True, slots=True)
class MunicipioCaged:
    cd_mun: CdMun
    admissoes_12m: int
    desligamentos_12m: int
    saldo_12m: int
    ref_ym: str


def _sum_last_12m(path: Path) -> tuple[str, dict[CdMun, int]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("value"), list):
        raise ValueError(f"JSON Novo CAGED inválido: {path}")

    rows_valid: list[tuple[str, CdMun, float]] = []
    all_yms: set[str] = set()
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
        if len(date_str) < 7 or not date_str[:4].isdigit():
            continue
        ym = date_str[:7]
        all_yms.add(ym)
        rows_valid.append((ym, parse_cd_mun(ter_code), val_f))

    if not all_yms:
        raise ValueError(f"Nenhum registro municipal lido de {path}")

    sorted_yms = sorted(all_yms)
    window = set(sorted_yms[-12:])
    latest_ym = sorted_yms[-1]

    totals: dict[CdMun, float] = defaultdict(float)
    for ym, cd, val in rows_valid:
        if ym in window:
            totals[cd] += val

    return latest_ym, {cd: int(round(v)) for cd, v in sorted(totals.items())}


def load_caged_from_files(
    admis_path: Path,
    deslig_path: Path,
) -> dict[CdMun, MunicipioCaged]:
    latest_ym, admis = _sum_last_12m(admis_path)
    _, deslig = _sum_last_12m(deslig_path)
    all_cds = sorted(set(admis.keys()) | set(deslig.keys()))
    return {
        cd: MunicipioCaged(
            cd_mun=cd,
            admissoes_12m=admis.get(cd, 0),
            desligamentos_12m=deslig.get(cd, 0),
            saldo_12m=admis.get(cd, 0) - deslig.get(cd, 0),
            ref_ym=latest_ym,
        )
        for cd in all_cds
    }


def ensure_caged_raw_files(
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, ArtifactSync, dict[CdMun, MunicipioCaged]]:
    admis_sync = ensure_raw_artifact(
        source_id="mte_caged",
        filename=ADMISNC_FILENAME,
        url=ADMISNC_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    deslig_sync = ensure_raw_artifact(
        source_id="mte_caged",
        filename=DESLIGNC_FILENAME,
        url=DESLIGNC_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_caged_from_files(admis_sync.path, deslig_sync.path)
    manifest = read_manifest(manifest_path)
    for key, url, desc, sync_obj in (
        (
            f"mte_caged/{ADMISNC_FILENAME}",
            ADMISNC_URL,
            "Admissões formais mensais por município (Novo CAGED)",
            admis_sync,
        ),
        (
            f"mte_caged/{DESLIGNC_FILENAME}",
            DESLIGNC_URL,
            "Desligamentos formais mensais por município (Novo CAGED)",
            deslig_sync,
        ),
    ):
        entry = manifest.setdefault(key, {})
        entry["url"] = url
        entry["orgao"] = "MTE · Novo CAGED (via Ipeadata)"
        entry["ano_ref"] = 2026
        entry["cobertura"] = "BR"
        entry["licenca"] = "Dados Abertos Gov.br"
        entry["descricao"] = desc
        if not entry.get("sha256"):
            entry["sha256"] = hashlib.sha256(sync_obj.path.read_bytes()).hexdigest()
        if not entry.get("fetched_at"):
            entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return admis_sync, deslig_sync, records
