from __future__ import annotations

import json
from pathlib import Path

from pipeline.sources.anac import load_anac_from_file
from pipeline.sources.ibge_agua import load_agua_from_file
from pipeline.sources.inpe_queimadas import build_mun_name_lookup
from pipeline.types import CdMun, UfCode


def test_load_agua_parses_sidra_percentages(tmp_path: Path) -> None:
    path = tmp_path / "agua.json"
    path.write_text(
        json.dumps(
            [
                {"NC": "6", "V": "Valor", "D1C": "Município (Código)"},
                {"NC": "6", "V": "98.45", "D1C": "3550308"},
                {"NC": "6", "V": "-", "D1C": "1100015"},
            ]
        ),
        encoding="utf-8",
    )
    records = load_agua_from_file(path)
    assert records[CdMun("3550308")].agua_rede_pct == 98.45
    assert records[CdMun("1100015")].agua_rede_pct is None


def test_load_anac_counts_public_aerodromes_per_municipality(tmp_path: Path) -> None:
    path = tmp_path / "aerodromos.json"
    path.write_text(
        json.dumps(
            [
                {"CódigoOACI": "SBSP", "MunicípioServido": "São Paulo", "UFSERVIDO": "São Paulo"},
                {"CódigoOACI": "SBMT", "MunicípioServido": "São Paulo", "UFSERVIDO": "São Paulo"},
                {"CódigoOACI": "SBRB", "MunicípioServido": "Rio Branco", "UFSERVIDO": "Acre"},
            ]
        ),
        encoding="utf-8",
    )
    muns: dict[CdMun, tuple[UfCode, str]] = {
        CdMun("3550308"): ("SP", "São Paulo"),
        CdMun("1200401"): ("AC", "Rio Branco"),
        CdMun("3304557"): ("RJ", "Rio de Janeiro"),
    }
    lookup = build_mun_name_lookup(muns)
    records = load_anac_from_file(path, mun_lookup=lookup)
    assert records[CdMun("3550308")].aerodromos_publicos == 2
    assert records[CdMun("1200401")].aerodromos_publicos == 1
    assert records[CdMun("3304557")].aerodromos_publicos == 0
