from __future__ import annotations

import json
from pathlib import Path

from pipeline.civ.br_export import BR_ACTIVE_NATIONAL_LENSES
from pipeline.civ.conselheiros import (
    generate_conselheiros_records,
    load_conselheiros_rules,
    reconstruct_conselheiros_from_compact,
)

REPO_ROOT = Path(__file__).resolve().parent.parent


def test_published_sources_json_matches_manifest_100_percent() -> None:
    manifest = json.loads((REPO_ROOT / "data" / "manifest.json").read_text(encoding="utf-8"))
    manifest_keys = set(manifest["sources"].keys())
    assert len(manifest_keys) >= 120

    for rel in ("web/public/data/sources.json", "web/public/data/sp/sources.json"):
        path = REPO_ROOT / rel
        assert path.is_file(), f"Artefato ausente: {rel}"
        payload = json.loads(path.read_text(encoding="utf-8"))
        pub_keys = {entry["key"] for entry in payload["sources"]}
        assert pub_keys == manifest_keys, f"{rel} defasado: {len(pub_keys)} vs {len(manifest_keys)}"


def test_conselheiros_compact_v2_size_budget_and_exact_fidelity() -> None:
    cons_dir = REPO_ROOT / "web" / "public" / "data" / "br" / "conselheiros"
    files = sorted(cons_dir.glob("*.json"))
    assert len(files) == 27

    total_bytes = sum(f.stat().st_size for f in files)
    max_bytes = max(f.stat().st_size for f in files)
    assert total_bytes <= 1_000_000, f"conselheiros total={total_bytes} B excede 1 MB"
    assert max_bytes <= 150_000, f"conselheiros max UF={max_bytes} B excede 150 KB"

    sp_compact = json.loads((cons_dir / "sp.json").read_text(encoding="utf-8"))
    assert sp_compact.get("schema_version") == 2
    reconstructed = reconstruct_conselheiros_from_compact(sp_compact)

    import pyarrow.parquet as pq

    br_table = pq.read_table(REPO_ROOT / "data/processed/br_municipios_indicators.parquet")
    rows = [r for r in br_table.to_pylist() if r["uf"] == "SP"]
    specs = load_conselheiros_rules(REPO_ROOT / "pipeline/civ/conselheiros.yaml")
    expected = generate_conselheiros_records(rows, specs)
    assert reconstructed["3550308"] == expected["3550308"]
    assert reconstructed["3549904"] == expected["3549904"]
    assert len(reconstructed) == len(expected)


def test_explorer_br_columnar_compact_size_budget() -> None:
    exp_path = REPO_ROOT / "web" / "public" / "data" / "br" / "explorer_br.json"
    assert exp_path.stat().st_size <= 1_100_000, (
        f"explorer_br.json={exp_path.stat().st_size} B excede 1.1 MB"
    )
    payload = json.loads(exp_path.read_text(encoding="utf-8"))
    assert payload.get("format") == "columnar"
    assert payload.get("mun_count") == 5570
    assert len(payload["cols"]["cd_mun"]) == 5570


def test_br_res3_and_all_27_ufs_have_all_real_national_lenses_under_150kb() -> None:
    br_dir = REPO_ROOT / "web" / "public" / "data" / "br"
    br_res3 = json.loads((br_dir / "br_res3.json").read_text(encoding="utf-8"))

    numeric_ids = [lid for lid in BR_ACTIVE_NATIONAL_LENSES if lid != "terreno"]
    assert len(numeric_ids) >= 14
    for lid in numeric_ids:
        assert lid in br_res3["lenses"], f"Lente {lid} ausente em br_res3.json"
        assert len(br_res3["lenses"][lid]["values"]) == br_res3["hex_count"]

    for uf_lenses_dir in sorted(br_dir.glob("*_lenses")):
        for lid in numeric_ids:
            lens_file = uf_lenses_dir / f"{lid}.json"
            assert lens_file.is_file(), f"Lente ausente: {lens_file}"
            assert lens_file.stat().st_size <= 150_000, f"{lens_file} excede 150 KB"


def test_all_br_and_uf_grids_have_uncollapsed_hex_offsets() -> None:
    import math

    br_dir = REPO_ROOT / "web" / "public" / "data" / "br"
    grid_paths = [br_dir / "br_res3.json", *sorted(br_dir.glob("*_grid.json"))]
    assert len(grid_paths) == 28

    for gp in grid_paths:
        g = json.loads(gp.read_text(encoding="utf-8"))
        offsets = g["hex_offsets"]
        assert len(offsets) == 6
        offset_r = sum(math.hypot(x, y) for x, y in offsets) / 6.0
        # Use median hex index (avoids oceanic island outliers like Trindade in ES)
        mid = g["hex_count"] // 2
        cx, cy = g["cx"][mid], g["cy"][mid]
        nn = min(
            math.hypot(x - cx, y - cy)
            for i, (x, y) in enumerate(zip(g["cx"], g["cy"], strict=True))
            if i != mid
        )
        expected_r = nn / math.sqrt(3.0)
        ratio = offset_r / expected_r
        assert 0.85 <= ratio <= 1.25, (
            f"{gp.name}: hex_offsets colapsado (offset_r={offset_r:.2f}, "
            f"expected_r={expected_r:.2f}, ratio={ratio:.2f})"
        )

