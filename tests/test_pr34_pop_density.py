from __future__ import annotations

import json
from pathlib import Path

EXPLORER_BR_JSON = Path("web/public/data/br/explorer_br.json")
SP_EXPLORER_JSON = Path("web/public/data/sp/explorer.json")


def test_explorer_br_has_area_and_population_density_for_all_5570_municipalities() -> None:
    exp = json.loads(EXPLORER_BR_JSON.read_text(encoding="utf-8"))
    cols = exp["cols"]
    assert exp["mun_count"] == 5570
    assert "area_km2" in cols
    assert "densidade_hab_km2" in cols

    pops = cols["pop"]
    areas = cols["area_km2"]
    dens = cols["densidade_hab_km2"]
    assert len(pops) == len(areas) == len(dens) == 5570

    for cd, pop, area, d in zip(cols["cd_mun"], pops, areas, dens, strict=True):
        assert area is not None and area > 0, f"{cd}: area_km2 ausente ou <= 0"
        assert d is not None and d > 0, f"{cd}: densidade_hab_km2 ausente ou <= 0"
        expected = round(float(pop) / float(area), 1)
        assert abs(float(d) - expected) <= 0.15, (
            f"{cd}: densidade {d} diverge de {expected}"
        )


def test_sp_explorer_synced_with_area_and_density() -> None:
    sp = json.loads(SP_EXPLORER_JSON.read_text(encoding="utf-8"))
    rows = sp["municipios"]
    assert len(rows) == 645
    for r in rows:
        assert r.get("area_km2") is not None and float(r["area_km2"]) > 0
        assert r.get("densidade_hab_km2") is not None and float(r["densidade_hab_km2"]) > 0
