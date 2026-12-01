from __future__ import annotations

import json
from pathlib import Path

from pipeline.sources.mte_caged import load_caged_from_files
from pipeline.sources.stn_cet import load_cet_from_file
from pipeline.types import CdMun


def test_load_caged_sums_last_12_months_and_computes_net_balance(tmp_path: Path) -> None:
    adm_path = tmp_path / "admisnc.json"
    des_path = tmp_path / "deslignc.json"

    adm_path.write_text(
        json.dumps(
            {
                "value": [
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2026-09-01T00:00:00-03:00",
                        "VALVALOR": 120000,
                    },
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2026-10-01T00:00:00-03:00",
                        "VALVALOR": 130000,
                    },
                ]
            }
        ),
        encoding="utf-8",
    )
    des_path.write_text(
        json.dumps(
            {
                "value": [
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2026-09-01T00:00:00-03:00",
                        "VALVALOR": 100000,
                    },
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2026-10-01T00:00:00-03:00",
                        "VALVALOR": 110000,
                    },
                ]
            }
        ),
        encoding="utf-8",
    )

    records = load_caged_from_files(adm_path, des_path)
    sp = records[CdMun("3550308")]
    assert sp.admissoes_12m == 250000
    assert sp.desligamentos_12m == 210000
    assert sp.saldo_12m == 40000
    assert sp.ref_ym == "2026-10"


def test_load_cet_computes_per_capita(tmp_path: Path) -> None:
    path = tmp_path / "dfcetm.json"
    path.write_text(
        json.dumps(
            {
                "value": [
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2025-01-01T00:00:00-03:00",
                        "VALVALOR": 100_000_000.0,
                    }
                ]
            }
        ),
        encoding="utf-8",
    )
    records = load_cet_from_file(path, pop_by_mun={CdMun("3550308"): 10_000_000})
    assert records[CdMun("3550308")].ciencia_tec_pc == 10.0
