import json
from pathlib import Path


def test_pr61_lenses_and_explorer_preserve_incremental_fields() -> None:
    idx = json.loads(Path("web/public/data/br/lenses_index.json").read_text(encoding="utf-8"))
    ids = {item["id"] for item in idx["lenses"]}
    for required in (
        "crescimento",
        "alfabetizacao",
        "idade_mediana",
        "desmatamento",
        "autonomia_fiscal",
        "caged_saldo",
    ):
        assert required in ids

    exp = json.loads(Path("web/public/data/br/explorer_br.json").read_text(encoding="utf-8"))
    cols = exp["cols"]
    for col in (
        "crescimento_2010_2022_pct",
        "alfabetizacao_pct",
        "idade_mediana",
        "desmatamento_prodes_km2",
    ):
        assert col in cols
        assert len(cols[col]) == 5570
