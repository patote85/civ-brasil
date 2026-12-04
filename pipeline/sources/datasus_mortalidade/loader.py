from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass
from datetime import UTC, datetime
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

MORTALIDADE_FILENAME = "adh_mort1.json"
MORTALIDADE_URL = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='ADH_MORT1')"


@dataclass(frozen=True, slots=True)
class MunicipioMortalidade:
    cd_mun: CdMun
    mortalidade_infantil: float
    ano_ref: int


def load_mortalidade_from_file(path: Path) -> dict[CdMun, MunicipioMortalidade]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or not isinstance(raw.get("value"), list):
        raise ValueError(f"JSON DATASUS/ADH Mortalidade inválido: {path}")

    best_by_mun: dict[CdMun, tuple[str, float]] = {}
    for row in raw["value"]:
        if not isinstance(row, dict):
            continue
        if row.get("NIVNOME") != "Municípios":
            continue
        ter_code = str(row.get("TERCODIGO", "")).strip()
        if len(ter_code) != 7 or not ter_code.isdigit():
            continue
        val_raw = row.get("VALVALOR")
        if val_raw is None:
            continue
        val_f = float(val_raw)
        if not math.isfinite(val_f) or val_f < 0.0:
            continue
        date_str = str(row.get("VALDATA", "")).strip()
        if len(date_str) < 10 or not date_str[:4].isdigit():
            continue
        date_key = date_str[:10]
        cd_mun = parse_cd_mun(ter_code)
        prev = best_by_mun.get(cd_mun)
        if prev is None or date_key > prev[0]:
            best_by_mun[cd_mun] = (date_key, val_f)

    if not best_by_mun:
        raise ValueError(f"Nenhum registro municipal válido lido de {path}")

    return {
        cd: MunicipioMortalidade(
            cd_mun=cd,
            mortalidade_infantil=round(val, 2),
            ano_ref=int(date_key[:4]),
        )
        for cd, (date_key, val) in sorted(best_by_mun.items())
    }


def ensure_mortalidade_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioMortalidade]]:
    sync = ensure_raw_artifact(
        source_id="datasus_mortalidade",
        filename=MORTALIDADE_FILENAME,
        url=MORTALIDADE_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_mortalidade_from_file(sync.path)
    manifest = read_manifest(manifest_path)
    entry = manifest.setdefault(f"datasus_mortalidade/{MORTALIDADE_FILENAME}", {})
    entry["url"] = MORTALIDADE_URL
    entry["orgao"] = "DATASUS / Atlas Brasil (PNUD / IPEA)"
    entry["ano_ref"] = 2010
    entry["cobertura"] = "BR"
    entry["licenca"] = "Dados Abertos Gov.br"
    entry["descricao"] = "Taxa de mortalidade infantil até 1 ano por 1.000 nascidos vivos"
    if not entry.get("sha256"):
        entry["sha256"] = hashlib.sha256(sync.path.read_bytes()).hexdigest()
    if not entry.get("fetched_at"):
        entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return sync, records


def load_sim_sinasc_infant_mortality(
    sim_zip_path: Path,
    sinasc_zip_path: Path,
    cd_muns: list[str],
) -> dict[str, float]:
    """Calcula taxa de mortalidade infantil (<1 ano / 1.000 nascidos vivos) via SIM+SINASC."""
    import csv
    import io
    import zipfile

    deaths_by_mun6: dict[str, int] = {}
    with zipfile.ZipFile(sim_zip_path) as zf:
        csv_name = next((n for n in zf.namelist() if n.lower().endswith(".csv")), zf.namelist()[0])
        with zf.open(csv_name) as raw_f:
            reader = csv.DictReader(
                io.TextIOWrapper(raw_f, encoding="latin1", errors="replace"),
                delimiter=";",
            )
            for row in reader:
                if (row.get("TIPOBITO") or "").strip() != "2":
                    continue
                idade = (row.get("IDADE") or "").strip()
                if len(idade) != 3 or idade[0] not in ("0", "1", "2", "3"):
                    continue
                mun6 = (row.get("CODMUNRES") or "").strip()[:6]
                if len(mun6) == 6 and mun6.isdigit():
                    deaths_by_mun6[mun6] = deaths_by_mun6.get(mun6, 0) + 1

    births_by_mun6: dict[str, int] = {}
    with zipfile.ZipFile(sinasc_zip_path) as zf:
        csv_name = next((n for n in zf.namelist() if n.lower().endswith(".csv")), zf.namelist()[0])
        with zf.open(csv_name) as raw_f:
            reader = csv.DictReader(
                io.TextIOWrapper(raw_f, encoding="latin1", errors="replace"),
                delimiter=";",
            )
            for row in reader:
                mun6 = (row.get("CODMUNRES") or "").strip()[:6]
                if len(mun6) == 6 and mun6.isdigit():
                    births_by_mun6[mun6] = births_by_mun6.get(mun6, 0) + 1

    rates: dict[str, float] = {}
    for cd in cd_muns:
        mun6 = str(cd).strip()[:6]
        births = births_by_mun6.get(mun6, 0)
        if births > 0:
            deaths = deaths_by_mun6.get(mun6, 0)
            rates[str(cd)] = round((deaths / births) * 1000.0, 1)
    return rates


def enrich_sim_sinasc_mortalidade(
    sim_zip_path: Path,
    sinasc_zip_path: Path,
    explorer_path: Path,
    sp_explorer_path: Path,
    br_res3_path: Path,
    lenses_index_path: Path,
    sources_path: Path = Path("web/public/data/sources.json"),
    manifest_path: Path = MANIFEST_PATH,
    processed_dir: Path = Path("data/processed"),
) -> dict[str, int]:
    """Atualiza mortalidade_infantil com SIM+SINASC 2024 em explorer, H3 e catálogo."""
    import h3
    import pyarrow.parquet as pq

    exp = json.loads(explorer_path.read_text(encoding="utf-8"))
    cols = exp["cols"]
    cds: list[str] = [str(c) for c in cols["cd_mun"]]
    pops: list[float] = cols["pop"]
    rates = load_sim_sinasc_infant_mortality(sim_zip_path, sinasc_zip_path, cds)
    if not rates:
        raise ValueError("Nenhuma taxa SIM+SINASC calculada")

    prev_vals: list[float | None] = cols.get("mortalidade_infantil", [None] * len(cds))
    cols["mortalidade_infantil"] = [
        rates.get(cd, prev_vals[i]) for i, cd in enumerate(cds)
    ]
    explorer_path.write_text(
        json.dumps(exp, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    _ = sp_explorer_path

    pop_by_cd = {cd: max(1.0, float(pops[i] or 1.0)) for i, cd in enumerate(cds)}
    res3_num: dict[str, float] = {}
    res3_den: dict[str, float] = {}
    for w_path in sorted(processed_dir.glob("*_dasymetric_weights.parquet")):
        table = pq.read_table(w_path, columns=["cd_mun", "h3", "weight"])
        for row in table.to_pylist():
            cd = str(row["cd_mun"])
            w = float(row["weight"])
            if w <= 0.0 or cd not in rates:
                continue
            parent3 = str(h3.cell_to_parent(str(row["h3"]), 3))
            pw = pop_by_cd.get(cd, 1.0) * w
            res3_num[parent3] = res3_num.get(parent3, 0.0) + rates[cd] * pw
            res3_den[parent3] = res3_den.get(parent3, 0.0) + pw

    br = json.loads(br_res3_path.read_text(encoding="utf-8"))
    res3_cells: list[str] = br["h3"]
    out_vals = [
        round(res3_num[c] / res3_den[c], 1) if res3_den.get(c, 0.0) > 0.0 else None
        for c in res3_cells
    ]
    finite = sorted(v for v in out_vals if v is not None)
    n = len(finite)
    breaks = (
        [round(finite[min(n - 1, int(q * (n - 1)))], 2) for q in (0.2, 0.4, 0.6, 0.8)]
        if finite
        else [0.0, 0.0, 0.0, 0.0]
    )
    br["lenses"]["saude_preventiva"] = {
        "id": "saude_preventiva",
        "values": out_vals,
        "breaks": breaks,
    }
    br_res3_path.write_text(
        json.dumps(br, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    idx_payload = json.loads(lenses_index_path.read_text(encoding="utf-8"))
    for entry in idx_payload["lenses"]:
        if entry.get("id") == "saude_preventiva":
            entry["source_label"] = "DATASUS · SIM + SINASC 2024"
            entry["ano_ref"] = 2024
            entry["note"] = (
                "Taxa de mortalidade até 1 ano por 1.000 nascidos vivos "
                "(DATASUS SIM + SINASC 2024, menor é melhor)."
            )
    lenses_index_path.write_text(
        json.dumps(idx_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    _ = sources_path

    manifest = read_manifest(manifest_path)
    now_iso = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    manifest["datasus_mortalidade/DO24OPEN_csv.zip"] = {
        "url": "https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/SIM/csv/DO24OPEN_csv.zip",
        "orgao": "Ministério da Saúde · DATASUS (SIM)",
        "ano_ref": 2024,
        "cobertura": "BR",
        "licenca": "Dados Abertos Gov.br",
        "descricao": "Óbitos infantis (<1 ano) por município de residência (SIM 2024)",
        "sha256": hashlib.sha256(sim_zip_path.read_bytes()).hexdigest(),
        "fetched_at": now_iso,
    }
    manifest["datasus_mortalidade/SINASC_2024_csv.zip"] = {
        "url": "https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/SINASC/csv/SINASC_2024_csv.zip",
        "orgao": "Ministério da Saúde · DATASUS (SINASC)",
        "ano_ref": 2024,
        "cobertura": "BR",
        "licenca": "Dados Abertos Gov.br",
        "descricao": "Nascidos vivos por município de residência (SINASC 2024)",
        "sha256": hashlib.sha256(sinasc_zip_path.read_bytes()).hexdigest(),
        "fetched_at": now_iso,
    }
    write_manifest(manifest_path, manifest)

    return {"muns_sim_sinasc": len(rates)}
