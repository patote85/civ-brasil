from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path
from typing import Any

import h3
import numpy as np
import pyarrow.parquet as pq
from pyproj import Transformer

ALBERS_BR_PROJ = (
    "+proj=aea +lat_1=-2 +lat_2=-22 +lat_0=-12 +lon_0=-54 "
    "+x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
)

SQRT3 = math.sqrt(3.0)
HEX_UNIT_AREA = 1.5 * SQRT3

ALL_UFS: tuple[str, ...] = (
    "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO",
    "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR",
    "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
)


def axial_to_xy(q: int, r: int) -> tuple[float, float]:
    return (SQRT3 * (q + r * 0.5), 1.5 * r)


def xy_to_axial_round(x: float, y: float) -> tuple[int, int]:
    qf = (SQRT3 / 3.0) * x - (1.0 / 3.0) * y
    rf = (2.0 / 3.0) * y
    sf = -qf - rf

    rq = round(qf)
    rr = round(rf)
    rs = round(sf)

    dq = abs(rq - qf)
    dr = abs(rr - rf)
    ds = abs(rs - sf)

    if dq > dr and dq > ds:
        rq = -rr - rs
    elif dr > ds:
        rr = -rq - rs
    return (int(rq), int(rr))


def _ring_cells(center_q: int, center_r: int, radius: int) -> list[tuple[int, int]]:
    if radius == 0:
        return [(center_q, center_r)]
    directions = ((1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1))
    q = center_q + directions[4][0] * radius
    r = center_r + directions[4][1] * radius
    cells: list[tuple[int, int]] = []
    for dq, dr in directions:
        for _ in range(radius):
            cells.append((q, r))
            q += dq
            r += dr
    return cells


def assign_hex_cartogram(
    targets_xy: np.ndarray[Any, np.dtype[np.float64]],
    cd_muns: list[str],
) -> list[tuple[int, int]]:
    """Deterministic 1:1 assignment of N points to unique axial hex cells (q, r)."""
    n = len(cd_muns)
    if n == 0:
        return []
    if n == 1:
        return [(0, 0)]

    # Normalize & scale targets so density ~ 1 municipality per unit hex area
    xs = targets_xy[:, 0].copy()
    ys = targets_xy[:, 1].copy()
    med_x = float(np.median(xs))
    med_y = float(np.median(ys))
    xs -= med_x
    ys -= med_y

    # Clamp extreme island outliers (e.g. Fernando de Noronha in PE) along true bearing
    if n > 5:
        dists = np.hypot(xs, ys)
        p95 = float(np.percentile(dists, 95))
        if p95 > 0:
            cap = p95 * 1.45
            for idx in range(n):
                if dists[idx] > p95 * 2.5:
                    scale_out = cap / float(dists[idx])
                    xs[idx] *= scale_out
                    ys[idx] *= scale_out

    span_x = float(np.max(xs) - np.min(xs))
    span_y = float(np.max(ys) - np.min(ys))
    bbox_area = max(span_x * span_y, 1e-6)
    target_area = n * HEX_UNIT_AREA * 1.28
    scale = math.sqrt(target_area / bbox_area)
    tx = xs * scale
    ty = ys * scale

    # Order center-out deterministically (tie-break by cd_mun)
    order = sorted(
        range(n),
        key=lambda i: (float(tx[i] * tx[i] + ty[i] * ty[i]), cd_muns[i]),
    )

    occupied: set[tuple[int, int]] = set()
    assigned: list[tuple[int, int]] = [(0, 0)] * n

    for idx in order:
        px = float(tx[idx])
        py = float(ty[idx])
        cq, cr = xy_to_axial_round(px, py)
        best_cell: tuple[int, int] | None = None
        best_d2 = float("inf")
        radius = 0
        while best_cell is None:
            for q, r in _ring_cells(cq, cr, radius):
                if (q, r) in occupied:
                    continue
                hx, hy = axial_to_xy(q, r)
                d2 = (hx - px) ** 2 + (hy - py) ** 2
                if d2 < best_d2 - 1e-12 or (
                    abs(d2 - best_d2) <= 1e-12 and (best_cell is None or (q, r) < best_cell)
                ):
                    best_d2 = d2
                    best_cell = (q, r)
            radius += 1
        occupied.add(best_cell)
        assigned[idx] = best_cell

    # Deterministic 2-opt swap refinement minimizing total squared distance
    slot_xy = np.array([axial_to_xy(q, r) for q, r in assigned], dtype=np.float64)
    tgt_xy = np.column_stack((tx, ty))
    slot_idx = np.arange(n, dtype=np.int64)

    max_passes = 25
    for _ in range(max_passes):
        improved = False
        for i in range(n - 1):
            si = int(slot_idx[i])
            cur_i = float(
                (slot_xy[si, 0] - tgt_xy[i, 0]) ** 2 + (slot_xy[si, 1] - tgt_xy[i, 1]) ** 2
            )
            js = np.arange(i + 1, n)
            sjs = slot_idx[js]
            cur_js = (slot_xy[sjs, 0] - tgt_xy[js, 0]) ** 2 + (
                slot_xy[sjs, 1] - tgt_xy[js, 1]
            ) ** 2
            new_i = (slot_xy[sjs, 0] - tgt_xy[i, 0]) ** 2 + (
                slot_xy[sjs, 1] - tgt_xy[i, 1]
            ) ** 2
            new_js = (slot_xy[si, 0] - tgt_xy[js, 0]) ** 2 + (
                slot_xy[si, 1] - tgt_xy[js, 1]
            ) ** 2
            gain = (cur_i + cur_js) - (new_i + new_js)
            best_rel = int(np.argmax(gain))
            if float(gain[best_rel]) > 1e-9:
                j = int(js[best_rel])
                slot_idx[i], slot_idx[j] = slot_idx[j], slot_idx[i]
                improved = True
        if not improved:
            break

    return [assigned[int(slot_idx[i])] for i in range(n)]


def build_uf_cartogram(
    uf: str,
    processed_dir: Path,
    explorer_br_path: Path,
    existing_grid_path: Path,
    out_path: Path,
) -> dict[str, Any]:
    uf_upper = uf.upper()
    uf_lower = uf.lower()

    exp = json.loads(explorer_br_path.read_text(encoding="utf-8"))
    cols = exp["cols"]
    uf_muns: dict[str, dict[str, Any]] = {}
    for idx, row_uf in enumerate(cols["uf"]):
        if str(row_uf).upper() == uf_upper:
            cd = str(cols["cd_mun"][idx])
            uf_muns[cd] = {
                "cd_mun": cd,
                "nome": str(cols["nome"][idx]),
                "pop": int(cols["pop"][idx] or 0),
                "pib_mil": float(cols["pib_mil"][idx] or 0.0),
            }

    parquet_path = processed_dir / f"{uf_lower}_municipio_hex.parquet"
    table = pq.read_table(parquet_path, columns=["cd_mun", "h3", "area_km2"])
    cd_col = table["cd_mun"].to_pylist()
    h3_col = table["h3"].to_pylist()
    area_col = table["area_km2"].to_pylist()

    sum_lat: dict[str, float] = defaultdict(float)
    sum_lon: dict[str, float] = defaultdict(float)
    sum_area: dict[str, float] = defaultdict(float)
    for cd_raw, cell, area_raw in zip(cd_col, h3_col, area_col, strict=True):
        cd = str(cd_raw)
        w = max(float(area_raw), 1e-6)
        lat, lon = h3.cell_to_latlng(str(cell))
        if lon > -34.0 and cd == "3205309":
            continue
        sum_lat[cd] += lat * w
        sum_lon[cd] += lon * w
        sum_area[cd] += float(area_raw)

    cd_muns = sorted(uf_muns.keys())
    transformer = Transformer.from_crs("EPSG:4326", ALBERS_BR_PROJ, always_xy=True)

    raw_xy = np.zeros((len(cd_muns), 2), dtype=np.float64)
    areas: list[float] = []
    for i, cd in enumerate(cd_muns):
        w = sum_area.get(cd, 0.0)
        if w > 0:
            lat = sum_lat[cd] / w
            lon = sum_lon[cd] / w
        else:
            lat, lon = -15.0, -47.9
        px, py = transformer.transform(lon, lat)
        # Screen space: +x east, +y south
        raw_xy[i, 0] = float(px)
        raw_xy[i, 1] = -float(py)
        areas.append(round(w, 1))

    axial_cells = assign_hex_cartogram(raw_xy, cd_muns)
    unit_pts = [axial_to_xy(q, r) for q, r in axial_cells]

    # Fit into 1000 x 700 canvas with uniform pointy-top hex radius
    ux = [p[0] for p in unit_pts]
    uy = [p[1] for p in unit_pts]
    min_x, max_x = min(ux) - SQRT3 * 0.5, max(ux) + SQRT3 * 0.5
    min_y, max_y = min(uy) - 1.0, max(uy) + 1.0
    span_x = max(max_x - min_x, SQRT3)
    span_y = max(max_y - min_y, 2.0)

    avail_w, avail_h = 920.0, 620.0
    radius = min(avail_w / span_x, avail_h / span_y)
    # Cap radius for tiny UFs (like DF with 1 hex) so hex isn't gigantic
    radius = min(radius, 90.0)

    mid_x = (min_x + max_x) * 0.5
    mid_y = (min_y + max_y) * 0.5
    cx = [round(500.0 + (p[0] - mid_x) * radius, 1) for p in unit_pts]
    cy = [round(350.0 + (p[1] - mid_y) * radius, 1) for p in unit_pts]

    hex_offsets = [
        [
            round(radius * math.cos(math.radians(deg)), 2),
            round(radius * math.sin(math.radians(deg)), 2),
        ]
        for deg in (30, 90, 150, 210, 270, 330)
    ]

    existing = json.loads(existing_grid_path.read_text(encoding="utf-8"))
    cd_to_idx = {cd: i for i, cd in enumerate(cd_muns)}

    hubs: list[dict[str, Any]] = []
    for h in existing.get("hubs", []):
        h_cd = str(h.get("cd_mun", ""))
        if h_cd in cd_to_idx:
            hi = cd_to_idx[h_cd]
            hubs.append(
                {
                    "cd_mun": h_cd,
                    "nome": h["nome"],
                    "x": cx[hi],
                    "y": cy[hi],
                    "pop": h["pop"],
                    "pib_mil": h["pib_mil"],
                }
            )

    n = len(cd_muns)
    payload: dict[str, Any] = {
        "uf": uf_upper,
        "resolution": 0,
        "mode": "cartogram-1to1",
        "hex_count": n,
        "mun_count": n,
        "total_area_km2": existing.get("total_area_km2", round(sum(areas), 2)),
        "hex_offsets": hex_offsets,
        "yields": existing.get("yields", {}),
        "hubs": hubs,
        "municipios": [uf_muns[cd]["nome"] for cd in cd_muns],
        "cd_muns": cd_muns,
        "h3": [f"c1:{cd}" for cd in cd_muns],
        "cx": cx,
        "cy": cy,
        "area_km2": areas,
        "mun_idx": [[i] for i in range(n)],
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    return payload


def build_all_uf_cartograms(
    processed_dir: Path = Path("data/processed"),
    explorer_br_path: Path = Path("web/public/data/br/explorer_br.json"),
    public_br_dir: Path = Path("web/public/data/br"),
    public_sp_grid: Path = Path("web/public/data/sp/grid.json"),
) -> dict[str, int]:
    counts: dict[str, int] = {}
    out_dir = public_br_dir / "cartogram"
    for uf in ALL_UFS:
        existing_grid = (
            public_sp_grid if uf == "SP" else public_br_dir / f"{uf.lower()}_grid.json"
        )
        payload = build_uf_cartogram(
            uf=uf,
            processed_dir=processed_dir,
            explorer_br_path=explorer_br_path,
            existing_grid_path=existing_grid,
            out_path=out_dir / f"{uf.lower()}.json",
        )
        counts[uf] = int(payload["hex_count"])
    return counts


def main() -> None:
    counts = build_all_uf_cartograms()
    total = sum(counts.values())
    print(f"Generated 27 UF 1:1 cartograms: {total} hexes == {total} municipalities")
    for uf in ("SP", "MG", "AM", "PE", "DF"):
        print(f"  {uf}: {counts[uf]} hexes")


if __name__ == "__main__":
    main()
