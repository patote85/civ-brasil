import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_all_5570_municipalities_satisfy_numeric_and_domain_invariants() -> None:
    exp = json.loads((ROOT / "web/public/data/br/explorer_br.json").read_text(encoding="utf-8"))
    cols = exp["cols"]
    n = len(cols["cd_mun"])
    assert n == 5570
    assert len(set(cols["cd_mun"])) == 5570

    for i in range(n):
        pop = cols["pop"][i]
        assert isinstance(pop, (int, float)) and math.isfinite(pop) and pop > 0

        mort = cols["mortalidade_infantil"][i]
        assert mort is None or (math.isfinite(mort) and 0 <= mort <= 500)

        prodes = cols["desmatamento_prodes_km2"][i]
        assert isinstance(prodes, (int, float)) and math.isfinite(prodes) and prodes >= 0

        cresc = cols["crescimento_2010_2022_pct"][i]
        assert cresc is None or (math.isfinite(cresc) and cresc > -99.0)


def test_all_27_uf_cartograms_are_strictly_1_to_1_bijections() -> None:
    exp = json.loads((ROOT / "web/public/data/br/explorer_br.json").read_text(encoding="utf-8"))
    valid_cds = set(exp["cols"]["cd_mun"])

    carto_files = sorted((ROOT / "web/public/data/br/cartogram").glob("*.json"))
    assert len(carto_files) == 27

    seen_cds: set[str] = set()
    for path in carto_files:
        data = json.loads(path.read_text(encoding="utf-8"))
        cd_muns = data["cd_muns"]
        assert data["hex_count"] == data["mun_count"] == len(cd_muns)
        assert len(set(cd_muns)) == len(cd_muns)
        for cd in cd_muns:
            assert cd in valid_cds
            assert cd not in seen_cds
            seen_cds.add(cd)

    assert seen_cds == valid_cds


def test_br_res3_lenses_have_monotonic_breaks_and_full_length() -> None:
    br = json.loads((ROOT / "web/public/data/br/br_res3.json").read_text(encoding="utf-8"))
    idx = json.loads((ROOT / "web/public/data/br/lenses_index.json").read_text(encoding="utf-8"))
    available_ids = [
        item["id"]
        for item in idx["lenses"]
        if item.get("available") and item["id"] in br["lenses"]
    ]
    assert len(available_ids) >= 24

    for lens_id in available_ids:
        lens = br["lenses"][lens_id]
        vals = lens["values"]
        breaks = lens["breaks"]
        assert len(vals) == 739
        assert len(breaks) == 4
        assert all(math.isfinite(b) for b in breaks)
        assert breaks == sorted(breaks)
