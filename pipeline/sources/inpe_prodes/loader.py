from __future__ import annotations

import csv
import json
import unicodedata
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

PRODES_YEAR = 2024
PRODES_FILENAME = "prodes_municipios.csv"
PRODES_URL = "https://terrabrasilis.dpi.inpe.br/downloads/"
PRODES_COVERED_BIOMES: frozenset[str] = frozenset({"amazonia", "amazonia_legal", "cerrado"})


@dataclass(frozen=True, slots=True)
class MunicipioProdes:
    cd_mun: CdMun
    bioma: str | None
    desmat_acumulado_km2: float | None
    incremento_anual_km2: float | None
    fora_cobertura: bool
    ano_ref: int


def _norm(text: object) -> str:
    raw = str(text or "").strip().lower()
    decomposed = unicodedata.normalize("NFKD", raw)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def _parse_optional_float(raw: object) -> float | None:
    if raw is None:
        return None
    s = str(raw).strip()
    if not s or s.lower() in {"-", "na", "n/a", "null", "fora", "fora da cobertura"}:
        return None
    s = s.replace(",", ".")
    try:
        val = float(s)
    except ValueError:
        return None
    return val if val >= 0.0 else None


def load_prodes_from_file(path: Path) -> dict[CdMun, MunicipioProdes]:
    suffix = path.suffix.lower()
    rows: list[dict[str, object]] = []
    if suffix == ".json":
        raw = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(raw, list):
            rows = [r for r in raw if isinstance(r, dict)]
    elif suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            rows = [{str(k): v for k, v in row.items() if k is not None} for row in reader]
    else:
        raise ValueError(f"Formato PRODES não suportado: {path.suffix}")

    if not rows:
        raise ValueError(f"Arquivo PRODES vazio: {path}")

    records: dict[CdMun, MunicipioProdes] = {}
    for row in rows:
        norm_row = {_norm(k): v for k, v in row.items()}
        raw_mun = (
            norm_row.get("cd_mun")
            or norm_row.get("geocodigo")
            or norm_row.get("codigo_ibge")
            or norm_row.get("cod_ibge")
        )
        if raw_mun is None or not str(raw_mun).strip():
            continue
        cd_mun = parse_cd_mun(raw_mun)
        raw_biome = _norm(norm_row.get("bioma") or norm_row.get("biome") or "")
        biome_key = raw_biome.replace(" ", "_") if raw_biome else None
        covered = biome_key in PRODES_COVERED_BIOMES

        acum = _parse_optional_float(
            norm_row.get("desmat_acumulado_km2") or norm_row.get("acumulado_km2")
        )
        inc = _parse_optional_float(
            norm_row.get("incremento_km2")
            or norm_row.get("incremento_anual_km2")
            or norm_row.get("incremento")
        )
        ano_raw = str(norm_row.get("ano") or PRODES_YEAR).strip()
        ano_int = int(ano_raw) if ano_raw.isdigit() else PRODES_YEAR

        fora = (not covered) or (acum is None and inc is None)
        records[cd_mun] = MunicipioProdes(
            cd_mun=cd_mun,
            bioma=biome_key,
            desmat_acumulado_km2=None if fora else acum,
            incremento_anual_km2=None if fora else inc,
            fora_cobertura=fora,
            ano_ref=ano_int,
        )

    if not records:
        raise ValueError(f"Nenhum registro PRODES válido em {path}")
    return records


def ensure_inpe_prodes_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path | None = None,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioProdes]]:
    resolved_manifest = manifest_path if manifest_path is not None else MANIFEST_PATH
    sync = ensure_raw_artifact(
        source_id="inpe_prodes",
        filename=PRODES_FILENAME,
        url=PRODES_URL,
        raw_root=raw_root,
        manifest_path=resolved_manifest,
        fetcher=fetcher,
    )
    records = load_prodes_from_file(sync.path)
    sources = read_manifest(resolved_manifest)
    sources[sync.source_key] = {
        "ano_ref": PRODES_YEAR,
        "feature_count": len(records),
        "fetched_at": sync.fetched_at,
        "sha256": sync.sha256,
        "url": sync.url,
    }
    write_manifest(resolved_manifest, sources)
    return sync, records
