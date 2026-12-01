from __future__ import annotations

import csv
import io
import json
import math
import unicodedata
import zipfile
from collections.abc import Sequence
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

INMET_YEAR = 2020
INMET_FILENAME = "inmet_normais.zip"
INMET_URL = "https://portal.inmet.gov.br/normais"


@dataclass(frozen=True, slots=True)
class EstacaoInmet:
    codigo: str
    nome: str
    uf: str
    lat: float
    lon: float
    ativa: bool
    temp_media_c: float | None
    precipitacao_mm: float | None
    ano_ref: int


def _norm(text: object) -> str:
    raw = str(text or "").strip().lower()
    decomposed = unicodedata.normalize("NFKD", raw)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def _parse_float(raw: object) -> float | None:
    if raw is None:
        return None
    s = str(raw).strip().replace(",", ".")
    if not s or s.lower() in {"-", "na", "n/a", "null"}:
        return None
    try:
        val = float(s)
    except ValueError:
        return None
    return val if math.isfinite(val) else None


def _parse_bool(raw: object, default: bool = True) -> bool:
    if raw is None:
        return default
    if isinstance(raw, bool):
        return raw
    s = _norm(raw)
    if s in {"false", "0", "nao", "inativa", "desativada", "fechada"}:
        return False
    if s in {"true", "1", "sim", "ativa", "operante"}:
        return True
    return default


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0088
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


def _parse_station_rows(rows: list[dict[str, object]]) -> list[EstacaoInmet]:
    stations: list[EstacaoInmet] = []
    for row in rows:
        norm_row = {_norm(k): v for k, v in row.items()}
        codigo = str(
            norm_row.get("codigo")
            or norm_row.get("cd_estacao")
            or norm_row.get("id")
            or ""
        ).strip()
        if not codigo:
            continue
        lat = _parse_float(norm_row.get("lat") or norm_row.get("latitude"))
        lon = _parse_float(norm_row.get("lon") or norm_row.get("longitude"))
        if lat is None or lon is None or not (-35.0 <= lat <= 6.0 and -75.0 <= lon <= -28.0):
            continue
        raw_ativa = norm_row["ativa"] if "ativa" in norm_row else norm_row.get("situacao")
        ativa = _parse_bool(raw_ativa, default=True)
        temp = _parse_float(norm_row.get("temp_media_c") or norm_row.get("temperatura_media"))
        precip = _parse_float(norm_row.get("precipitacao_mm") or norm_row.get("precipitacao"))
        ano_raw = str(norm_row.get("ano") or INMET_YEAR).strip()
        ano_int = int(ano_raw) if ano_raw.isdigit() else INMET_YEAR
        stations.append(
            EstacaoInmet(
                codigo=codigo,
                nome=str(norm_row.get("nome") or codigo).strip(),
                uf=str(norm_row.get("uf") or "").strip().upper(),
                lat=lat,
                lon=lon,
                ativa=ativa,
                temp_media_c=temp,
                precipitacao_mm=precip,
                ano_ref=ano_int,
            )
        )
    return stations


def load_inmet_from_files(path: Path) -> list[EstacaoInmet]:
    suffix = path.suffix.lower()
    rows: list[dict[str, object]] = []
    if suffix == ".json":
        raw = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(raw, list):
            rows = [r for r in raw if isinstance(r, dict)]
    elif suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            rows = [{str(k): v for k, v in r.items() if k is not None} for r in csv.DictReader(f)]
    elif suffix == ".zip":
        with zipfile.ZipFile(path, "r") as zf:
            for member in sorted(zf.namelist()):
                if member.lower().endswith(".csv"):
                    with zf.open(member) as raw_csv:
                        text = io.TextIOWrapper(raw_csv, encoding="utf-8-sig", newline="")
                        rows.extend(
                            {str(k): v for k, v in r.items() if k is not None}
                            for r in csv.DictReader(text)
                        )
    else:
        raise ValueError(f"Formato INMET não suportado: {path.suffix}")

    stations = _parse_station_rows(rows)
    if not stations:
        raise ValueError(f"Nenhuma estação INMET válida encontrada em {path}")
    return stations


def nearest_inmet_station(
    lat: float,
    lon: float,
    stations: Sequence[EstacaoInmet],
    max_distance_km: float | None = None,
) -> tuple[EstacaoInmet, float] | None:
    active = [s for s in stations if s.ativa]
    if not active:
        return None
    best: tuple[float, str, EstacaoInmet] | None = None
    for st in active:
        dist = _haversine_km(lat, lon, st.lat, st.lon)
        candidate = (dist, st.codigo, st)
        if best is None or (candidate[0], candidate[1]) < (best[0], best[1]):
            best = candidate
    if best is None:
        return None
    if max_distance_km is not None and best[0] > max_distance_km:
        return None
    return best[2], best[0]


def ensure_inmet_raw_files(
    raw_root: Path | None = None,
    manifest_path: Path | None = None,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, list[EstacaoInmet]]:
    resolved_manifest = manifest_path if manifest_path is not None else MANIFEST_PATH
    sync = ensure_raw_artifact(
        source_id="inmet",
        filename=INMET_FILENAME,
        url=INMET_URL,
        raw_root=raw_root,
        manifest_path=resolved_manifest,
        fetcher=fetcher,
    )
    stations = load_inmet_from_files(sync.path)
    sources = read_manifest(resolved_manifest)
    sources[sync.source_key] = {
        "ano_ref": INMET_YEAR,
        "feature_count": len(stations),
        "fetched_at": sync.fetched_at,
        "sha256": sync.sha256,
        "url": sync.url,
    }
    write_manifest(resolved_manifest, sources)
    return sync, stations
