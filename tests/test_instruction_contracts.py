from __future__ import annotations

import inspect
import json
import re
import tomllib
from pathlib import Path
from typing import Any

import h3
import pyarrow as pa
import pyarrow.parquet as pq

import pipeline.reconcile as reconcile
from pipeline.civ.conselheiros import FORBIDDEN_TERMS
from pipeline.civ.rules import load_civ_rules
from pipeline.grid.br import H3_BR_OVERVIEW_RESOLUTION
from pipeline.grid.h3_grid import EQUAL_AREA_PROJ, H3_RESOLUTION
from pipeline.sources.ssp_sp.loader import LOW_POPULATION_THRESHOLD
from pipeline.types import H3Index

REPO = Path(__file__).resolve().parent.parent
SELF = Path(__file__).resolve()

_SKIP_PARTS = frozenset({"node_modules", "__pycache__", ".venv", "dist", "web/public", "data"})
_SKIP_SUFFIXES = frozenset({".pyc", ".parquet", ".png", ".jpg", ".zip", ".lock", ".geojson"})

_LLM_IMPORT_ROOTS = (
    "openai",
    "anthropic",
    "groq",
    "litellm",
    "langchain",
    "langchain_core",
    "cohere",
    "mistralai",
    "vertexai",
    "google.generativeai",
)
_LLM_HOSTS = (
    "api.openai.com",
    "api.anthropic.com",
    "api.groq.com",
    "generativelanguage.googleapis.com",
)
_PAID_HOSTS = (
    "api.mapbox.com",
    "maptiler",
    "neon.tech",
    "supabase.co",
)
_BANNED_DEPENDENCIES = frozenset(
    {
        "deck.gl",
        "h3-js",
        "mapbox-gl",
        "rasterio",
        "openai",
        "anthropic",
        "psycopg",
        "psycopg2",
        "asyncpg",
        "@neondatabase/serverless",
        "@supabase/supabase-js",
    }
)
_SECRET_PATTERNS = (
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bsk-[A-Za-z0-9]{20,}\b"),
    re.compile(
        r"(?i)(?:api[_-]?key|secret|token)\s*[:=]\s*['\"][A-Za-z0-9_\-]{16,}['\"]"
    ),
)
_IMPORT_RE = re.compile(r"^\s*(?:import|from)\s+([A-Za-z0-9_\.]+)", re.MULTILINE)
_NETWORK_CALL_RE = re.compile(
    r"urlopen\(|requests\.(?:get|post|put|head)|httpx\.|socket\.create_connection|"
    r"fetch\(\s*['\"]https?://(?!127\.0\.0\.1|localhost)"
)

# Standing instruction files after the prose prune. Raised only when a
# pre-registered ablation keeps a larger text set.
MAX_INSTRUCTION_BYTES = 1415


def _load_toml(path: Path) -> dict[str, Any]:
    return tomllib.loads(path.read_text(encoding="utf-8"))


def _tracked_text_files() -> list[Path]:
    roots = [
        REPO / "pipeline",
        REPO / "tests",
        REPO / "web" / "src",
        REPO / "web" / "e2e",
        REPO / "api",
        REPO / ".github",
        REPO / "docs" / "adr",
    ]
    singles = [
        REPO / "pyproject.toml",
        REPO / "Makefile",
        REPO / "vercel.json",
        REPO / "web" / "package.json",
        REPO / "web" / "vercel.json",
        REPO / "GEMINI.md",
    ]
    files: list[Path] = []
    for root in roots:
        if not root.is_dir():
            continue
        for path in sorted(root.rglob("*")):
            if not path.is_file() or path.resolve() == SELF:
                continue
            if path.suffix.lower() in _SKIP_SUFFIXES:
                continue
            if any(part in _SKIP_PARTS for part in path.parts):
                continue
            files.append(path)
    for path in singles:
        if path.is_file() and path.resolve() != SELF:
            files.append(path)
    return files


def _instruction_files() -> list[Path]:
    found: list[Path] = []
    for name in ("GEMINI.md", "AGENTS.md", "CLAUDE.md"):
        path = REPO / name
        if path.is_file():
            found.append(path)
    for folder in (
        REPO / ".cursor",
        REPO / ".agents",
        REPO / "docs" / "adr",
        REPO / "qa" / "catalog",
        REPO / "qa" / "verification",
    ):
        if not folder.is_dir():
            continue
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.suffix.lower() in {".md", ".mdc"}:
                found.append(path)
    for path in sorted(REPO.rglob("SKILL.md")):
        if ".git" in path.parts:
            continue
        found.append(path)
    return found


def test_python_version_is_pinned_to_3_13() -> None:
    project = _load_toml(REPO / "pyproject.toml")["project"]
    assert isinstance(project, dict)
    assert project["requires-python"] == ">=3.13,<3.14"


def test_h3_resolution_and_equal_area_projection_are_pinned() -> None:
    assert H3_RESOLUTION == 5
    assert H3_BR_OVERVIEW_RESOLUTION == 3
    assert EQUAL_AREA_PROJ == (
        "+proj=aea +lat_0=-32 +lon_0=-60 +lat_1=-5 +lat_2=-42 +ellps=GRS80 +units=m"
    )


def test_ci_validates_real_artifacts() -> None:
    ci_text = (REPO / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    for target in ("make check", "make web-build", "make verify", "make e2e"):
        assert target in ci_text, f"ci.yml não executa {target}"


def test_no_machine_local_npmrc() -> None:
    forbidden = re.compile("/" + "workspace/|" + "/home/" + "box/|" + "civbr-" + "dados")
    for path in (REPO / ".npmrc", REPO / "web" / ".npmrc"):
        if not path.is_file():
            continue
        offenders = [
            f"{path.relative_to(REPO)}:{lineno}"
            for lineno, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1)
            if forbidden.search(line)
        ]
        assert not offenders, offenders


def test_tests_do_not_call_the_network() -> None:
    roots = [REPO / "tests", REPO / "web" / "src", REPO / "web" / "e2e"]
    offenders: list[str] = []
    for root in roots:
        for path in sorted(root.rglob("*")):
            if not path.is_file() or path.resolve() == SELF:
                continue
            if path.suffix.lower() not in {".py", ".ts", ".js"}:
                continue
            name = path.name
            if not (
                name.startswith("test_")
                or name.endswith(".test.ts")
                or name.endswith(".spec.ts")
                or path.parts[-2] == "tests"
            ):
                continue
            text = path.read_text(encoding="utf-8")
            for lineno, line in enumerate(text.splitlines(), start=1):
                if _NETWORK_CALL_RE.search(line):
                    offenders.append(f"{path.relative_to(REPO)}:{lineno}")
    assert not offenders, offenders


def test_full_raw_integration_skips_without_local_files() -> None:
    text = (REPO / "tests" / "test_grid_invariants.py").read_text(encoding="utf-8")
    assert "CIVBR_RAW" in text
    assert "pytest.mark.skipif" in text


def test_pipeline_and_client_do_not_call_language_models() -> None:
    offenders: list[str] = []
    for path in _tracked_text_files():
        if path.suffix.lower() not in {".py", ".ts", ".js", ".mjs"} and path.name != "package.json":
            text = path.read_text(encoding="utf-8")
            for host in _LLM_HOSTS:
                if host in text:
                    offenders.append(f"{path.relative_to(REPO)}: {host}")
            continue
        text = path.read_text(encoding="utf-8")
        for host in _LLM_HOSTS:
            if host in text:
                offenders.append(f"{path.relative_to(REPO)}: {host}")
        for match in _IMPORT_RE.finditer(text):
            imported = match.group(1)
            for root in _LLM_IMPORT_ROOTS:
                if imported == root or imported.startswith(root + "."):
                    offenders.append(f"{path.relative_to(REPO)}: import {imported}")
    assert not offenders, offenders


def test_no_paid_map_or_database_dependency() -> None:
    web_pkg = json.loads((REPO / "web" / "package.json").read_text(encoding="utf-8"))
    assert isinstance(web_pkg, dict)
    declared: set[str] = set()
    for key in ("dependencies", "devDependencies"):
        bucket = web_pkg.get(key, {})
        assert isinstance(bucket, dict)
        declared.update(str(name) for name in bucket)
    project = _load_toml(REPO / "pyproject.toml")["project"]
    assert isinstance(project, dict)
    deps = project.get("dependencies", [])
    assert isinstance(deps, list)
    for dep in deps:
        assert isinstance(dep, str)
        name = re.split(r"[<>=\[]", dep, maxsplit=1)[0].strip()
        declared.add(name)
    banned_present = sorted(declared & _BANNED_DEPENDENCIES)
    assert not banned_present, banned_present

    offenders: list[str] = []
    client_roots = [REPO / "web" / "src", REPO / "web" / "index.html", REPO / "vercel.json"]
    client_files: list[Path] = []
    for root in client_roots:
        if root.is_file():
            client_files.append(root)
        elif root.is_dir():
            client_files.extend(path for path in root.rglob("*") if path.is_file())
    for path in client_files:
        if path.suffix.lower() not in {".ts", ".js", ".html", ".json", ""}:
            continue
        text = path.read_text(encoding="utf-8")
        for host in _PAID_HOSTS:
            if host in text:
                offenders.append(f"{path.relative_to(REPO)}: {host}")
        for token in ("@deck.gl/", "mapbox-gl", "h3-js", "unpkg.com"):
            if token in text:
                offenders.append(f"{path.relative_to(REPO)}: {token}")
    assert not offenders, offenders


def test_no_secret_material_in_tracked_source() -> None:
    offenders: list[str] = []
    for path in _tracked_text_files():
        text = path.read_text(encoding="utf-8", errors="replace")
        for pattern in _SECRET_PATTERNS:
            if pattern.search(text):
                offenders.append(f"{path.relative_to(REPO)}: {pattern.pattern}")
    assert not offenders, offenders


def test_sensitive_lenses_keep_methodological_guards() -> None:
    rules = {
        rule.id: rule
        for rule in load_civ_rules(REPO / "pipeline" / "civ" / "civ_rules.yaml")
    }
    lealdade = rules["lealdade"]
    desenvolvimento = rules["desenvolvimento"]
    descontentamento = rules["descontentamento"]

    assert lealdade.kind == "rate"
    assert lealdade.ano_ref == 2024
    assert "comparecimento" in lealdade.note.lower()
    assert desenvolvimento.kind == "rate"
    assert desenvolvimento.ano_ref == 2010
    assert "2010" in desenvolvimento.note
    assert descontentamento.kind == "rate"
    assert descontentamento.source_id.startswith("ssp_")
    assert "subnotificação" in descontentamento.note
    assert "20 mil" in descontentamento.note
    assert LOW_POPULATION_THRESHOLD == 20_000

    blob = " ".join(
        rule.note.lower() for rule in (lealdade, desenvolvimento, descontentamento)
    )
    leaked = [term for term in FORBIDDEN_TERMS if term in blob]
    assert not leaked, leaked


def test_terrain_path_does_not_import_a_raster_stack() -> None:
    terreno = (REPO / "pipeline" / "reconcile" / "terreno.py").read_text(encoding="utf-8")
    lowered = terreno.lower()
    assert "rasterio" not in lowered
    assert "gdal" not in lowered
    pyproject = (REPO / "pyproject.toml").read_text(encoding="utf-8").lower()
    assert "rasterio" not in pyproject
    assert "gdal" not in pyproject


def test_public_reconcile_functions_have_tests() -> None:
    blob = "\n".join(
        path.read_text(encoding="utf-8")
        for path in sorted((REPO / "tests").glob("test_*.py"))
    )
    missing: list[str] = []
    for name in reconcile.__all__:
        obj = getattr(reconcile, name)
        if inspect.isfunction(obj) and name not in blob:
            missing.append(name)
    assert not missing, missing


def test_point_value_sums_are_conserved_and_deterministic() -> None:
    cell_a = H3Index(h3.latlng_to_cell(-23.55, -46.63, 5))
    cell_b = H3Index(h3.latlng_to_cell(-22.90, -47.06, 5))
    cell_empty = H3Index(h3.latlng_to_cell(0.0, 0.0, 5))
    points = [
        reconcile.AssignedPoint(
            "usina", "a", "UHE", 10.0, "MW", cell_a, -23.55, -46.63, "3550308"
        ),
        reconcile.AssignedPoint(
            "usina", "b", "UHE", 2.5, "MW", cell_a, -23.55, -46.63, "3550308"
        ),
        reconcile.AssignedPoint(
            "porto", "c", "porto", 1.0, "n", cell_b, -22.90, -47.06, "3509502"
        ),
    ]
    ordered = [cell_a, cell_b, cell_empty]
    first = reconcile.sum_point_values_by_hex(points, ordered)
    second = reconcile.sum_point_values_by_hex(points, ordered)
    assert first == second
    assert first[cell_a] == 12.5
    assert first[cell_b] == 1.0
    assert first[cell_empty] == 0.0


def test_parquet_write_replaces_file_without_leaving_temps(tmp_path: Path) -> None:
    table = pa.table({"cd_mun": ["3550308"], "frac": [1.0]})
    dest = tmp_path / "nested" / "out.parquet"
    reconcile.write_parquet_atomic(table, dest)
    loaded = pq.read_table(dest)
    assert loaded.column("cd_mun").to_pylist() == ["3550308"]
    assert loaded.column("frac").to_pylist() == [1.0]
    assert list(dest.parent.glob("*.tmp")) == []


def test_standing_instructions_stay_inside_byte_budget() -> None:
    files = _instruction_files()
    total = sum(path.stat().st_size for path in files)
    assert total <= MAX_INSTRUCTION_BYTES, f"{total} bytes em {[p.name for p in files]}"
    inventory_path = REPO / "qa" / "instruction_inventory.json"
    inventory = json.loads(inventory_path.read_text(encoding="utf-8"))
    assert isinstance(inventory, dict)
    recorded = inventory["files"]
    assert isinstance(recorded, list)
    for entry in recorded:
        assert isinstance(entry, dict)
        rel = str(entry["path"])
        expected = entry["bytes_after"]
        assert isinstance(expected, int)
        path = REPO / rel
        actual = path.stat().st_size if path.is_file() else 0
        assert actual == expected, f"{rel}: disco={actual} inventário={expected}"
