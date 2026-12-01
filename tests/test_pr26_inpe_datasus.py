from __future__ import annotations

import json
import zipfile
from pathlib import Path

from pipeline.sources.datasus_mortalidade import load_mortalidade_from_file
from pipeline.sources.inpe_queimadas import (
    build_mun_name_lookup,
    load_queimadas_from_file,
)
from pipeline.types import CdMun, UfCode


def test_load_queimadas_counts_hotspots_per_municipality(tmp_path: Path) -> None:
    zip_path = tmp_path / "focos_2025.zip"
    csv_body = (
        "id_bdq,foco_id,lat,lon,data_pas,pais,estado,municipio,bioma\n"
        "1,a,-7.5,-37.7,2025-01-01,Brasil,PERNAMBUCO,SOLIDÃO,Caatinga\n"
        "2,b,-7.6,-37.8,2025-01-02,Brasil,PERNAMBUCO,SOLIDAO,Caatinga\n"
        "3,c,-23.5,-46.6,2025-02-01,Brasil,SÃO PAULO,SÃO PAULO,Mata Atlântica\n"
        "4,d,-10.0,-60.0,2025-02-01,Bolivia,SANTA CRUZ,ROBORÉ,Pantanal\n"
    )
    with zipfile.ZipFile(zip_path, "w") as zf:
        zf.writestr("focos_br_ref_2025.csv", csv_body.encode("utf-8"))

    muns: dict[CdMun, tuple[UfCode, str]] = {
        CdMun("2614402"): ("PE", "Solidão"),
        CdMun("3550308"): ("SP", "São Paulo"),
        CdMun("3304557"): ("RJ", "Rio de Janeiro"),
    }
    lookup = build_mun_name_lookup(muns)
    records = load_queimadas_from_file(zip_path, mun_lookup=lookup)

    assert records[CdMun("2614402")].focos_calor == 2
    assert records[CdMun("3550308")].focos_calor == 1
    assert records[CdMun("3304557")].focos_calor == 0


def test_load_mortalidade_parses_latest_rate(tmp_path: Path) -> None:
    path = tmp_path / "adh_mort1.json"
    path.write_text(
        json.dumps(
            {
                "value": [
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2000-01-01T00:00:00-02:00",
                        "VALVALOR": 18.4,
                    },
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2010-01-01T00:00:00-02:00",
                        "VALVALOR": 11.9,
                    },
                ]
            }
        ),
        encoding="utf-8",
    )
    records = load_mortalidade_from_file(path)
    assert records[CdMun("3550308")].ano_ref == 2010
    assert records[CdMun("3550308")].mortalidade_infantil == 11.9
