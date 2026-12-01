from __future__ import annotations

import json
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent

NATIONAL_SYNC_KEYS: tuple[str, ...] = (
    "pop",
    "pib_mil",
    "homicidio_100k",
    "saneamento_pct",
    "bf_familias",
    "receita_pc",
    "autonomia_fiscal_pct",
    "banda_larga_dens",
    "banda_larga_acessos",
    "focos_calor",
    "mortalidade_infantil",
    "agua_rede_pct",
    "aerodromos_publicos",
    "caged_admissoes_12m",
    "caged_saldo_12m",
    "ciencia_tec_pc",
)


def _load_br_rows_by_cd() -> dict[str, dict[str, Any]]:
    br_path = REPO_ROOT / "web" / "public" / "data" / "br" / "explorer_br.json"
    br = json.loads(br_path.read_text(encoding="utf-8"))
    cols = br["cols"]
    cds: list[str] = cols["cd_mun"]
    out: dict[str, dict[str, Any]] = {}
    for i, cd in enumerate(cds):
        out[cd] = {k: cols[k][i] for k in cols if k != "arranjo_idx"}
    return out


def test_sp_explorer_is_synced_with_br_explorer_single_source_of_truth() -> None:
    br_by_cd = _load_br_rows_by_cd()
    sp_path = REPO_ROOT / "web" / "public" / "data" / "sp" / "explorer.json"
    sp = json.loads(sp_path.read_text(encoding="utf-8"))
    assert len(sp["municipios"]) == 645

    for sp_row in sp["municipios"]:
        cd = sp_row["cd_mun"]
        br_row = br_by_cd[cd]
        for key in NATIONAL_SYNC_KEYS:
            assert key in sp_row, f"{cd} ({sp_row['nome']}) sem campo '{key}' em sp/explorer.json"
            assert sp_row[key] == br_row[key], (
                f"Divergência em {cd} ({sp_row['nome']}) campo '{key}': "
                f"sp={sp_row[key]} != br={br_row[key]}"
            )


def test_mongagua_and_peruibe_have_complete_national_details() -> None:
    br_by_cd = _load_br_rows_by_cd()
    sp_path = REPO_ROOT / "web" / "public" / "data" / "sp" / "explorer.json"
    sp_by_cd = {
        r["cd_mun"]: r for r in json.loads(sp_path.read_text(encoding="utf-8"))["municipios"]
    }

    for cd, nome in (("3531100", "Mongaguá"), ("3537602", "Peruíbe")):
        for label, src in (("br", br_by_cd[cd]), ("sp", sp_by_cd[cd])):
            for key in (
                "receita_pc",
                "autonomia_fiscal_pct",
                "banda_larga_dens",
                "saneamento_pct",
                "agua_rede_pct",
                "bf_familias",
                "caged_saldo_12m",
                "mortalidade_infantil",
                "homicidio_100k",
            ):
                assert src.get(key) is not None, f"{nome} ({cd}) em {label} sem '{key}'"
