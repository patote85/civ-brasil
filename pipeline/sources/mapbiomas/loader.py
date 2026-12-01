from __future__ import annotations

import csv
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from openpyxl import load_workbook

from pipeline.sources._common import (
    MANIFEST_PATH,
    ArtifactSync,
    Fetcher,
    ensure_raw_artifact,
    read_manifest,
    write_manifest,
)
from pipeline.types import CdMun, parse_cd_mun

MAPBIOMAS_YEAR = 2023
MAPBIOMAS_FILENAME = "mapbiomas_municipios.xlsx"
MAPBIOMAS_URL = "https://brasil.mapbiomas.org/estatisticas/"

NATIVE_VEG_CLASSES: frozenset[str] = frozenset({"floresta", "savana", "campo", "pantanal"})

_CLASS_ALIASES: dict[str, str] = {
    "forest": "floresta",
    "floresta": "floresta",
    "formacao florestal": "floresta",
    "formacao natural nao florestal": "campo",
    "savanna": "savana",
    "formacao savanica": "savana",
    "savana": "savana",
    "grassland": "campo",
    "formacao campestre": "campo",
    "campo": "campo",
    "wetland": "pantanal",
    "area umida": "pantanal",
    "pantanal": "pantanal",
    "pasture": "pastagem",
    "pastagem": "pastagem",
    "agriculture": "lavoura",
    "lavoura": "lavoura",
    "mosaic of uses": "mosaico_agro",
    "mosaico de usos": "mosaico_agro",
    "mosaico_agro": "mosaico_agro",
    "forest plantation": "silvicultura",
    "silvicultura": "silvicultura",
    "urban area": "urbano",
    "area urbana": "urbano",
    "urbano": "urbano",
    "water": "agua",
    "corpo dagua": "agua",
    "agua": "agua",
    "non vegetated": "nao_vegetado",
    "nao vegetado": "nao_vegetado",
    "nao_vegetado": "nao_vegetado",
}


@dataclass(frozen=True, slots=True)
class MunicipioMapBiomas:
    cd_mun: CdMun
    areas_km2: dict[str, float]
    total_area_km2: float
    dominant_class: str
    native_veg_pct: float
    ano_ref: int


def _norm(text: object) -> str:
    raw = str(text or "").strip().lower()
    decomposed = unicodedata.normalize("NFKD", raw)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def normalize_mapbiomas_class(raw_class: object) -> str:
    key = _norm(raw_class).replace("-", " ").replace("'", "")
    if key in _CLASS_ALIASES:
        return _CLASS_ALIASES[key]
    for alias, canonical in _CLASS_ALIASES.items():
        if alias in key:
            return canonical
    return key.replace(" ", "_") or "outros"


def _parse_float(raw: object) -> float | None:
    if raw is None:
        return None
    s = str(raw).strip().replace(" ", "")
    if not s or s in {"-", "NA", "N/A", "null"}:
        return None
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        val = float(s)
    except ValueError:
        return None
    return val if val >= 0.0 else None


def _iter_rows(path: Path) -> tuple[list[str], list[list[object]]]:
    suffix = path.suffix.lower()
    if suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = list(csv.reader(f))
        if len(reader) < 2:
            raise ValueError(f"CSV MapBiomas vazio: {path}")
        return [str(h) for h in reader[0]], [list(r) for r in reader[1:]]

    if suffix in {".xlsx", ".xlsm"}:
        wb = load_workbook(path, read_only=True, data_only=True)
        try:
            ws = wb.active
            if ws is None:
                raise ValueError(f"Planilha MapBiomas sem aba ativa: {path}")
            rows = list(ws.iter_rows(values_only=True))
        finally:
            wb.close()
        if len(rows) < 2:
            raise ValueError(f"XLSX MapBiomas vazio: {path}")
        return [str(h or "") for h in rows[0]], [list(r) for r in rows[1:]]

    raise ValueError(f"Formato MapBiomas não suportado: {path.suffix}")


def load_mapbiomas_from_file(path: Path) -> dict[CdMun, MunicipioMapBiomas]:
    headers, data_rows = _iter_rows(path)
    norm_headers = [_norm(h) for h in headers]

    def find_col(candidates: tuple[str, ...]) -> int | None:
        for cand in candidates:
            for idx, h in enumerate(norm_headers):
                if h == cand or cand in h:
                    return idx
        return None

    mun_col = find_col(("cd_mun", "geocode", "codigo_ibge", "cod_mun", "ibge"))
    class_col = find_col(("classe", "class", "level_1", "level_2", "cobertura"))
    area_km2_col = find_col(("area_km2",))
    area_ha_col = find_col(("area_ha", "area"))
    mun_area_col = find_col(("area_mun_km2", "mun_area_km2"))
    ano_col = find_col(("ano", "year"))

    if mun_col is None or class_col is None or (area_km2_col is None and area_ha_col is None):
        raise ValueError(f"Colunas obrigatórias ausentes em MapBiomas: {headers}")

    grouped: dict[CdMun, dict[str, float]] = {}
    mun_total_declared: dict[CdMun, float] = {}
    mun_year: dict[CdMun, int] = {}

    for row in data_rows:
        if len(row) <= max(mun_col, class_col):
            continue
        raw_mun = row[mun_col]
        if raw_mun is None or not str(raw_mun).strip():
            continue
        cd_mun = parse_cd_mun(raw_mun)
        cls_name = normalize_mapbiomas_class(row[class_col])

        area_km2: float | None = None
        if area_km2_col is not None and area_km2_col < len(row):
            area_km2 = _parse_float(row[area_km2_col])
        elif area_ha_col is not None and area_ha_col < len(row):
            ha = _parse_float(row[area_ha_col])
            area_km2 = ha / 100.0 if ha is not None else None

        if area_km2 is None:
            continue

        bucket = grouped.setdefault(cd_mun, {})
        bucket[cls_name] = bucket.get(cls_name, 0.0) + area_km2

        if mun_area_col is not None and mun_area_col < len(row):
            declared = _parse_float(row[mun_area_col])
            if declared is not None and declared > 0:
                mun_total_declared[cd_mun] = declared

        if ano_col is not None and ano_col < len(row):
            yr_raw = str(row[ano_col] or "").strip()
            if yr_raw.isdigit():
                mun_year[cd_mun] = int(yr_raw)

    if not grouped:
        raise ValueError(f"Nenhum registro válido lido de {path}")

    records: dict[CdMun, MunicipioMapBiomas] = {}
    for cd_mun, areas in grouped.items():
        sum_areas = sum(areas.values())
        total_area = mun_total_declared.get(cd_mun, sum_areas)
        dominant = min(areas.items(), key=lambda kv: (-kv[1], kv[0]))[0]
        native_area = sum(v for k, v in areas.items() if k in NATIVE_VEG_CLASSES)
        native_pct = (native_area / sum_areas * 100.0) if sum_areas > 0 else 0.0
        records[cd_mun] = MunicipioMapBiomas(
            cd_mun=cd_mun,
            areas_km2=areas,
            total_area_km2=total_area,
            dominant_class=dominant,
            native_veg_pct=native_pct,
            ano_ref=mun_year.get(cd_mun, MAPBIOMAS_YEAR),
        )
    return records


def ensure_mapbiomas_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path | None = None,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioMapBiomas]]:
    resolved_manifest = manifest_path if manifest_path is not None else MANIFEST_PATH
    sync = ensure_raw_artifact(
        source_id="mapbiomas",
        filename=MAPBIOMAS_FILENAME,
        url=MAPBIOMAS_URL,
        raw_root=raw_root,
        manifest_path=resolved_manifest,
        fetcher=fetcher,
    )
    records = load_mapbiomas_from_file(sync.path)
    sources = read_manifest(resolved_manifest)
    sources[sync.source_key] = {
        "ano_ref": MAPBIOMAS_YEAR,
        "feature_count": len(records),
        "fetched_at": sync.fetched_at,
        "sha256": sync.sha256,
        "url": sync.url,
    }
    write_manifest(resolved_manifest, sources)
    return sync, records
