from __future__ import annotations

import json
import zipfile
from pathlib import Path

from pipeline.sources.anatel import load_anatel_from_file
from pipeline.sources.stn_finbra import load_finbra_from_files
from pipeline.types import CdMun


def test_load_finbra_computes_per_capita_and_autonomy(tmp_path: Path) -> None:
    recorrm_path = tmp_path / "recorrm.json"
    rectribm_path = tmp_path / "rectribm.json"

    recorrm_path.write_text(
        json.dumps(
            {
                "value": [
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2024-01-01T00:00:00-03:00",
                        "VALVALOR": 90_000_000_000.0,
                    },
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2025-01-01T00:00:00-03:00",
                        "VALVALOR": 100_000_000_000.0,
                    },
                    {
                        "NIVNOME": "Estados",
                        "TERCODIGO": "35",
                        "VALDATA": "2025-01-01T00:00:00-03:00",
                        "VALVALOR": 500_000_000_000.0,
                    },
                ]
            }
        ),
        encoding="utf-8",
    )
    rectribm_path.write_text(
        json.dumps(
            {
                "value": [
                    {
                        "NIVNOME": "Municípios",
                        "TERCODIGO": "3550308",
                        "VALDATA": "2025-01-01T00:00:00-03:00",
                        "VALVALOR": 45_000_000_000.0,
                    }
                ]
            }
        ),
        encoding="utf-8",
    )

    records = load_finbra_from_files(
        recorrm_path,
        rectribm_path=rectribm_path,
        pop_by_mun={CdMun("3550308"): 10_000_000},
    )
    sp = records[CdMun("3550308")]
    assert sp.ano_ref == 2025
    assert sp.receita_corrente_pc == 10_000.0
    assert sp.autonomia_fiscal_pct == 45.0


def test_load_anatel_parses_latest_broadband_from_zip(tmp_path: Path) -> None:
    zip_path = tmp_path / "meu_municipio.zip"
    csv_body = (
        "Ano;Mês;Acessos;Serviço;Densidade;Código IBGE;Município;UF;"
        "Nome UF;Região;Código Nacional\n"
        "2024;12;1000;Banda Larga Fixa;10,50;3550308;São Paulo;SP;São Paulo;Sudeste;11\n"
        "2025;11;4500000;Banda Larga Fixa;39,25;3550308;São Paulo;SP;São Paulo;Sudeste;11\n"
        "2025;11;9999999;Telefonia Móvel;110,00;3550308;São Paulo;SP;São Paulo;Sudeste;11\n"
    )
    with zipfile.ZipFile(zip_path, "w") as zf:
        zf.writestr("Meu_Municipio_Acessos.csv", csv_body.encode("utf-8-sig"))

    records = load_anatel_from_file(zip_path)
    sp = records[CdMun("3550308")]
    assert sp.ano_ref == 2025
    assert sp.mes_ref == 11
    assert sp.banda_larga_acessos == 4_500_000
    assert sp.banda_larga_densidade == 39.25
