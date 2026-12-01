from __future__ import annotations

import hashlib
import json
import math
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

MORTALIDADE_FILENAME = "adh_mort1.json"
MORTALIDADE_URL = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='ADH_MORT1')"


@dataclass(frozen=True, slots=True)
class MunicipioMortalidade:
    cd_mun: CdMun
    mortalidade_infantil: float
    ano_ref: int


def load_mortalidade_from_file(path: Path) -> dict[CdMun, MunicipioMortalidade]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("value"), list):
        raise ValueError(f"JSON DATASUS/ADH Mortalidade inválido: {path}")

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
        date_key = date_str[:10]
        cd_mun = parse_cd_mun(ter_code)
        prev = best_by_mun.get(cd_mun)
        if prev is None or date_key > prev[0]:
            best_by_mun[cd_mun] = (date_key, val_f)

    if not best_by_mun:
        raise ValueError(f"Nenhum registro municipal válido lido de {path}")

    return {
        cd: MunicipioMortalidade(
            cd_mun=cd,
            mortalidade_infantil=round(val, 2),
            ano_ref=int(date_key[:4]),
        )
        for cd, (date_key, val) in sorted(best_by_mun.items())
    }


def ensure_mortalidade_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioMortalidade]]:
    sync = ensure_raw_artifact(
        source_id="datasus_mortalidade",
        filename=MORTALIDADE_FILENAME,
        url=MORTALIDADE_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_mortalidade_from_file(sync.path)
    manifest = read_manifest(manifest_path)
    entry = manifest.setdefault(f"datasus_mortalidade/{MORTALIDADE_FILENAME}", {})
    entry["url"] = MORTALIDADE_URL
    entry["orgao"] = "DATASUS / Atlas Brasil (PNUD / IPEA)"
    entry["ano_ref"] = 2010
    entry["cobertura"] = "BR"
    entry["licenca"] = "Dados Abertos Gov.br"
    entry["descricao"] = "Taxa de mortalidade infantil até 1 ano por 1.000 nascidos vivos"
    if not entry.get("sha256"):
        entry["sha256"] = hashlib.sha256(sync.path.read_bytes()).hexdigest()
    if not entry.get("fetched_at"):
        entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return sync, records
