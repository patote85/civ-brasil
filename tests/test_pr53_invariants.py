import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_bora_sp_has_low_pop_and_valid_mortality_flag_threshold() -> None:
    exp = json.loads((ROOT / "web/public/data/br/explorer_br.json").read_text(encoding="utf-8"))
    cols = exp["cols"]
    idx = cols["cd_mun"].index("3507209")  # Borá (SP)
    assert cols["nome"][idx] == "Borá"
    assert cols["pop"][idx] < 5000
    assert cols["mortalidade_infantil"][idx] is not None
