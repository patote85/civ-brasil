from __future__ import annotations

import json
from pathlib import Path

from pipeline.sources.tse.eleicoes import (
    CARGO_PREFEITO,
    aggregate_tse_rows,
    format_candidate_name,
    normalize_mun_name,
    resolve_tse_cd_mun,
    select_final_top3,
)

ELEICOES_JSON = Path("web/public/data/br/eleicoes_tse.json")
EXPLORER_BR_JSON = Path("web/public/data/br/explorer_br.json")


def test_format_candidate_name_and_mun_normalization() -> None:
    assert format_candidate_name("RICARDO NUNES") == "Ricardo Nunes"
    assert format_candidate_name("JOÃO DA SILVA DE SOUZA") == "João da Silva de Souza"
    assert format_candidate_name("PEDRO II") == "Pedro II"
    assert normalize_mun_name("São Luís do Paraitinga") == "SAO LUIS DO PARAITINGA"
    assert normalize_mun_name("Espigão D'Oeste") == "ESPIGAO D OESTE"


def test_resolve_tse_cd_mun_aliases_and_zz() -> None:
    ibge_lookup = {("SP", "SAO LUIZ DO PARAITINGA"): "3550001"}
    assert resolve_tse_cd_mun("SP", "SÃO LUÍS DO PARAITINGA", ibge_lookup) == "3550001"
    assert resolve_tse_cd_mun("ZZ", "EXTERIOR", ibge_lookup) is None


def test_aggregate_and_select_final_top3_prefers_second_round() -> None:
    ibge_lookup = {
        ("SP", "SAO PAULO"): "3550308",
        ("SP", "MONGAGUA"): "3531100",
    }
    rows = [
        # São Paulo - 1º turno (3 candidatos em 2 zonas)
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "SÃO PAULO",
            "NR_TURNO": "1",
            "SQ_CANDIDATO": "10",
            "NM_URNA_CANDIDATO": "CAND A",
            "SG_PARTIDO": "MDB",
            "QT_VOTOS_NOMINAIS_VALIDOS": "400",
        },
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "SÃO PAULO",
            "NR_TURNO": "1",
            "SQ_CANDIDATO": "20",
            "NM_URNA_CANDIDATO": "CAND B",
            "SG_PARTIDO": "PSOL",
            "QT_VOTOS_NOMINAIS_VALIDOS": "350",
        },
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "SÃO PAULO",
            "NR_TURNO": "1",
            "SQ_CANDIDATO": "30",
            "NM_URNA_CANDIDATO": "CAND C",
            "SG_PARTIDO": "PRTB",
            "QT_VOTOS_NOMINAIS_VALIDOS": "250",
        },
        # São Paulo - 2º turno (soma entre 2 zonas)
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "SÃO PAULO",
            "NR_TURNO": "2",
            "SQ_CANDIDATO": "10",
            "NM_URNA_CANDIDATO": "CAND A",
            "SG_PARTIDO": "MDB",
            "QT_VOTOS_NOMINAIS_VALIDOS": "300",
        },
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "SÃO PAULO",
            "NR_TURNO": "2",
            "SQ_CANDIDATO": "10",
            "NM_URNA_CANDIDATO": "CAND A",
            "SG_PARTIDO": "MDB",
            "QT_VOTOS_NOMINAIS_VALIDOS": "300",
        },
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "SÃO PAULO",
            "NR_TURNO": "2",
            "SQ_CANDIDATO": "20",
            "NM_URNA_CANDIDATO": "CAND B",
            "SG_PARTIDO": "PSOL",
            "QT_VOTOS_NOMINAIS_VALIDOS": "400",
        },
        # Mongaguá - apenas 1º turno com 4 candidatos (deve retornar top 3)
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "MONGAGUÁ",
            "NR_TURNO": "1",
            "SQ_CANDIDATO": "101",
            "NM_URNA_CANDIDATO": "ALFA",
            "SG_PARTIDO": "PP",
            "QT_VOTOS_NOMINAIS_VALIDOS": "500",
        },
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "MONGAGUÁ",
            "NR_TURNO": "1",
            "SQ_CANDIDATO": "102",
            "NM_URNA_CANDIDATO": "BETA",
            "SG_PARTIDO": "UNIÃO",
            "QT_VOTOS_NOMINAIS_VALIDOS": "250",
        },
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "MONGAGUÁ",
            "NR_TURNO": "1",
            "SQ_CANDIDATO": "103",
            "NM_URNA_CANDIDATO": "GAMA",
            "SG_PARTIDO": "PL",
            "QT_VOTOS_NOMINAIS_VALIDOS": "150",
        },
        {
            "CD_CARGO": CARGO_PREFEITO,
            "SG_UF": "SP",
            "NM_MUNICIPIO": "MONGAGUÁ",
            "NR_TURNO": "1",
            "SQ_CANDIDATO": "104",
            "NM_URNA_CANDIDATO": "DELTA",
            "SG_PARTIDO": "PT",
            "QT_VOTOS_NOMINAIS_VALIDOS": "100",
        },
    ]

    votes, meta = aggregate_tse_rows(rows, cargo_code=CARGO_PREFEITO, ibge_lookup=ibge_lookup)

    sp_res = select_final_top3(votes["3550308"], meta)
    assert sp_res == {
        "t": 2,
        "c": [["Cand A", "MDB", 60.0], ["Cand B", "PSOL", 40.0]],
    }

    mong_res = select_final_top3(votes["3531100"], meta)
    assert mong_res == {
        "t": 1,
        "c": [["Alfa", "PP", 50.0], ["Beta", "UNIÃO", 25.0], ["Gama", "PL", 15.0]],
    }


def test_eleicoes_tse_artifact_invariants() -> None:
    assert ELEICOES_JSON.is_file(), "eleicoes_tse.json ausente"
    data = json.loads(ELEICOES_JSON.read_text(encoding="utf-8"))
    exp = json.loads(EXPLORER_BR_JSON.read_text(encoding="utf-8"))
    expected_muns = set(exp["cols"]["cd_mun"])

    assert data["anos"] == {"pf": 2024, "gv": 2026, "pr": 2026}
    assert data["mun_count"] == 5570
    m = data["m"]
    assert set(m.keys()) == expected_muns

    pf_count = 0
    gv_count = 0
    pr_count = 0
    for cd_mun, entry in m.items():
        for key in ("pf", "gv", "pr"):
            if key not in entry:
                continue
            if key == "pf":
                pf_count += 1
            elif key == "gv":
                gv_count += 1
            else:
                pr_count += 1
            race = entry[key]
            assert race["t"] in (1, 2), f"{cd_mun}.{key} turno inválido"
            cands = race["c"]
            assert 1 <= len(cands) <= 3, f"{cd_mun}.{key} len(c) fora de [1, 3]"
            pcts = [float(c[2]) for c in cands]
            assert pcts == sorted(pcts, reverse=True), f"{cd_mun}.{key} não ordenado"
            assert sum(pcts) <= 100.05, f"{cd_mun}.{key} soma > 100%"
            if race["t"] == 2 and len(cands) == 2:
                assert 99.9 <= sum(pcts) <= 100.05, f"{cd_mun}.{key} 2º turno soma != 100%"
            for name, party, pct in cands:
                assert isinstance(name, str) and name.strip()
                assert isinstance(party, str) and party.strip()
                assert 0.0 < float(pct) <= 100.0

    assert gv_count == 5570
    assert pr_count == 5570
    assert pf_count >= 5555

    # Spot-checks de 2º turno e 1º turno
    assert m["3550308"]["pf"]["t"] == 2
    assert m["3550308"]["gv"]["t"] == 1
    assert m["3550308"]["pr"]["t"] == 2
    assert m["3531100"]["pf"]["t"] == 1
    assert len(m["3531100"]["pf"]["c"]) == 3
    assert "pf" not in m["5300108"]
    assert m["5300108"]["gv"]["t"] == 2
    assert m["5300108"]["pr"]["t"] == 2
