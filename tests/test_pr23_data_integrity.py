from __future__ import annotations

import json
from pathlib import Path

import pyarrow.parquet as pq

from pipeline.sources.ipea_atlas_violencia.loader import compute_homicide_rates
from pipeline.types import CdMun


def test_compute_homicide_rates_uses_exact_censo_population() -> None:
    abs_counts = {
        CdMun("3541000"): (2022, 38.0),
        CdMun("1501402"): (2022, 339.0),
    }
    pop_by_mun = {
        CdMun("3541000"): 349_935,
        CdMun("1501402"): 1_303_403,
    }
    rates = compute_homicide_rates(abs_counts, pop_by_mun)
    assert rates[CdMun("3541000")].taxa_homic_100k == 10.86
    assert rates[CdMun("1501402")].taxa_homic_100k == 26.01


def test_br_homicide_rates_have_no_corrupted_large_city_outliers() -> None:
    parquet_path = Path("data/processed/br_municipios_indicators.parquet")
    rows = pq.read_table(parquet_path).to_pylist()
    by_cd = {str(r["cd_mun"]): r for r in rows}

    # Previously corrupted cities in Ipeadata AVIOL12_THOMIC 2022 must now be realistic
    assert 5.0 <= float(by_cd["3541000"]["homic_taxa_atlas"]) <= 20.0  # Praia Grande
    assert 15.0 <= float(by_cd["1501402"]["homic_taxa_atlas"]) <= 45.0  # Belém
    assert 1.0 <= float(by_cd["3547809"]["homic_taxa_atlas"]) <= 15.0  # Santo André

    # Zero municipalities >= 20k hab may exceed 250 homicides per 100k
    bad = [
        (r["cd_mun"], r["nome"], r["homic_taxa_atlas"])
        for r in rows
        if r["pop_2022"] >= 20_000
        and r["homic_taxa_atlas"] is not None
        and float(r["homic_taxa_atlas"]) > 250.0
    ]
    assert bad == []

    # Exported explorer_br.json must match
    exp = json.loads(Path("web/public/data/br/explorer_br.json").read_text(encoding="utf-8"))
    cols = exp["cols"]
    idx_pg = cols["cd_mun"].index("3541000")
    assert 5.0 <= float(cols["homicidio_100k"][idx_pg]) <= 20.0
    idx_bl = cols["cd_mun"].index("1501402")
    assert 15.0 <= float(cols["homicidio_100k"][idx_bl]) <= 45.0
