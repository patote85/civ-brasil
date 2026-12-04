import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_br_res3_censo2022_lenses_are_aggregated_per_hex() -> None:
    br = json.loads((ROOT / "web/public/data/br/br_res3.json").read_text(encoding="utf-8"))
    lenses = br["lenses"]
    # Antes da agregação por hex, havia apenas ~27 valores distintos (média por UF).
    assert len(set(lenses["crescimento"]["values"])) > 250
    assert len(set(lenses["alfabetizacao"]["values"])) > 150
    assert len(set(lenses["idade_mediana"]["values"])) > 150
