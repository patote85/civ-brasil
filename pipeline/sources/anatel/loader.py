from __future__ import annotations

import csv
import io
import math
import zipfile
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

ANATEL_FILENAME = "meu_municipio.zip"
ANATEL_URL = (
    "https://www.anatel.gov.br/dadosabertos/paineis_de_dados/meu_municipio/meu_municipio.zip"
)
ANATEL_ACESSOS_MEMBER = "Meu_Municipio_Acessos.csv"


@dataclass(frozen=True, slots=True)
class MunicipioAnatel:
    cd_mun: CdMun
    banda_larga_acessos: int
    banda_larga_densidade: float
    ano_ref: int
    mes_ref: int


def _parse_pt_float(raw: object) -> float | None:
    if raw is None:
        return None
    s = str(raw).strip().replace(",", ".")
    if not s:
        return None
    try:
        val = float(s)
    except ValueError:
        return None
    if not math.isfinite(val) or val < 0.0:
        return None
    return val


def _parse_acessos_stream(stream: io.TextIOBase) -> dict[CdMun, MunicipioAnatel]:
    reader = csv.DictReader(stream, delimiter=";")
    best_by_mun: dict[CdMun, tuple[tuple[int, int], int, float]] = {}

    for row in reader:
        servico = str(row.get("Serviço") or row.get("Servico") or "").strip()
        if servico != "Banda Larga Fixa":
            continue
        raw_cd = str(row.get("Código IBGE") or row.get("Codigo IBGE") or "").strip()
        if len(raw_cd) != 7 or not raw_cd.isdigit():
            continue
        ano_s = str(row.get("Ano") or "").strip()
        mes_s = str(row.get("Mês") or row.get("Mes") or "").strip()
        if not (ano_s.isdigit() and mes_s.isdigit()):
            continue
        ym = (int(ano_s), int(mes_s))

        acessos_raw = str(row.get("Acessos") or "").strip()
        dens_val = _parse_pt_float(row.get("Densidade"))
        if dens_val is None:
            continue
        try:
            acessos_int = int(float(acessos_raw.replace(",", "."))) if acessos_raw else 0
        except ValueError:
            continue
        if acessos_int < 0:
            continue

        cd_mun = parse_cd_mun(raw_cd)
        prev = best_by_mun.get(cd_mun)
        if prev is None or ym > prev[0]:
            best_by_mun[cd_mun] = (ym, acessos_int, round(dens_val, 2))

    if not best_by_mun:
        raise ValueError("Nenhum registro de Banda Larga Fixa encontrado na base da ANATEL")

    return {
        cd: MunicipioAnatel(
            cd_mun=cd,
            banda_larga_acessos=acessos,
            banda_larga_densidade=dens,
            ano_ref=ym[0],
            mes_ref=ym[1],
        )
        for cd, (ym, acessos, dens) in sorted(best_by_mun.items())
    }


def load_anatel_from_file(path: Path) -> dict[CdMun, MunicipioAnatel]:
    suffix = path.suffix.lower()
    if suffix == ".zip":
        with zipfile.ZipFile(path, "r") as zf:
            target = next(
                (name for name in zf.namelist() if name.endswith(ANATEL_ACESSOS_MEMBER)),
                None,
            )
            if target is None:
                raise ValueError(f"{ANATEL_ACESSOS_MEMBER} não encontrado em {path}")
            with zf.open(target, "r") as raw_f:
                text_stream = io.TextIOWrapper(raw_f, encoding="utf-8-sig", newline="")
                return _parse_acessos_stream(text_stream)
    if suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            return _parse_acessos_stream(f)
    raise ValueError(f"Formato ANATEL não suportado: {path.suffix}")


def ensure_anatel_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path = MANIFEST_PATH,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, dict[CdMun, MunicipioAnatel]]:
    sync = ensure_raw_artifact(
        source_id="anatel",
        filename=ANATEL_FILENAME,
        url=ANATEL_URL,
        raw_root=raw_root,
        manifest_path=manifest_path,
        fetcher=fetcher,
    )
    records = load_anatel_from_file(sync.path)
    import hashlib
    from datetime import UTC, datetime

    manifest = read_manifest(manifest_path)
    entry = manifest.setdefault(f"anatel/{ANATEL_FILENAME}", {})
    entry["url"] = ANATEL_URL
    entry["orgao"] = "ANATEL · Dados Abertos (Meu Município)"
    entry["ano_ref"] = 2025
    entry["cobertura"] = "BR"
    entry["licenca"] = "Dados Abertos Gov.br"
    entry["descricao"] = "Acessos e densidade de Banda Larga Fixa por município"
    if not entry.get("sha256"):
        entry["sha256"] = hashlib.sha256(sync.path.read_bytes()).hexdigest()
    if not entry.get("fetched_at"):
        entry["fetched_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    write_manifest(manifest_path, manifest)
    return sync, records
