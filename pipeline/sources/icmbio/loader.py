from __future__ import annotations

import csv
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from openpyxl import load_workbook

from pipeline.sources._common import (
    MANIFEST_PATH,
    ArtifactSync,
    Fetcher,
    ensure_raw_artifact,
    read_manifest,
    write_manifest,
)
from pipeline.types import CdMun, parse_cd_mun

ICMBIO_YEAR = 2024
ICMBIO_FILENAME = "icmbio_visitacao.xlsx"
ICMBIO_URL = "https://dados.gov.br/dados/conjuntos-dados/visitacao-em-unidades-de-conservacao-federais"


@dataclass(frozen=True, slots=True)
class UcVisitacao:
    id_uc: str
    nome: str
    uf: str
    cd_muns: tuple[CdMun, ...]
    categoria: str
    visitas: int | None
    nao_monitorado: bool
    lat: float | None
    lon: float | None
    ano_ref: int


def _norm(text: object) -> str:
    raw = str(text or "").strip().lower()
    decomposed = unicodedata.normalize("NFKD", raw)
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def _parse_visitas(raw: object) -> tuple[int | None, bool]:
    if raw is None:
        return None, True
    s = _norm(raw)
    if not s or "nao monitorado" in s or s in {"-", "na", "n/a", "null", "sem dados"}:
        return None, True
    digits = re.sub(r"[^\d]", "", str(raw))
    if not digits:
        return None, True
    return int(digits), False


def _parse_optional_float(raw: object) -> float | None:
    if raw is None:
        return None
    s = str(raw).strip().replace(",", ".")
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _parse_cd_muns(raw: object) -> tuple[CdMun, ...]:
    if raw is None:
        return ()
    tokens = [tok.strip() for tok in re.split(r"[;,|]+", str(raw)) if tok.strip()]
    parsed: list[CdMun] = []
    for tok in tokens:
        if re.fullmatch(r"\d{7}", tok):
            parsed.append(parse_cd_mun(tok))
    return tuple(parsed)


def _iter_rows(path: Path) -> list[dict[str, object]]:
    suffix = path.suffix.lower()
    if suffix == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            return [{str(k): v for k, v in r.items() if k is not None} for r in csv.DictReader(f)]
    if suffix in {".xlsx", ".xlsm"}:
        wb = load_workbook(path, read_only=True, data_only=True)
        try:
            ws = wb.active
            if ws is None:
                raise ValueError(f"Planilha ICMBio sem aba ativa: {path}")
            rows = list(ws.iter_rows(values_only=True))
        finally:
            wb.close()
        if len(rows) < 2:
            raise ValueError(f"Planilha ICMBio vazia: {path}")
        headers = [str(h or "") for h in rows[0]]
        return [
            {headers[i]: row[i] if i < len(row) else None for i in range(len(headers))}
            for row in rows[1:]
        ]
    raise ValueError(f"Formato ICMBio não suportado: {path.suffix}")


def load_icmbio_from_file(path: Path) -> list[UcVisitacao]:
    raw_rows = _iter_rows(path)
    if not raw_rows:
        raise ValueError(f"Arquivo ICMBio vazio: {path}")

    records: list[UcVisitacao] = []
    for idx, row in enumerate(raw_rows):
        norm_row = {_norm(k): v for k, v in row.items()}
        nome = str(norm_row.get("nome") or norm_row.get("uc") or "").strip()
        if not nome:
            continue
        id_uc = str(
            norm_row.get("id_uc")
            or norm_row.get("codigo")
            or norm_row.get("cnuc")
            or f"UC{idx:04d}"
        ).strip()
        uf = str(norm_row.get("uf") or "").strip().upper()
        categoria = str(norm_row.get("categoria") or "UC").strip().upper()
        cd_muns = _parse_cd_muns(
            norm_row.get("cd_muns") or norm_row.get("cd_mun") or norm_row.get("municipios")
        )
        visitas, nao_monitorado = _parse_visitas(
            norm_row.get("visitas") or norm_row.get("visitacao")
        )
        lat = _parse_optional_float(norm_row.get("lat") or norm_row.get("latitude"))
        lon = _parse_optional_float(norm_row.get("lon") or norm_row.get("longitude"))
        ano_raw = str(norm_row.get("ano") or ICMBIO_YEAR).strip()
        ano_int = int(ano_raw) if ano_raw.isdigit() else ICMBIO_YEAR
        records.append(
            UcVisitacao(
                id_uc=id_uc,
                nome=nome,
                uf=uf,
                cd_muns=cd_muns,
                categoria=categoria,
                visitas=visitas,
                nao_monitorado=nao_monitorado,
                lat=lat,
                lon=lon,
                ano_ref=ano_int,
            )
        )

    if not records:
        raise ValueError(f"Nenhuma UC válida encontrada em {path}")
    return records


def ensure_icmbio_raw_file(
    raw_root: Path | None = None,
    manifest_path: Path | None = None,
    fetcher: Fetcher | None = None,
) -> tuple[ArtifactSync, list[UcVisitacao]]:
    resolved_manifest = manifest_path if manifest_path is not None else MANIFEST_PATH
    sync = ensure_raw_artifact(
        source_id="icmbio",
        filename=ICMBIO_FILENAME,
        url=ICMBIO_URL,
        raw_root=raw_root,
        manifest_path=resolved_manifest,
        fetcher=fetcher,
    )
    records = load_icmbio_from_file(sync.path)
    sources = read_manifest(resolved_manifest)
    sources[sync.source_key] = {
        "ano_ref": ICMBIO_YEAR,
        "feature_count": len(records),
        "fetched_at": sync.fetched_at,
        "sha256": sync.sha256,
        "url": sync.url,
    }
    write_manifest(resolved_manifest, sources)
    return sync, records
