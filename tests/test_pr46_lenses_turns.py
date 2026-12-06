import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_br_res3_has_censo2022_lenses() -> None:
    br = json.loads((ROOT / "web/public/data/br/br_res3.json").read_text(encoding="utf-8"))
    lenses = br["lenses"]
    for lens_id in ("crescimento", "alfabetizacao", "idade_mediana"):
        assert lens_id in lenses
        vals = lenses[lens_id]["values"]
        assert len(vals) == 738
        assert all(isinstance(v, (int, float)) for v in vals)
        assert len(lenses[lens_id]["breaks"]) == 4


def test_br_lenses_index_has_25_available_lenses() -> None:
    idx = json.loads((ROOT / "web/public/data/br/lenses_index.json").read_text(encoding="utf-8"))
    available = [item["id"] for item in idx["lenses"] if item.get("available")]
    assert len(available) >= 25
    for lens_id in ("crescimento", "alfabetizacao", "idade_mediana"):
        assert lens_id in available
