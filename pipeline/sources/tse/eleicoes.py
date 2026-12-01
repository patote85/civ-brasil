from __future__ import annotations

import csv
import hashlib
import io
import json
import sys
import unicodedata
import zipfile
from collections import defaultdict
from collections.abc import Iterable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

TSE_2024_URL = (
    "https://cdn.tse.jus.br/estatistica/sead/odsele/votacao_candidato_munzona/"
    "votacao_candidato_munzona_2024.zip"
)
TSE_2026_URL = (
    "https://cdn.tse.jus.br/estatistica/sead/odsele/votacao_candidato_munzona/"
    "votacao_candidato_munzona_2026.zip"
)

CARGO_PRESIDENTE = "1"
CARGO_GOVERNADOR = "3"
CARGO_PREFEITO = "11"

TSE_NAME_TO_IBGE: dict[tuple[str, str], str] = {
    ("BA", "CAMACA"): "2905602",
    ("GO", "BOM JESUS"): "5203500",
    ("MA", "GOVERNADOR EDISON LOBAO"): "2104552",
    ("MG", "BARAO DE MONTE ALTO"): "3105509",
    ("MG", "DONA EUSEBIA"): "3122900",
    ("MG", "SAO THOME DAS LETRAS"): "3165206",
    ("MT", "SANTO ANTONIO DO LEVERGER"): "5107800",
    ("PA", "ELDORADO DOS CARAJAS"): "1502954",
    ("PR", "MUNHOZ DE MELLO"): "4116307",
    ("RN", "BOA SAUDE"): "2405306",
    ("RO", "ALVORADA DO OESTE"): "1100346",
    ("RO", "ESPIGAO DO OESTE"): "1100098",
    ("RR", "SAO LUIZ"): "1400605",
    ("SE", "AMPARO DE SAO FRANCISCO"): "2800100",
    ("SP", "SAO LUIS DO PARAITINGA"): "3550001",
}

_LOWER_PARTICLES = {"da", "das", "de", "do", "dos", "e"}
_UPPER_ACRONYMS = {"dr", "dr.", "dra", "dra.", "sr", "sr.", "sra", "sra."}


def normalize_mun_name(name: str) -> str:
    cleaned = unicodedata.normalize("NFKD", name.upper().strip())
    stripped = "".join(ch for ch in cleaned if not unicodedata.combining(ch))
    for sep in ("-", "'", "`", ".", ","):
        stripped = stripped.replace(sep, " ")
    return " ".join(stripped.split())


def format_candidate_name(raw_name: str) -> str:
    tokens = raw_name.strip().split()
    if not tokens:
        return ""
    formatted: list[str] = []
    for idx, token in enumerate(tokens):
        low = token.lower()
        if idx > 0 and low in _LOWER_PARTICLES:
            formatted.append(low)
        elif low in _UPPER_ACRONYMS:
            formatted.append(low.capitalize())
        elif len(token) <= 2 and token.isalpha() and token.upper() in {"II", "III", "IV", "JR"}:
            formatted.append(token.upper())
        elif "-" in token:
            parts = token.split("-")
            formatted.append("-".join(p.capitalize() if p else "" for p in parts))
        else:
            formatted.append(low.capitalize())
    return " ".join(formatted)


def build_ibge_lookup(explorer_br_path: Path) -> tuple[dict[tuple[str, str], str], dict[str, str]]:
    payload = json.loads(explorer_br_path.read_text(encoding="utf-8"))
    cols = payload["cols"]
    lookup: dict[tuple[str, str], str] = {}
    cd_to_uf: dict[str, str] = {}
    for cd_mun, uf, nome in zip(cols["cd_mun"], cols["uf"], cols["nome"], strict=True):
        cd = str(cd_mun)
        uf_s = str(uf)
        lookup[(uf_s, normalize_mun_name(str(nome)))] = cd
        cd_to_uf[cd] = uf_s
    return lookup, cd_to_uf


def resolve_tse_cd_mun(
    uf: str,
    nm_municipio: str,
    ibge_lookup: dict[tuple[str, str], str],
) -> str | None:
    if uf == "ZZ":
        return None
    key = (uf.upper().strip(), normalize_mun_name(nm_municipio))
    return ibge_lookup.get(key) or TSE_NAME_TO_IBGE.get(key)


def aggregate_tse_rows(
    rows: Iterable[dict[str, str]],
    *,
    cargo_code: str,
    ibge_lookup: dict[tuple[str, str], str],
) -> tuple[dict[str, dict[int, dict[str, int]]], dict[str, tuple[str, str]]]:
    """Aggregate valid nominal votes per (cd_mun, turno, sq_candidato)."""
    votes: dict[str, dict[int, dict[str, int]]] = defaultdict(
        lambda: defaultdict(lambda: defaultdict(int))
    )
    cand_meta: dict[str, tuple[str, str]] = {}

    for row in rows:
        if row.get("CD_CARGO") != cargo_code:
            continue
        uf = row.get("SG_UF", "")
        cd_mun = resolve_tse_cd_mun(uf, row.get("NM_MUNICIPIO", ""), ibge_lookup)
        if cd_mun is None:
            continue
        raw_votes = row.get("QT_VOTOS_NOMINAIS_VALIDOS", "0")
        try:
            v = int(raw_votes)
        except ValueError:
            continue
        if v <= 0:
            continue
        try:
            turno = int(row.get("NR_TURNO", "1"))
        except ValueError:
            continue
        sq = row.get("SQ_CANDIDATO", "").strip()
        if not sq:
            continue
        if sq not in cand_meta:
            raw_urna = row.get("NM_URNA_CANDIDATO") or row.get("NM_CANDIDATO") or ""
            partido = (row.get("SG_PARTIDO") or "").strip().upper()
            cand_meta[sq] = (format_candidate_name(raw_urna), partido)
        votes[cd_mun][turno][sq] += v

    return votes, cand_meta


def select_final_top3(
    votes_by_turno: dict[int, dict[str, int]],
    cand_meta: dict[str, tuple[str, str]],
    *,
    force_turno: int | None = None,
) -> dict[str, Any] | None:
    if not votes_by_turno:
        return None
    if force_turno is not None and force_turno in votes_by_turno:
        turno = force_turno
    elif 2 in votes_by_turno and sum(votes_by_turno[2].values()) > 0:
        turno = 2
    else:
        turno = 1 if 1 in votes_by_turno else max(votes_by_turno)

    turno_votes = votes_by_turno.get(turno, {})
    total_valid = sum(turno_votes.values())
    if total_valid <= 0:
        return None

    ranked = sorted(
        (
            (v, cand_meta[sq][0], cand_meta[sq][1])
            for sq, v in turno_votes.items()
            if sq in cand_meta and v > 0
        ),
        key=lambda item: (-item[0], item[1], item[2]),
    )
    top3 = [
        [name, party, round(v * 100.0 / total_valid, 2)]
        for v, name, party in ranked[:3]
    ]
    return {"t": turno, "c": top3}


def _iter_zip_csv_rows(zip_path: Path, member_names: list[str]) -> Iterable[dict[str, str]]:
    with zipfile.ZipFile(zip_path) as zf:
        for name in member_names:
            with zf.open(name) as fh:
                wrapper = io.TextIOWrapper(fh, encoding="latin1", newline="")
                reader = csv.DictReader(wrapper, delimiter=";")
                yield from reader


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def build_tse_eleicoes(
    zip_2024: Path,
    zip_2026: Path,
    explorer_br_path: Path,
    out_json: Path,
) -> dict[str, Any]:
    ibge_lookup, cd_to_uf = build_ibge_lookup(explorer_br_path)

    with zipfile.ZipFile(zip_2026) as z26:
        z26_files = sorted(z26.namelist())
    pres_members = [f for f in z26_files if f.endswith("_BR.csv")]
    gov_members = [
        f
        for f in z26_files
        if f.endswith(".csv") and not f.endswith("_BR.csv") and not f.endswith("_BRASIL.csv")
    ]

    with zipfile.ZipFile(zip_2024) as z24:
        z24_files = sorted(z24.namelist())
    pref_members = [
        f
        for f in z24_files
        if f.endswith(".csv") and not f.endswith("_BRASIL.csv")
    ]

    pres_votes, pres_meta = aggregate_tse_rows(
        _iter_zip_csv_rows(zip_2026, pres_members),
        cargo_code=CARGO_PRESIDENTE,
        ibge_lookup=ibge_lookup,
    )
    gov_votes, gov_meta = aggregate_tse_rows(
        _iter_zip_csv_rows(zip_2026, gov_members),
        cargo_code=CARGO_GOVERNADOR,
        ibge_lookup=ibge_lookup,
    )
    pref_votes, pref_meta = aggregate_tse_rows(
        _iter_zip_csv_rows(zip_2024, pref_members),
        cargo_code=CARGO_PREFEITO,
        ibge_lookup=ibge_lookup,
    )

    pres_has_t2 = any(2 in d and sum(d[2].values()) > 0 for d in pres_votes.values())
    pres_force_turno = 2 if pres_has_t2 else 1

    uf_gov_t2: dict[str, bool] = defaultdict(bool)
    for cd_mun, by_t in gov_votes.items():
        uf = cd_to_uf.get(cd_mun, "")
        if uf and 2 in by_t and sum(by_t[2].values()) > 0:
            uf_gov_t2[uf] = True

    municipalities: dict[str, dict[str, Any]] = {}
    for cd_mun in sorted(cd_to_uf):
        entry: dict[str, Any] = {}
        pf = select_final_top3(pref_votes.get(cd_mun, {}), pref_meta)
        if pf is not None:
            entry["pf"] = pf
        uf = cd_to_uf[cd_mun]
        gv = select_final_top3(
            gov_votes.get(cd_mun, {}),
            gov_meta,
            force_turno=2 if uf_gov_t2.get(uf) else 1,
        )
        if gv is not None:
            entry["gv"] = gv
        pr = select_final_top3(
            pres_votes.get(cd_mun, {}),
            pres_meta,
            force_turno=pres_force_turno,
        )
        if pr is not None:
            entry["pr"] = pr
        if entry:
            municipalities[cd_mun] = entry

    payload: dict[str, Any] = {
        "fonte": "TSE — Repositório de Dados Eleitorais (2024/2026)",
        "anos": {"pf": 2024, "gv": 2026, "pr": 2026},
        "mun_count": len(municipalities),
        "m": municipalities,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    return payload


def update_manifest_and_sources(
    zip_2024: Path,
    zip_2026: Path,
    manifest_path: Path,
    sources_paths: Iterable[Path],
) -> None:
    now_iso = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    sha_2024 = _sha256_file(zip_2024)
    sha_2026 = _sha256_file(zip_2026)

    new_manifest_entries: dict[str, dict[str, Any]] = {
        "tse/votacao_candidato_munzona_2024.zip": {
            "ano_ref": 2024,
            "cobertura": "BR",
            "descricao": (
                "Votação nominal por município e zona — Eleições Municipais 2024 "
                "(Prefeito, 1º e 2º turnos)"
            ),
            "fetched_at": now_iso,
            "licenca": "Dados Abertos TSE",
            "orgao": "TSE",
            "sha256": sha_2024,
            "url": TSE_2024_URL,
        },
        "tse/votacao_candidato_munzona_2026.zip": {
            "ano_ref": 2026,
            "cobertura": "BR",
            "descricao": (
                "Votação nominal por município e zona — Eleições Gerais 2026 "
                "(Governador e Presidente, 1º e 2º turnos)"
            ),
            "fetched_at": now_iso,
            "licenca": "Dados Abertos TSE",
            "orgao": "TSE",
            "sha256": sha_2026,
            "url": TSE_2026_URL,
        },
    }

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest_sources = manifest.setdefault("sources", {})
    manifest_sources.update(new_manifest_entries)
    manifest["sources"] = dict(sorted(manifest_sources.items()))
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    pub_entries = [
        {
            "key": key,
            "orgao": meta["orgao"],
            "licenca": meta["licenca"],
            "url": meta["url"],
            "ano_ref": meta["ano_ref"],
            "cobertura": meta["cobertura"],
            "fetched_at": meta["fetched_at"],
            "sha256": meta["sha256"],
        }
        for key, meta in sorted(new_manifest_entries.items())
    ]

    for sources_path in sources_paths:
        if not sources_path.is_file():
            continue
        sources = json.loads(sources_path.read_text(encoding="utf-8"))
        entries = sources.get("sources")
        if not isinstance(entries, list):
            continue
        by_key = {e.get("key"): idx for idx, e in enumerate(entries) if isinstance(e, dict)}
        for item in pub_entries:
            if item["key"] in by_key:
                entries[by_key[item["key"]]] = item
            else:
                entries.append(item)
        entries.sort(key=lambda e: str(e.get("key", "")))
        sources_path.write_text(
            json.dumps(sources, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )


def main() -> None:
    if len(sys.argv) < 3:
        print(
            "Usage: python -m pipeline.sources.tse.eleicoes <zip_2024> <zip_2026>",
            file=sys.stderr,
        )
        sys.exit(2)
    zip_2024 = Path(sys.argv[1])
    zip_2026 = Path(sys.argv[2])
    out_json = Path("web/public/data/br/eleicoes_tse.json")
    payload = build_tse_eleicoes(
        zip_2024=zip_2024,
        zip_2026=zip_2026,
        explorer_br_path=Path("web/public/data/br/explorer_br.json"),
        out_json=out_json,
    )
    update_manifest_and_sources(
        zip_2024=zip_2024,
        zip_2026=zip_2026,
        manifest_path=Path("data/manifest.json"),
        sources_paths=[
            Path("web/public/data/sources.json"),
            Path("web/public/data/sp/sources.json"),
        ],
    )
    pf_count = sum(1 for v in payload["m"].values() if "pf" in v)
    gv_count = sum(1 for v in payload["m"].values() if "gv" in v)
    pr_count = sum(1 for v in payload["m"].values() if "pr" in v)
    print(
        f"Generated {out_json} ({out_json.stat().st_size:,} B): "
        f"{payload['mun_count']} muns (pf={pf_count}, gv={gv_count}, pr={pr_count})"
    )


if __name__ == "__main__":
    main()
