from __future__ import annotations

import json
from pathlib import Path

from pipeline.sources.ibge_censo2022.loader import audit_ciencia_tec_pc, parse_ibge_agregado


def test_parse_ibge_agregado_handles_valid_and_missing_tokens() -> None:
    payload = [
        {
            "id": "10613",
            "resultados": [
                {
                    "series": [
                        {"localidade": {"id": "3550308"}, "serie": {"2022": "37"}},
                        {"localidade": {"id": "1302603"}, "serie": {"2022": "29,5"}},
                        {"localidade": {"id": "9999999"}, "serie": {"2022": "-"}},
                        {"localidade": {"id": "8888888"}, "serie": {"2022": "..."}},
                    ]
                }
            ],
        }
    ]
    parsed = parse_ibge_agregado(payload)
    assert parsed == {"3550308": 37.0, "1302603": 29.5}


def test_audit_ciencia_tec_pc_converts_zero_to_none() -> None:
    assert audit_ciencia_tec_pc(None) is None
    assert audit_ciencia_tec_pc(0.0) is None
    assert audit_ciencia_tec_pc(-1.0) is None
    assert audit_ciencia_tec_pc(18.42) == 18.42


def test_explorer_br_has_censo_2022_fresh_columns_and_audited_manaus_cet() -> None:
    explorer_path = Path(__file__).resolve().parents[1] / "web/public/data/br/explorer_br.json"
    data = json.loads(explorer_path.read_text(encoding="utf-8"))
    cols = data["cols"]
    assert len(cols["cd_mun"]) == 5570
    assert len(cols["crescimento_2010_2022_pct"]) == 5570
    assert len(cols["idade_mediana"]) == 5570
    assert len(cols["alfabetizacao_pct"]) == 5570
    assert all(v is not None for v in cols["crescimento_2010_2022_pct"])
    assert all(v is not None for v in cols["idade_mediana"])
    assert all(v is not None for v in cols["alfabetizacao_pct"])

    idx_manaus = cols["cd_mun"].index("1302603")
    assert cols["ciencia_tec_pc"][idx_manaus] is None
    assert all(v is None or v > 0 for v in cols["ciencia_tec_pc"])
