from __future__ import annotations

import json
from pathlib import Path
from typing import Any

_MISSING_TOKENS = frozenset({"", "-", "..", "...", "X"})


def parse_ibge_agregado(payload: Any, period: str = "2022") -> dict[str, float]:
    """Extrai mapa cd_mun -> valor numérico de uma resposta da API Agregados v3 do IBGE."""
    out: dict[str, float] = {}
    if not isinstance(payload, list) or not payload:
        return out
    resultados = payload[0].get("resultados") if isinstance(payload[0], dict) else None
    if not isinstance(resultados, list) or not resultados:
        return out
    series = resultados[0].get("series") if isinstance(resultados[0], dict) else None
    if not isinstance(series, list):
        return out
    for item in series:
        if not isinstance(item, dict):
            continue
        loc = item.get("localidade")
        serie = item.get("serie")
        if not isinstance(loc, dict) or not isinstance(serie, dict):
            continue
        cd_mun = str(loc.get("id", "")).strip()
        raw_val = serie.get(period)
        if not cd_mun or raw_val is None:
            continue
        text = str(raw_val).strip()
        if text in _MISSING_TOKENS:
            continue
        try:
            out[cd_mun] = float(text.replace(",", "."))
        except ValueError:
            continue
    return out


def audit_ciencia_tec_pc(val: float | None) -> float | None:
    """Converte C&T/hab == 0 em None (ausência de declaração na Função 19 STN)."""
    if val is None or val <= 0.0:
        return None
    return val


def load_censo2022_fresh(
    raw_dir: Path,
) -> tuple[dict[str, float], dict[str, float], dict[str, float]]:
    """Carrega crescimento 2010->2022 (% a.a.), idade mediana (anos) e alfabetização (%)."""
    cresc_raw = json.loads((raw_dir / "crescimento_4709.json").read_text(encoding="utf-8"))
    idade_raw = json.loads((raw_dir / "idade_9515.json").read_text(encoding="utf-8"))
    alfab_raw = json.loads((raw_dir / "alfabetizacao_9543.json").read_text(encoding="utf-8"))
    return (
        parse_ibge_agregado(cresc_raw),
        parse_ibge_agregado(idade_raw),
        parse_ibge_agregado(alfab_raw),
    )


def enrich_explorer_br(
    explorer_path: Path,
    raw_dir: Path,
    sp_explorer_path: Path | None = Path("web/public/data/sp/explorer.json"),
) -> dict[str, int]:
    """Atualiza explorer_br.json com indicadores do Censo 2022 e audita ciencia_tec_pc."""
    cresc, idade, alfab = load_censo2022_fresh(raw_dir)
    payload = json.loads(explorer_path.read_text(encoding="utf-8"))
    cols: dict[str, list[Any]] = payload["cols"]
    cd_muns: list[str] = cols["cd_mun"]

    cols["crescimento_2010_2022_pct"] = [
        round(cresc[cd], 2) if cd in cresc else None for cd in cd_muns
    ]
    cols["idade_mediana"] = [round(idade[cd], 1) if cd in idade else None for cd in cd_muns]
    cols["alfabetizacao_pct"] = [round(alfab[cd], 2) if cd in alfab else None for cd in cd_muns]

    if "ciencia_tec_pc" in cols:
        cols["ciencia_tec_pc"] = [
            audit_ciencia_tec_pc(float(v)) if v is not None else None
            for v in cols["ciencia_tec_pc"]
        ]

    explorer_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    if sp_explorer_path is not None and sp_explorer_path.is_file():
        br_by_cd = {
            cd: {
                "ciencia_tec_pc": cols["ciencia_tec_pc"][i] if "ciencia_tec_pc" in cols else None,
                "crescimento_2010_2022_pct": cols["crescimento_2010_2022_pct"][i],
                "idade_mediana": cols["idade_mediana"][i],
                "alfabetizacao_pct": cols["alfabetizacao_pct"][i],
            }
            for i, cd in enumerate(cd_muns)
        }
        sp_payload = json.loads(sp_explorer_path.read_text(encoding="utf-8"))
        for row in sp_payload.get("municipios", []):
            upd = br_by_cd.get(str(row.get("cd_mun", "")))
            if upd:
                row.update(upd)
        sp_explorer_path.write_text(
            json.dumps(sp_payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    return {
        "total": len(cd_muns),
        "crescimento": sum(1 for v in cols["crescimento_2010_2022_pct"] if v is not None),
        "idade": sum(1 for v in cols["idade_mediana"] if v is not None),
        "alfabetizacao": sum(1 for v in cols["alfabetizacao_pct"] if v is not None),
        "ciencia_tec_non_null": sum(
            1 for v in cols.get("ciencia_tec_pc", []) if v is not None
        ),
    }
