import json
from pathlib import Path


def test_pr56_new_lenses_in_index_and_br_res3() -> None:
    idx = json.loads(Path("web/public/data/br/lenses_index.json").read_text(encoding="utf-8"))
    by_id = {lens["id"]: lens for lens in idx["lenses"]}
    for lid in ("autonomia_fiscal", "caged_saldo"):
        assert lid in by_id
        assert by_id[lid]["available"] is True
    assert by_id["amenidades"]["ano_ref"] == 2010
    assert by_id["desigualdade"]["ano_ref"] == 2010

    br3 = json.loads(Path("web/public/data/br/br_res3.json").read_text(encoding="utf-8"))
    for lid in ("autonomia_fiscal", "caged_saldo"):
        lens_obj = br3["lenses"][lid]
        assert len(lens_obj["values"]) == br3["hex_count"]
        assert sum(1 for v in lens_obj["values"] if v is not None) > 700
