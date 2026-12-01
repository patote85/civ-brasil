from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from pipeline.sources.inpe_prodes import MunicipioProdes
from pipeline.sources.mapbiomas import NATIVE_VEG_CLASSES, MunicipioMapBiomas
from pipeline.types import CdMun, H3Index


@dataclass(frozen=True, slots=True)
class HexMunicipioAreaShare:
    h3: H3Index
    cd_mun: CdMun
    area_fraction: float


@dataclass(frozen=True, slots=True)
class HexTerrainRecord:
    h3: H3Index
    dominant_class: str
    total_area_km2: float
    native_veg_pct: float
    areas_km2: dict[str, float]


def reconcile_mapbiomas_to_hex(
    shares: Sequence[HexMunicipioAreaShare],
    mapbiomas_by_mun: Mapping[CdMun, MunicipioMapBiomas],
) -> list[HexTerrainRecord]:
    by_hex: dict[H3Index, dict[str, float]] = {}

    for share in shares:
        if share.area_fraction <= 0.0:
            continue
        mun_rec = mapbiomas_by_mun.get(share.cd_mun)
        if mun_rec is None:
            continue
        hex_areas = by_hex.setdefault(share.h3, {})
        for cls_name, cls_area in mun_rec.areas_km2.items():
            hex_areas[cls_name] = hex_areas.get(cls_name, 0.0) + cls_area * share.area_fraction

    results: list[HexTerrainRecord] = []
    for h3_cell in sorted(by_hex.keys()):
        areas = by_hex[h3_cell]
        total = sum(areas.values())
        if total <= 0.0:
            continue
        dominant = min(areas.items(), key=lambda kv: (-kv[1], kv[0]))[0]
        native = sum(v for k, v in areas.items() if k in NATIVE_VEG_CLASSES)
        results.append(
            HexTerrainRecord(
                h3=h3_cell,
                dominant_class=dominant,
                total_area_km2=total,
                native_veg_pct=(native / total) * 100.0,
                areas_km2=areas,
            )
        )
    return results


def reconcile_prodes_to_hex(
    shares: Sequence[HexMunicipioAreaShare],
    prodes_by_mun: Mapping[CdMun, MunicipioProdes],
) -> dict[H3Index, float | None]:
    hex_sums: dict[H3Index, float] = {}
    hex_seen: set[H3Index] = set()

    for share in shares:
        hex_seen.add(share.h3)
        if share.area_fraction <= 0.0:
            continue
        rec = prodes_by_mun.get(share.cd_mun)
        if rec is None or rec.fora_cobertura or rec.incremento_anual_km2 is None:
            continue
        hex_sums[share.h3] = hex_sums.get(share.h3, 0.0) + (
            rec.incremento_anual_km2 * share.area_fraction
        )

    return {h3_cell: hex_sums.get(h3_cell) for h3_cell in sorted(hex_seen)}
