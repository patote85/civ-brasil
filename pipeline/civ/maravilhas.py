from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import yaml

MaravilhaCategory = Literal["uc", "usina", "porto", "universidade"]


@dataclass(frozen=True, slots=True)
class MaravilhasRules:
    top_ucs: int
    top_usinas: int
    top_portos: int
    top_universidades: int


@dataclass(frozen=True, slots=True)
class MaravilhaCandidate:
    id_item: str
    nome: str
    categoria: MaravilhaCategory
    uf: str
    valor: float
    unidade: str
    fonte: str
    ano_ref: int
    x: float | None = None
    y: float | None = None


@dataclass(frozen=True, slots=True)
class MaravilhaRecord:
    rank: int
    id_item: str
    nome: str
    categoria: MaravilhaCategory
    uf: str
    valor: float
    unidade: str
    fonte: str
    ano_ref: int
    x: float | None = None
    y: float | None = None


def load_maravilhas_rules(path: Path) -> MaravilhasRules:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError(f"YAML inválido em {path}")
    cfg = raw.get("maravilhas_rules")
    if not isinstance(cfg, dict):
        raise ValueError(f"Seção 'maravilhas_rules' ausente em {path}")
    return MaravilhasRules(
        top_ucs=int(cfg.get("top_ucs", 30)),
        top_usinas=int(cfg.get("top_usinas", 15)),
        top_portos=int(cfg.get("top_portos", 10)),
        top_universidades=int(cfg.get("top_universidades", 15)),
    )


def build_maravilhas(
    candidates: Sequence[MaravilhaCandidate],
    rules: MaravilhasRules,
) -> list[MaravilhaRecord]:
    limits: dict[MaravilhaCategory, int] = {
        "uc": rules.top_ucs,
        "usina": rules.top_usinas,
        "porto": rules.top_portos,
        "universidade": rules.top_universidades,
    }
    selected: list[MaravilhaRecord] = []
    for cat in ("uc", "usina", "porto", "universidade"):
        cat_items = [c for c in candidates if c.categoria == cat and c.valor > 0]
        cat_items.sort(key=lambda c: (-c.valor, c.id_item, c.nome))
        for idx, item in enumerate(cat_items[: limits[cat]], start=1):
            selected.append(
                MaravilhaRecord(
                    rank=idx,
                    id_item=item.id_item,
                    nome=item.nome,
                    categoria=item.categoria,
                    uf=item.uf,
                    valor=item.valor,
                    unidade=item.unidade,
                    fonte=item.fonte,
                    ano_ref=item.ano_ref,
                    x=item.x,
                    y=item.y,
                )
            )
    return selected
