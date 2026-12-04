from __future__ import annotations

import csv
import json
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from pipeline.sources._common import (
    MANIFEST_PATH,
    ArtifactSync,
    Fetcher,
    ensure_raw_artifact,
    read_manifest,
    write_manifest,
)
from pipeline.types import CdMun, parse_cd_mun

PRODES_YEAR = 2024
PRODES_FILENAME = "prodes_municipios.csv"
PRODES_URL = "https://terrabrasilis.dpi.inpe.br/downloads/"
PRODES_COVERED_BIOMES: frozenset[str] = frozenset({"amazonia", "amazonia_legal", "cerrado"})


@dataclass(frozen=True, slots=True)
class MunicipioProdes:
    cd_mun: CdMun
    bioma: str | None
    desmat_acumulado_km2: float | None
    incremento_anual_km2: float | None
    fora_cobertura: bool
    ano_ref: int


def _norm(text: object) -> str:
    raw = str(text or "").strip().lower()
    decomposed = unicodedata.normalize("NFKD", raw)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def _parse_optional_float(raw: object) -> float | None:
    if raw is None:
        return None
    s = str(raw).strip()
    if not s or s.lower() in {"-", "na", "n/a", "null", "fora", "fora da cobertura"}:
        return None
    s = s.replace(",", ".")
    try:
        val = float(s)
    except ValueError:
        return None
    return val if val >= 0.0 else None


def load_prodes_from_file(path: Path) -> dict[CdMun, MunicipioProdes]:
    suffix = path.suffix.lower()
    rows: list[dict[str, object]] = []
    if suffix == ".json":
        raw = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(raw, list):
            rows = [r for r in raw if isinstance(r, dict)]
    elif suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            rows = [{str(k): v for k, v in row.items() if k is not None} for row in reader]
    else:
        raise ValueError(f"Formato PRODES não suportado: {path.suffix}")

    if not rows:
        raise ValueError(f"Arquivo PRODES vazio: {path}")

    records: dict[CdMun, MunicipioProdes] = {}
    for row in rows:
        norm_row = {_norm(k): v for k, v in row.items()}
        raw_mun = (
            norm_row.get("cd_mun")
            or norm_row.get("geocodigo")
            or norm_row.get("codigo_ibge")
            or norm_row.get("cod_ibge")
        )
        if raw_mun is None or not str(raw_mun).strip():
            continue
        cd_mun = parse_cd_mun(raw_mun)
        raw_biome = _norm(norm_row.get("bioma") or norm_row.get("biome") or "")
        biome_key = raw_biome.replace(" ", "_") if raw_biome else None
        covered = biome_key in PRODES_COVERED_BIOMES

        acum = _parse_optional_float(
            norm_row.get("desmat_acumulado_km2") or norm_row.get("acumulado_km2")
        )
        inc = _parse_optional_float(
            norm_row.get("incremento_km2")
            or norm_row.get("incremento_anual_km2")
            or norm_row.get("incremento")
        )
        ano_raw = str(norm_row.get("ano") or PRODES_YEAR).strip()
        ano_int = int(ano_raw) if ano_raw.isdigit() else PRODES_YEAR

        fora = (not covered) or (acum is None and inc is None)
        records[cd_mun] = MunicipioProdes(
            cd_mun=cd_mun,
            bioma=biome_key,
            desmat_acumulado_km2=None if fora else acum,
            incremento_anual_km2=None if fora else inc,
            fora_cobertura=fora,
            ano_ref=ano_int,
        )

    if not records:
        raise ValueError(f"Nenhum registro PRODES válido em {path}")
    return records


def ensure_inpe_prodes_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path | None = None,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioProdes]]:
    resolved_manifest = manifest_path if manifest_path is not None else MANIFEST_PATH
    sync = ensure_raw_artifact(
        source_id="inpe_prodes",
        filename=PRODES_FILENAME,
        url=PRODES_URL,
        raw_root=raw_root,
        manifest_path=resolved_manifest,
        fetcher=fetcher,
    )
    records = load_prodes_from_file(sync.path)
    sources = read_manifest(resolved_manifest)
    sources[sync.source_key] = {
        "ano_ref": PRODES_YEAR,
        "feature_count": len(records),
        "fetched_at": sync.fetched_at,
        "sha256": sync.sha256,
        "url": sync.url,
    }
    write_manifest(resolved_manifest, sources)
    return sync, records


_PRODES_BIOMES = (
    "prodes_amazon",
    "prodes_cerrado",
    "prodes_caatinga",
    "prodes_mata_atlantica",
    "prodes_pampa",
    "prodes_pantanal",
)


def _quantile_breaks(values: list[float]) -> list[float]:
    if not values:
        return [0.0, 0.0, 0.0, 0.0]
    s = sorted(values)
    n = len(s)
    min_val = s[0]
    min_count = sum(1 for v in s if v <= min_val)
    if min_count / n > 0.2:
        non_min = [v for v in s if v > min_val]
        if not non_min:
            return [round(min_val, 2)] * 4
        m = len(non_min)
        return [
            round(min_val, 2),
            round(non_min[min(m - 1, int(0.25 * (m - 1)))], 2),
            round(non_min[min(m - 1, int(0.50 * (m - 1)))], 2),
            round(non_min[min(m - 1, int(0.75 * (m - 1)))], 2),
        ]
    return [round(s[min(n - 1, int(q * (n - 1)))], 2) for q in (0.2, 0.4, 0.6, 0.8)]


def load_prodes_municipal(prodes_dir: Path) -> dict[str, float]:
    """Lê os JSONs do TerraBrasilis PRODES e agrega incremento recente (km²) por cd_mun."""
    totals: dict[str, float] = {}
    for biome in _PRODES_BIOMES:
        data_path = prodes_dir / f"{biome}_data.json"
        loi_path = prodes_dir / f"{biome}_loinames.json"
        if not data_path.is_file() or not loi_path.is_file():
            continue
        loi_payload = json.loads(loi_path.read_text(encoding="utf-8"))
        gid_to_cd: dict[int, str] = {}
        for loi in loi_payload.get("lois", []):
            if loi.get("name") == "mun":
                for item in loi.get("loinames", []):
                    cod = item.get("codibge")
                    gid = item.get("gid")
                    if cod is not None and gid is not None:
                        cd = str(cod).strip().zfill(7)
                        if len(cd) == 7 and cd.isdigit():
                            gid_to_cd[int(gid)] = cd

        data_payload = json.loads(data_path.read_text(encoding="utf-8"))
        periods = data_payload.get("periods", [])
        if not periods:
            continue
        latest = max(periods, key=lambda p: int(p.get("endDate", {}).get("year", 0)))
        for feat in latest.get("features", []):
            if feat.get("loi") != 2:
                continue
            gid = feat.get("loiname")
            if gid is None or int(gid) not in gid_to_cd:
                continue
            cd = gid_to_cd[int(gid)]
            area = sum(float(a.get("area", 0.0)) for a in feat.get("areas", []))
            if area > 0.0:
                totals[cd] = totals.get(cd, 0.0) + area

    return {cd: round(val, 2) for cd, val in totals.items()}


def enrich_prodes_desmatamento(
    prodes_dir: Path,
    explorer_path: Path,
    sp_explorer_path: Path,
    br_res3_path: Path,
    lenses_index_path: Path,
    sources_path: Path = Path("web/public/data/sources.json"),
    manifest_path: Path = MANIFEST_PATH,
    processed_dir: Path = Path("data/processed"),
) -> dict[str, int]:
    """Popula desmatamento_prodes_km2 no explorer, H3 res 3, catálogo e manifesto."""
    import hashlib
    from datetime import UTC, datetime

    import h3
    import pyarrow.parquet as pq

    _ = sp_explorer_path
    prodes_by_cd = load_prodes_municipal(prodes_dir)
    if not prodes_by_cd:
        raise ValueError(f"Nenhum dado PRODES municipal lido em {prodes_dir}")

    exp = json.loads(explorer_path.read_text(encoding="utf-8"))
    cols = exp["cols"]
    cds: list[str] = cols["cd_mun"]
    cols["desmatamento_prodes_km2"] = [round(prodes_by_cd.get(str(cd), 0.0), 2) for cd in cds]
    explorer_path.write_text(
        json.dumps(exp, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    res3_acc: dict[str, float] = {}
    for w_path in sorted(processed_dir.glob("*_dasymetric_weights.parquet")):
        table = pq.read_table(w_path, columns=["cd_mun", "h3", "weight"])
        for row in table.to_pylist():
            cd = str(row["cd_mun"])
            w = float(row["weight"])
            if w <= 0.0 or cd not in prodes_by_cd:
                continue
            parent3 = str(h3.cell_to_parent(str(row["h3"]), 3))
            res3_acc[parent3] = res3_acc.get(parent3, 0.0) + prodes_by_cd[cd] * w

    br = json.loads(br_res3_path.read_text(encoding="utf-8"))
    res3_cells: list[str] = br["h3"]
    vals = [round(res3_acc.get(c, 0.0), 2) for c in res3_cells]
    br["lenses"]["desmatamento"] = {
        "id": "desmatamento",
        "values": vals,
        "breaks": _quantile_breaks(vals),
    }
    br_res3_path.write_text(
        json.dumps(br, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    idx_payload = json.loads(lenses_index_path.read_text(encoding="utf-8"))
    existing = {item["id"] for item in idx_payload["lenses"]}
    if "desmatamento" not in existing:
        idx_payload["lenses"].append(
            {
                "id": "desmatamento",
                "civ_name": "Desmatamento",
                "br_name": "Desmatamento PRODES (INPE)",
                "source_id": "inpe_prodes",
                "source_label": "INPE · PRODES (TerraBrasilis)",
                "ano_ref": 2025,
                "kind": "sum",
                "unit": "km²",
                "scale": "quantile",
                "palette": "unrest",
                "note": (
                    "Incremento anual mais recente de supressão de vegetação nativa "
                    "por município nos 6 biomas (INPE PRODES, km²)."
                ),
                "available": True,
            }
        )
        lenses_index_path.write_text(
            json.dumps(idx_payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    _ = sources_path

    manifest = read_manifest(manifest_path)
    sample_file = prodes_dir / "prodes_amazon_data.json"
    if sample_file.is_file():
        manifest["inpe_prodes/prodes_biomes_json"] = {
            "url": "https://terrabrasilis.dpi.inpe.br/app/prodes/dashboard/deforestation/files/data/prodes_amazon.json",
            "orgao": "INPE · TerraBrasilis (PRODES)",
            "ano_ref": 2025,
            "cobertura": "BR",
            "licenca": "Dados Abertos Gov.br",
            "descricao": "Incremento anual PRODES por município nos 6 biomas (km²)",
            "sha256": hashlib.sha256(sample_file.read_bytes()).hexdigest(),
            "fetched_at": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        }
        write_manifest(manifest_path, manifest)

    return {"muns_with_deforestation": len(prodes_by_cd), "total_muns": len(cds)}
