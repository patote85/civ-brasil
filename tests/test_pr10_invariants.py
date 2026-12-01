from __future__ import annotations

import json
from pathlib import Path

from pipeline.civ.br_export import (
    BR_22_LENSES,
    build_arranjos_dataset,
    build_br_explorer_dataset,
    export_br_pr10_bundle,
    region_for_uf,
)


def test_br_22_lenses_have_required_metadata_and_no_state_sources() -> None:
    assert len(BR_22_LENSES) >= 22
    ids = [lens["id"] for lens in BR_22_LENSES]
    assert len(set(ids)) == len(BR_22_LENSES)

    expected_groups = {
        "Economia",
        "Pessoas",
        "Serviços",
        "Sociedade",
        "Infraestrutura",
        "Território",
    }
    assert {lens["group"] for lens in BR_22_LENSES} == expected_groups

    for lens in BR_22_LENSES:
        assert lens["source_id"] != "ssp_sp"
        assert lens["source_id"] != "ssp_sp_2025"
        assert lens["source_label"]
        assert int(lens["ano_ref"]) >= 2010
        assert lens["unit"]
        assert lens["note"]


def test_br_explorer_covers_5570_municipalities_deterministically() -> None:
    ds_a = build_br_explorer_dataset(
        indicators_path=Path("data/processed/br_municipios_indicators.parquet"),
        arranjos_path=Path("data/processed/br_arranjos.parquet"),
    )
    ds_b = build_br_explorer_dataset(
        indicators_path=Path("data/processed/br_municipios_indicators.parquet"),
        arranjos_path=Path("data/processed/br_arranjos.parquet"),
    )
    assert ds_a == ds_b
    assert ds_a["uf"] == "BR"
    muns = ds_a["municipios"]
    assert len(muns) == 5570
    assert len({m["cd_mun"] for m in muns}) == 5570
    assert {m["regiao"] for m in muns} == {"N", "NE", "CO", "SE", "S"}
    assert region_for_uf("SP") == "SE"
    assert region_for_uf("AM") == "N"


def test_arranjos_dataset_includes_sp_recife_belem_and_multi_uf_brasilia() -> None:
    arr = build_arranjos_dataset(
        indicators_path=Path("data/processed/br_municipios_indicators.parquet"),
        arranjos_path=Path("data/processed/br_arranjos.parquet"),
    )
    by_name = {a["nome"]: a for a in arr["arranjos"]}
    assert "São Paulo/SP" in by_name
    assert "Recife/PE" in by_name
    assert "Belém/PA" in by_name
    assert "Brasília/DF" in by_name
    assert len(by_name["Brasília/DF"]["ufs"]) >= 2

    for target in ("São Paulo/SP", "Recife/PE", "Belém/PA", "Brasília/DF"):
        entry = by_name[target]
        assert entry["mun_count"] >= 1
        assert entry["pop"] > 0
        assert entry["pib_mil"] > 0
        assert len(entry["top_lenses"]) == 5
        ratios = [item["ratio"] for item in entry["top_lenses"]]
        assert ratios == sorted(ratios, reverse=True)


def test_export_br_pr10_bundle_respects_size_budgets(tmp_path: Path) -> None:
    written = export_br_pr10_bundle(
        indicators_path=Path("data/processed/br_municipios_indicators.parquet"),
        arranjos_path=Path("data/processed/br_arranjos.parquet"),
        output_dir=tmp_path,
    )
    assert "lenses_index.json" in written
    assert "explorer_br.json" in written
    assert "arranjos.json" in written

    lenses_payload = json.loads((tmp_path / "lenses_index.json").read_text(encoding="utf-8"))
    assert len(lenses_payload["lenses"]) == len(BR_22_LENSES)

    # All lens files under br/*_lenses/*.json must stay <= 150 KB
    br_dir = Path("web/public/data/br")
    for lens_file in br_dir.glob("*_lenses/*.json"):
        assert lens_file.stat().st_size <= 150_000, f"{lens_file} excede 150 KB"
