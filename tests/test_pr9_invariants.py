from __future__ import annotations

import csv
import json
import math
from pathlib import Path

from pipeline.civ.maravilhas import (
    MaravilhaCandidate,
    build_maravilhas,
    load_maravilhas_rules,
)
from pipeline.civ.rules import load_civ_rules
from pipeline.reconcile.terreno import (
    HexMunicipioAreaShare,
    reconcile_mapbiomas_to_hex,
    reconcile_prodes_to_hex,
)
from pipeline.sources.icmbio import load_icmbio_from_file
from pipeline.sources.inmet import load_inmet_from_files, nearest_inmet_station
from pipeline.sources.inpe_prodes import load_prodes_from_file
from pipeline.sources.mapbiomas import NATIVE_VEG_CLASSES, load_mapbiomas_from_file
from pipeline.types import CdMun, H3Index


def test_mapbiomas_area_conservation_and_deterministic_tiebreak(tmp_path: Path) -> None:
    csv_path = tmp_path / "mapbiomas.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["cd_mun", "classe", "area_ha", "area_mun_km2", "ano"])
        # Mun 3550308: 1521.1 km2 total, tie between floresta and urbano (600 km2 each)
        writer.writerow(["3550308", "urbano", "60000.0", "1521.1", "2023"])
        writer.writerow(["3550308", "floresta", "60000.0", "1521.1", "2023"])
        writer.writerow(["3550308", "pastagem", "32110.0", "1521.1", "2023"])
        # Mun 1302603: 1000 km2 total, 90% floresta
        writer.writerow(["1302603", "floresta", "90000.0", "1000.0", "2023"])
        writer.writerow(["1302603", "agua", "10000.0", "1000.0", "2023"])

    records = load_mapbiomas_from_file(csv_path)
    assert set(records.keys()) == {CdMun("3550308"), CdMun("1302603")}

    sp = records[CdMun("3550308")]
    class_sum = sum(sp.areas_km2.values())
    assert abs(class_sum - sp.total_area_km2) / sp.total_area_km2 <= 0.01
    # Tie between 'floresta' and 'urbano': lexicographically 'floresta' wins deterministically
    assert sp.dominant_class == "floresta"
    native_expected = sum(
        v for k, v in sp.areas_km2.items() if k in NATIVE_VEG_CLASSES
    ) / class_sum * 100.0
    assert math.isclose(sp.native_veg_pct, native_expected, rel_tol=1e-6)

    # Reconcile onto 2 hexes where SP mun is split 60/40
    shares = [
        HexMunicipioAreaShare(
            h3=H3Index("85a81003fffffff"), cd_mun=CdMun("3550308"), area_fraction=0.6
        ),
        HexMunicipioAreaShare(
            h3=H3Index("85a81007fffffff"), cd_mun=CdMun("3550308"), area_fraction=0.4
        ),
    ]
    hex_records_a = reconcile_mapbiomas_to_hex(shares, records)
    hex_records_b = reconcile_mapbiomas_to_hex(shares, records)
    assert hex_records_a == hex_records_b
    assert len(hex_records_a) == 2

    total_reconciled = sum(r.total_area_km2 for r in hex_records_a)
    assert math.isclose(total_reconciled, class_sum, rel_tol=1e-6)


def test_inpe_prodes_outside_biome_is_none_not_zero(tmp_path: Path) -> None:
    csv_path = tmp_path / "prodes.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["cd_mun", "bioma", "desmat_acumulado_km2", "incremento_km2", "ano"])
        writer.writerow(["1501402", "amazonia", "120.5", "3.2", "2024"])
        writer.writerow(["4314902", "pampa", "", "", "2024"])

    records = load_prodes_from_file(csv_path)
    inside = records[CdMun("1501402")]
    outside = records[CdMun("4314902")]

    assert not inside.fora_cobertura
    assert math.isclose(inside.incremento_anual_km2 or 0.0, 3.2, rel_tol=1e-9)
    assert outside.fora_cobertura
    assert outside.desmat_acumulado_km2 is None
    assert outside.incremento_anual_km2 is None

    h3_cell = H3Index("85a81003fffffff")
    shares = [
        HexMunicipioAreaShare(h3=h3_cell, cd_mun=CdMun("4314902"), area_fraction=1.0),
    ]
    hex_prodes = reconcile_prodes_to_hex(shares, records)
    assert hex_prodes[h3_cell] is None


def test_inmet_nearest_station_skips_inactive_and_computes_distance(tmp_path: Path) -> None:
    stations_path = tmp_path / "estacoes.json"
    stations_path.write_text(
        json.dumps([
            {
                "codigo": "A001",
                "nome": "Desativada Perto",
                "uf": "SP",
                "lat": -23.55,
                "lon": -46.63,
                "ativa": False,
                "temp_media_c": 19.5,
                "precipitacao_mm": 1450.0,
                "ano": 2020,
            },
            {
                "codigo": "A701",
                "nome": "São Paulo - Mirante",
                "uf": "SP",
                "lat": -23.496,
                "lon": -46.620,
                "ativa": True,
                "temp_media_c": 20.1,
                "precipitacao_mm": 1615.0,
                "ano": 2020,
            },
            {
                "codigo": "A705",
                "nome": "Bauru",
                "uf": "SP",
                "lat": -22.358,
                "lon": -49.028,
                "ativa": True,
                "temp_media_c": 22.8,
                "precipitacao_mm": 1330.0,
                "ano": 2020,
            },
        ]),
        encoding="utf-8",
    )

    stations = load_inmet_from_files(stations_path)
    assert len(stations) == 3

    nearest = nearest_inmet_station(-23.55, -46.63, stations)
    assert nearest is not None
    station, dist_km = nearest
    assert station.codigo == "A701"
    assert 0.0 < dist_km < 15.0


def test_icmbio_unmonitored_and_maravilhas_top_n_stability(tmp_path: Path) -> None:
    csv_path = tmp_path / "icmbio.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["id_uc", "nome", "uf", "cd_muns", "categoria", "visitas", "ano"])
        writer.writerow([
            "UC01",
            "Parque Nacional do Iguaçu",
            "PR",
            "4108304",
            "PARNA",
            "1850000",
            "2024",
        ])
        writer.writerow([
            "UC02",
            "Parque Nacional da Tijuca",
            "RJ",
            "3304557",
            "PARNA",
            "4400000",
            "2024",
        ])
        writer.writerow([
            "UC03",
            "Reserva Biológica Sem Visitação",
            "AM",
            "1302603;1301902",
            "REBIO",
            "não monitorado",
            "2024",
        ])

    ucs = load_icmbio_from_file(csv_path)
    assert len(ucs) == 3
    rebio = next(u for u in ucs if u.id_uc == "UC03")
    assert rebio.nao_monitorado
    assert rebio.visitas is None
    assert rebio.cd_muns == (CdMun("1302603"), CdMun("1301902"))

    rules = load_maravilhas_rules(Path("pipeline/civ/civ_rules.yaml"))
    assert rules.top_ucs == 30

    candidates = [
        MaravilhaCandidate(
            id_item=u.id_uc,
            nome=u.nome,
            categoria="uc",
            uf=u.uf,
            valor=float(u.visitas),
            unidade="visitas",
            fonte="ICMBio",
            ano_ref=u.ano_ref,
        )
        for u in ucs
        if u.visitas is not None
    ] + [
        MaravilhaCandidate(
            id_item="UHE01",
            nome="Itaipu Binacional",
            categoria="usina",
            uf="PR",
            valor=14000.0,
            unidade="MW",
            fonte="ANEEL",
            ano_ref=2026,
        ),
        MaravilhaCandidate(
            id_item="PRT01",
            nome="Porto de Santos",
            categoria="porto",
            uf="SP",
            valor=173000000.0,
            unidade="t",
            fonte="ANTAQ",
            ano_ref=2024,
        ),
        MaravilhaCandidate(
            id_item="UNI01",
            nome="USP",
            categoria="universidade",
            uf="SP",
            valor=98000.0,
            unidade="matrículas",
            fonte="INEP",
            ano_ref=2025,
        ),
    ]

    run1 = build_maravilhas(candidates, rules)
    run2 = build_maravilhas(list(reversed(candidates)), rules)
    assert run1 == run2
    assert [m.id_item for m in run1 if m.categoria == "uc"] == ["UC02", "UC01"]


def test_civ_rules_yaml_contains_pr9_lenses_with_source_and_year() -> None:
    rules = load_civ_rules(Path("pipeline/civ/civ_rules.yaml"))
    by_id = {r.id: r for r in rules}
    for lens_id in ("terreno", "desmatamento", "clima", "maravilhas"):
        assert lens_id in by_id, f"Lente {lens_id} ausente em civ_rules.yaml"
        assert by_id[lens_id].source_id
        assert by_id[lens_id].ano_ref >= 2010
        assert by_id[lens_id].note
