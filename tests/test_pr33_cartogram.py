from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from pipeline.grid.cartogram import ALL_UFS, assign_hex_cartogram

CARTOGRAM_DIR = Path("web/public/data/br/cartogram")
EXPLORER_BR_JSON = Path("web/public/data/br/explorer_br.json")


def test_assign_hex_cartogram_bijection_and_determinism() -> None:
    rng = np.random.default_rng(42)
    pts = rng.normal(size=(40, 2)) * 1000.0
    cds = [f"35{i:05d}" for i in range(40)]

    run1 = assign_hex_cartogram(pts, cds)
    run2 = assign_hex_cartogram(pts, cds)

    assert run1 == run2, "Atribuição do cartograma deve ser 100% determinística"
    assert len(run1) == 40
    assert len(set(run1)) == 40, "Cada município deve ocupar uma célula axial exclusiva"


def test_all_27_uf_cartograms_exact_bijection_and_total_coverage() -> None:
    exp = json.loads(EXPLORER_BR_JSON.read_text(encoding="utf-8"))
    expected_by_uf: dict[str, set[str]] = {}
    for cd, uf in zip(exp["cols"]["cd_mun"], exp["cols"]["uf"], strict=True):
        expected_by_uf.setdefault(str(uf), set()).add(str(cd))

    total_hexes = 0
    seen_all_cds: set[str] = set()

    for uf in ALL_UFS:
        path = CARTOGRAM_DIR / f"{uf.lower()}.json"
        assert path.is_file(), f"Cartograma ausente: {path}"
        grid = json.loads(path.read_text(encoding="utf-8"))

        assert grid["uf"] == uf
        assert grid["mode"] == "cartogram-1to1"
        n = grid["hex_count"]
        assert n == grid["mun_count"] == len(expected_by_uf[uf]), f"{uf}: hex_count != mun_count"
        assert len(grid["cd_muns"]) == n
        assert len(grid["municipios"]) == n
        assert len(grid["h3"]) == n
        assert len(grid["cx"]) == n
        assert len(grid["cy"]) == n
        assert len(grid["area_km2"]) == n
        assert len(grid["mun_idx"]) == n

        # 1:1 bijection invariants
        assert set(grid["cd_muns"]) == expected_by_uf[uf]
        assert grid["mun_idx"] == [[i] for i in range(n)]
        assert len(set(zip(grid["cx"], grid["cy"], strict=True))) == n, (
            f"{uf}: hexágonos sobrepostos detectados"
        )

        total_hexes += n
        seen_all_cds.update(grid["cd_muns"])

    assert total_hexes == 5570
    assert len(seen_all_cds) == 5570
