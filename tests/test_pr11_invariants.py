from __future__ import annotations

import json
from pathlib import Path

from pipeline.civ.conselheiros import (
    FORBIDDEN_TERMS,
    export_conselheiros_bundle,
    generate_conselheiros_records,
    load_conselheiros_rules,
)


def test_conselheiros_yaml_has_five_advisors_and_rules() -> None:
    rules = load_conselheiros_rules(Path("pipeline/civ/conselheiros.yaml"))
    assert set(rules.keys()) == {"economia", "ciencia", "cultura", "seguranca", "territorio"}
    for adv_id, adv in rules.items():
        assert adv.title
        assert len(adv.rules) >= 1, f"Conselheiro {adv_id} sem regras"
        for rule in adv.rules:
            assert rule.template
            assert "{fonte}" in rule.template
            assert "{ano}" in rule.template


def test_conselheiros_determinism_missing_data_and_zero_forbidden_terms() -> None:
    rules = load_conselheiros_rules(Path("pipeline/civ/conselheiros.yaml"))
    sample_rows = [
        {
            "cd_mun": "3550308",
            "uf": "SP",
            "nome": "São Paulo",
            "pop_2022": 11451999,
            "pib_mil_2021": 828980000.0,
            "mat_superior": 650000,
            "ideb_af": 5.4,
            "idhm_2010": 0.805,
            "homic_taxa_atlas": 6.2,
            "saneamento_esgoto_pct": 94.5,
        },
        {
            "cd_mun": "3500105",
            "uf": "SP",
            "nome": "Adamantina",
            "pop_2022": 34687,
            "pib_mil_2021": 1500000.0,
            "mat_superior": None,
            "ideb_af": None,
            "idhm_2010": None,
            "homic_taxa_atlas": 0.0,
            "saneamento_esgoto_pct": None,
        },
    ]

    run1 = generate_conselheiros_records(sample_rows, rules)
    run2 = generate_conselheiros_records(sample_rows, rules)
    assert run1 == run2

    sp_msgs = run1["3550308"]
    assert len(sp_msgs) == 5
    for msg in sp_msgs:
        lower = msg["texto"].lower()
        for bad in FORBIDDEN_TERMS:
            assert bad not in lower, f"Termo proibido {bad!r} em: {msg['texto']}"
        assert msg["fonte"] in msg["texto"]
        assert str(msg["ano"]) in msg["texto"]

    # Município sem dados para ciência/cultura/território não inventa fala
    ada_msgs = run1["3500105"]
    ada_ids = {m["conselheiro"] for m in ada_msgs}
    assert "ciencia" not in ada_ids
    assert "cultura" not in ada_ids
    assert "territorio" not in ada_ids
    # 0 homicídios tratado corretamente sem erro de plural
    seg = next(m for m in ada_msgs if m["conselheiro"] == "seguranca")
    assert "0,0/100k" in seg["texto"] or "0/100k" in seg["texto"]


def test_conselheiros_bundle_for_br_5570_has_zero_forbidden_terms(tmp_path: Path) -> None:
    written = export_conselheiros_bundle(
        indicators_path=Path("data/processed/br_municipios_indicators.parquet"),
        rules_path=Path("pipeline/civ/conselheiros.yaml"),
        output_path=tmp_path / "conselheiros.json",
    )
    assert written > 0
    payload = json.loads((tmp_path / "conselheiros.json").read_text(encoding="utf-8"))
    by_mun = payload["by_mun"]
    assert len(by_mun) == 5570

    for msgs in by_mun.values():
        for msg in msgs:
            lower = msg["texto"].lower()
            for bad in FORBIDDEN_TERMS:
                assert bad not in lower, f"Termo proibido {bad!r} encontrado: {msg['texto']}"
