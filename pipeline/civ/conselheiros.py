from __future__ import annotations

import json
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pyarrow.parquet as pq
import yaml

from pipeline.sources._common import atomic_write_bytes

FORBIDDEN_TERMS: tuple[str, ...] = (
    "preguiçoso",
    "preguicoso",
    "inferior",
    "superioridade",
    "atrasado",
    "parasita",
    "esquerda",
    "direita",
    "petista",
    "bolsonarista",
    "comunista",
    "fascista",
    "bandido",
    "vagabundo",
    "incompetente",
)


@dataclass(frozen=True, slots=True)
class ConselheiroRule:
    id: str
    metric: str
    op: str
    fonte: str
    ano: int
    unit: str
    template: str


@dataclass(frozen=True, slots=True)
class ConselheiroSpec:
    id: str
    title: str
    rules: tuple[ConselheiroRule, ...]


def load_conselheiros_rules(path: Path) -> dict[str, ConselheiroSpec]:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("conselheiros"), dict):
        raise ValueError(f"Arquivo conselheiros.yaml inválido: {path}")

    specs: dict[str, ConselheiroSpec] = {}
    for adv_id, cfg in raw["conselheiros"].items():
        if not isinstance(cfg, dict) or not isinstance(cfg.get("rules"), list):
            raise ValueError(f"Conselheiro inválido: {adv_id}")
        parsed_rules: list[ConselheiroRule] = []
        for r in cfg["rules"]:
            parsed_rules.append(
                ConselheiroRule(
                    id=str(r["id"]),
                    metric=str(r["metric"]),
                    op=str(r["op"]),
                    fonte=str(r["fonte"]),
                    ano=int(r["ano"]),
                    unit=str(r["unit"]),
                    template=str(r["template"]),
                )
            )
        specs[str(adv_id)] = ConselheiroSpec(
            id=str(adv_id),
            title=str(cfg["title"]),
            rules=tuple(parsed_rules),
        )
    return specs


def _format_value(val: float, unit: str) -> str:
    if unit == "R$/hab":
        return f"R$ {round(val):,}".replace(",", ".")
    if unit == "%":
        return f"{val:.1f}%".replace(".", ",")
    if unit == "/100k":
        return f"{val:.1f}/100k".replace(".", ",")
    if unit == "índice":
        return f"{val:.3f}".replace(".", ",")
    if unit == "nota":
        return f"{val:.1f}".replace(".", ",")
    if unit == "matrículas":
        n = int(round(val))
        return f"{n:,} {'matrícula' if n == 1 else 'matrículas'}".replace(",", ".")
    return f"{val:.1f}".replace(".", ",")


def _metric_value(row: dict[str, Any], metric: str) -> float | None:
    if metric == "pib_pc":
        pop = float(row.get("pop_2022") or 0)
        pib_mil = row.get("pib_mil_2021")
        if pop <= 0 or pib_mil is None:
            return None
        return (float(pib_mil) * 1000.0) / pop
    raw = row.get(metric)
    if raw is None:
        return None
    return float(raw)


def _rule_matches(val: float, uf_avg: float, op: str) -> bool:
    if op == "gte_uf_avg":
        return val >= uf_avg
    if op == "lt_uf_avg":
        return val < uf_avg
    if op == "gt_zero":
        return val > 0.0
    if op == "gte_zero":
        return val >= 0.0
    if op == "eq_zero":
        return abs(val) < 1e-9
    return False


def generate_conselheiros_records(
    rows: Sequence[dict[str, Any]],
    specs: dict[str, ConselheiroSpec],
) -> dict[str, list[dict[str, Any]]]:
    uf_metric_vals: dict[tuple[str, str], list[float]] = defaultdict(list)
    all_metrics = {r.metric for spec in specs.values() for r in spec.rules}

    for row in rows:
        uf = str(row.get("uf") or "")
        for metric in all_metrics:
            val = _metric_value(row, metric)
            if val is not None:
                uf_metric_vals[(uf, metric)].append(val)

    uf_avgs: dict[tuple[str, str], float] = {
        key: (sum(vals) / len(vals)) for key, vals in uf_metric_vals.items() if vals
    }

    result: dict[str, list[dict[str, Any]]] = {}
    ordered_rows = sorted(rows, key=lambda r: str(r["cd_mun"]))
    for row in ordered_rows:
        cd_mun = str(row["cd_mun"])
        uf = str(row.get("uf") or "")
        nome = str(row.get("nome") or cd_mun)
        msgs: list[dict[str, Any]] = []

        for adv_id in ("economia", "ciencia", "cultura", "seguranca", "territorio"):
            spec = specs.get(adv_id)
            if spec is None:
                continue
            for rule in spec.rules:
                val = _metric_value(row, rule.metric)
                if val is None:
                    continue
                uf_avg = uf_avgs.get((uf, rule.metric), val)
                if not _rule_matches(val, uf_avg, rule.op):
                    continue
                texto = rule.template.format(
                    municipio=nome,
                    valor=_format_value(val, rule.unit),
                    media_uf=_format_value(uf_avg, rule.unit),
                    fonte=rule.fonte,
                    ano=rule.ano,
                )
                lower = texto.lower()
                for bad in FORBIDDEN_TERMS:
                    if bad in lower:
                        raise ValueError(f"Termo proibido detectado: {bad!r}")
                msgs.append({
                    "conselheiro": adv_id,
                    "titulo": spec.title,
                    "regra": rule.id,
                    "fonte": rule.fonte,
                    "ano": rule.ano,
                    "texto": texto,
                })
                break

        result[cd_mun] = msgs
    return result


def export_conselheiros_bundle(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    rules_path: Path = Path("pipeline/civ/conselheiros.yaml"),
    output_path: Path = Path("web/public/data/br/conselheiros.json"),
) -> int:
    rows = pq.read_table(indicators_path).to_pylist()
    specs = load_conselheiros_rules(rules_path)
    by_mun = generate_conselheiros_records(rows, specs)
    payload = {"count": len(by_mun), "by_mun": by_mun}
    encoded = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    atomic_write_bytes(output_path, encoded)
    return len(encoded)


def export_conselheiros_by_uf(
    indicators_path: Path = Path("data/processed/br_municipios_indicators.parquet"),
    rules_path: Path = Path("pipeline/civ/conselheiros.yaml"),
    output_dir: Path = Path("web/public/data/br/conselheiros"),
) -> dict[str, int]:
    rows = pq.read_table(indicators_path).to_pylist()
    specs = load_conselheiros_rules(rules_path)
    by_mun = generate_conselheiros_records(rows, specs)
    uf_by_mun = {str(r["cd_mun"]): str(r["uf"]).lower() for r in rows}

    grouped: dict[str, dict[str, list[dict[str, Any]]]] = defaultdict(dict)
    for cd_mun, msgs in by_mun.items():
        uf_slug = uf_by_mun.get(cd_mun, "br")
        grouped[uf_slug][cd_mun] = msgs

    output_dir.mkdir(parents=True, exist_ok=True)
    written: dict[str, int] = {}
    for uf_slug, uf_map in sorted(grouped.items()):
        payload = {"uf": uf_slug.upper(), "count": len(uf_map), "by_mun": uf_map}
        encoded = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
        out_file = output_dir / f"{uf_slug}.json"
        atomic_write_bytes(out_file, encoded)
        written[f"{uf_slug}.json"] = len(encoded)
    return written


if __name__ == "__main__":
    summary = export_conselheiros_by_uf()
    print(f"Gerados {len(summary)} arquivos por UF (max={max(summary.values())} B)")
