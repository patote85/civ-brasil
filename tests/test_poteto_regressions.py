from __future__ import annotations

import json
import re
from pathlib import Path

from pipeline.civ.almanac import build_sources_catalog
from pipeline.civ.br_export import BR_22_LENSES
from pipeline.civ.conselheiros import generate_conselheiros_records, load_conselheiros_rules
from pipeline.sources.icmbio import load_icmbio_from_file
from pipeline.sources.inmet import load_inmet_from_files, nearest_inmet_station
from pipeline.sources.inpe_prodes import load_prodes_from_file
from pipeline.sources.ipea_atlas_violencia import load_atlas_violencia_from_file
from pipeline.sources.mds_bolsa import load_bolsa_familia_from_files
from pipeline.types import CdMun

REPO_ROOT = Path(__file__).resolve().parent.parent


def test_poteto_axis2_no_unused_placeholder_imports() -> None:
    for folder in (REPO_ROOT / "pipeline", REPO_ROOT / "web" / "src"):
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.suffix in {".py", ".ts"}:
                text = path.read_text(encoding="utf-8")
                assert "as _unused" not in text, f"Import morto encontrado em {path}"


def test_poteto_axis3_iso_date_ordering_in_ipea_and_mds(tmp_path: Path) -> None:
    atlas_path = tmp_path / "atlas.json"
    atlas_path.write_text(
        json.dumps({
            "value": [
                {
                    "VALDATA": "2022-02-01T00:00:00-03:00",
                    "VALVALOR": 10.0,
                    "NIVNOME": "Municípios",
                    "TERCODIGO": "3550308",
                },
                {
                    "VALDATA": "2022-11-01T00:00:00-03:00",
                    "VALVALOR": 7.5,
                    "NIVNOME": "Municípios",
                    "TERCODIGO": "3550308",
                },
            ]
        }),
        encoding="utf-8",
    )
    atlas = load_atlas_violencia_from_file(atlas_path)
    assert atlas[CdMun("3550308")].taxa_homic_100k == 7.5

    fam_path = tmp_path / "fam.json"
    val_path = tmp_path / "val.json"
    fam_path.write_text(
        json.dumps({
            "value": [
                {
                    "VALDATA": "2024-03-01T00:00:00-03:00",
                    "VALVALOR": 100.0,
                    "NIVNOME": "Municípios",
                    "TERCODIGO": "3550308",
                },
                {
                    "VALDATA": "2024-12-01T00:00:00-03:00",
                    "VALVALOR": 150.0,
                    "NIVNOME": "Municípios",
                    "TERCODIGO": "3550308",
                },
            ]
        }),
        encoding="utf-8",
    )
    val_path.write_text(
        json.dumps({
            "value": [
                {
                    "VALDATA": "2024-12-01T00:00:00-03:00",
                    "VALVALOR": 90.0,
                    "NIVNOME": "Municípios",
                    "TERCODIGO": "3550308",
                },
            ]
        }),
        encoding="utf-8",
    )
    bf = load_bolsa_familia_from_files(fam_path, val_path)
    assert bf[CdMun("3550308")].familias == 150


def test_poteto_axis3_inmet_inactive_boolean_never_falls_back_to_true(tmp_path: Path) -> None:
    p = tmp_path / "st.json"
    p.write_text(
        json.dumps([
            {
                "codigo": "DEAD",
                "nome": "Inativa",
                "uf": "SP",
                "lat": -23.5,
                "lon": -46.6,
                "ativa": False,
            },
            {
                "codigo": "LIVE",
                "nome": "Ativa",
                "uf": "SP",
                "lat": -23.6,
                "lon": -46.7,
                "ativa": True,
            },
        ]),
        encoding="utf-8",
    )
    stations = load_inmet_from_files(p)
    nearest = nearest_inmet_station(-23.5, -46.6, stations)
    assert nearest is not None
    assert nearest[0].codigo == "LIVE"


def test_poteto_axis3_no_secrets_and_no_state_source_in_br_lenses() -> None:
    for lens in BR_22_LENSES:
        assert "ssp_sp" not in str(lens["source_id"])

    secret_re = re.compile(
        r"(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z\-_]{30,})"
    )
    for folder in (REPO_ROOT / "pipeline", REPO_ROOT / "tests", REPO_ROOT / "web" / "src"):
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.suffix in {".py", ".ts", ".yaml", ".json"}:
                text = path.read_text(encoding="utf-8")
                assert not secret_re.search(text), f"Possível segredo em {path}"


def test_poteto_axis4_adversarial_null_vs_zero_and_almanac_completeness(tmp_path: Path) -> None:
    # PRODES fora da cobertura nunca vira 0
    prodes_csv = tmp_path / "prodes.csv"
    prodes_csv.write_text(
        "cd_mun,bioma,desmat_acumulado_km2,incremento_km2,ano\n"
        "4314902,mata_atlantica,0,0,2024\n",
        encoding="utf-8",
    )
    prodes = load_prodes_from_file(prodes_csv)
    assert prodes[CdMun("4314902")].fora_cobertura
    assert prodes[CdMun("4314902")].incremento_anual_km2 is None

    # ICMBio "não monitorado" nunca vira 0
    icmbio_csv = tmp_path / "icmbio.csv"
    icmbio_csv.write_text(
        "id_uc,nome,uf,cd_muns,categoria,visitas,ano\n"
        "UC9,Parque Sem Contagem,AM,1302603,PARNA,não monitorado,2024\n",
        encoding="utf-8",
    )
    ucs = load_icmbio_from_file(icmbio_csv)
    assert ucs[0].nao_monitorado
    assert ucs[0].visitas is None

    # Conselheiros com todos os campos None não inventam texto
    rules = load_conselheiros_rules(Path("pipeline/civ/conselheiros.yaml"))
    msgs = generate_conselheiros_records(
        [{"cd_mun": "0000000", "uf": "SP", "nome": "Vazio", "pop_2022": 0}],
        rules,
    )
    assert msgs["0000000"] == []

    # Almanaque cobre 100% do manifest
    manifest = json.loads(Path("data/manifest.json").read_text(encoding="utf-8"))
    catalog = build_sources_catalog(
        manifest_path=Path("data/manifest.json"),
        rules_path=Path("pipeline/civ/civ_rules.yaml"),
        uf="SP",
    )
    assert {s["key"] for s in catalog["sources"]} == set(manifest["sources"].keys())
