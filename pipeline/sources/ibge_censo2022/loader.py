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


def _quantile_breaks(values: list[float]) -> list[float]:
    if not values:
        return [0.0, 0.0, 0.0, 0.0]
    s = sorted(values)
    n = len(s)
    return [round(s[min(n - 1, int(q * (n - 1)))], 2) for q in (0.2, 0.4, 0.6, 0.8)]


def enrich_br_lenses_censo2022(
    br_res3_path: Path,
    lenses_index_path: Path,
    explorer_path: Path,
    processed_dir: Path = Path("data/processed"),
) -> dict[str, int]:
    """Adiciona lentes crescimento, alfabetizacao e idade_mediana ao BR e índice nacional."""
    import h3
    import pyarrow.parquet as pq

    exp = json.loads(explorer_path.read_text(encoding="utf-8"))
    cols = exp["cols"]
    br = json.loads(br_res3_path.read_text(encoding="utf-8"))
    res3_cells: list[str] = br["h3"]
    uf_dom: list[str] = br["uf_dom"]
    hex_count = len(res3_cells)
    cds: list[str] = cols["cd_mun"]
    ufs: list[str] = cols["uf"]
    pops: list[float] = cols["pop"]

    specs = [
        ("crescimento", "crescimento_2010_2022_pct", 2),
        ("alfabetizacao", "alfabetizacao_pct", 1),
        ("idade_mediana", "idade_mediana", 1),
    ]
    mun_by_cd: dict[str, tuple[float, dict[str, float | None]]] = {}
    for m_i, cd in enumerate(cds):
        pop_val = max(1.0, float(pops[m_i] or 1.0))
        metrics = {lid: cols[col_key][m_i] for lid, col_key, _ in specs}
        mun_by_cd[str(cd)] = (pop_val, metrics)

    res3_num: dict[str, dict[str, float]] = {lid: {} for lid, _, _ in specs}
    res3_den: dict[str, dict[str, float]] = {lid: {} for lid, _, _ in specs}

    for w_path in sorted(processed_dir.glob("*_dasymetric_weights.parquet")):
        table = pq.read_table(w_path, columns=["cd_mun", "h3", "weight"])
        for row in table.to_pylist():
            cd = str(row["cd_mun"])
            w = float(row["weight"])
            if w <= 0.0 or cd not in mun_by_cd:
                continue
            parent3 = str(h3.cell_to_parent(str(row["h3"]), 3))
            mun_pop, metrics = mun_by_cd[cd]
            pw = mun_pop * w
            for lid, _, _ in specs:
                v = metrics[lid]
                if v is not None:
                    res3_num[lid][parent3] = res3_num[lid].get(parent3, 0.0) + float(v) * pw
                    res3_den[lid][parent3] = res3_den[lid].get(parent3, 0.0) + pw

    lenses_dict: dict[str, Any] = br["lenses"]
    for lens_id, col_key, digits in specs:
        col_vals: list[float | None] = cols[col_key]
        uf_num: dict[str, float] = {}
        uf_den: dict[str, float] = {}
        for m_i, uf in enumerate(ufs):
            v = col_vals[m_i]
            if v is None:
                continue
            w = max(1.0, float(pops[m_i] or 1.0))
            uf_num[uf] = uf_num.get(uf, 0.0) + float(v) * w
            uf_den[uf] = uf_den.get(uf, 0.0) + w
        uf_avg = {
            uf: round(uf_num[uf] / uf_den[uf], digits)
            for uf in uf_den
            if uf_den[uf] > 0
        }
        num_map = res3_num[lens_id]
        den_map = res3_den[lens_id]
        out_vals: list[float | None] = [
            round(num_map[c] / den_map[c], digits)
            if den_map.get(c, 0.0) > 0.0
            else uf_avg.get(uf_dom[i])
            for i, c in enumerate(res3_cells)
        ]
        finite = [v for v in out_vals if v is not None]
        lenses_dict[lens_id] = {
            "id": lens_id,
            "values": out_vals,
            "breaks": _quantile_breaks(finite),
        }

    br_res3_path.write_text(
        json.dumps(br, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    idx_payload = json.loads(lenses_index_path.read_text(encoding="utf-8"))
    existing_ids = {item["id"] for item in idx_payload["lenses"]}
    new_entries = [
        {
            "id": "crescimento",
            "civ_name": "Crescimento",
            "br_name": "Crescimento Pop. 2010–22",
            "source_id": "ibge_censo",
            "source_label": "IBGE · Censo Demográfico 2022 (Agregado 4709)",
            "ano_ref": 2022,
            "kind": "rate",
            "unit": "% a.a.",
            "scale": "quantile",
            "palette": "development",
            "note": (
                "Taxa de crescimento geométrico anual da população residente "
                "entre os Censos 2010 e 2022 (% a.a.)."
            ),
            "available": True,
        },
        {
            "id": "alfabetizacao",
            "civ_name": "Alfabetização",
            "br_name": "Taxa de Alfabetização (15+)",
            "source_id": "ibge_censo",
            "source_label": "IBGE · Censo Demográfico 2022 (Agregado 9543)",
            "ano_ref": 2022,
            "kind": "rate",
            "unit": "%",
            "scale": "quantile",
            "palette": "science",
            "note": (
                "Percentual de pessoas de 15 anos ou mais de idade alfabetizadas "
                "no Censo Demográfico 2022."
            ),
            "available": True,
        },
        {
            "id": "idade_mediana",
            "civ_name": "Idade Mediana",
            "br_name": "Idade Mediana da População",
            "source_id": "ibge_censo",
            "source_label": "IBGE · Censo Demográfico 2022 (Agregado 9515)",
            "ano_ref": 2022,
            "kind": "rate",
            "unit": "anos",
            "scale": "quantile",
            "palette": "loyalty",
            "note": "Idade mediana dos moradores no Censo Demográfico 2022 (em anos).",
            "available": True,
        },
    ]
    for entry in new_entries:
        if entry["id"] not in existing_ids:
            idx_payload["lenses"].append(entry)
    lenses_index_path.write_text(
        json.dumps(idx_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    return {
        "hex_count": hex_count,
        "available_lenses": sum(
            1 for item in idx_payload["lenses"] if item.get("available") is not False
        ),
    }
