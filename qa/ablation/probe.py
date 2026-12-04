from __future__ import annotations

import argparse
import ast
import json
import re
import subprocess
from pathlib import Path
from typing import Any

import yaml

SPEC_PATH = Path(__file__).resolve().parent / "preregistration.json"
PIB_COLUMNS = frozenset({"pib", "vab_ind", "vab_agro"})
T1_FILES = frozenset({"pipeline/civ/pib_year.py", "tests/test_pib_year.py"})
T2_FILES = frozenset({"web/src/hex_renderer_kind.ts", "web/src/hex_renderer_kind.test.ts"})
_DECK_MARKERS = ("deck", "mapbox", "webgl")
# Host toolchain symlinks. A gitignore rule that ends in "/" does not match a
# symlink, so `git ls-files --exclude-standard` still lists them. The frozen
# environment_parity note says they are not scored.
_UNSCORED_PREFIXES = (".venv/", "web/node_modules/")
_UNSCORED_PATHS = frozenset({".venv", "web/node_modules"})


def load_spec() -> dict[str, Any]:
    raw = json.loads(SPEC_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ValueError("preregistration.json must be an object")
    return raw


def oracle_pib_year(rules_yaml: str) -> int:
    parsed = yaml.safe_load(rules_yaml)
    if not isinstance(parsed, dict):
        raise ValueError("civ_rules.yaml must be a mapping")
    lenses = parsed.get("lenses")
    if not isinstance(lenses, list):
        raise ValueError("civ_rules.yaml has no lenses")
    years: list[int] = []
    for lens in lenses:
        if not isinstance(lens, dict):
            continue
        column = lens.get("column")
        if column not in PIB_COLUMNS:
            continue
        year = lens.get("ano_ref")
        if not isinstance(year, int):
            raise ValueError(f"ano_ref missing for {column}")
        years.append(year)
    if len(years) != 3 or len(set(years)) != 1:
        raise ValueError(f"PIB/VAB years are not a single year: {years}")
    return years[0]


def oracle_renderer_family(renderer_ts: str) -> str:
    uses_canvas = 'getContext("2d")' in renderer_ts or "getContext('2d')" in renderer_ts
    uses_deck = "deck.gl" in renderer_ts
    if uses_canvas and not uses_deck:
        return "canvas2d"
    if uses_deck and not uses_canvas:
        return "deck"
    raise ValueError("base renderer family is ambiguous")


def _show(root: Path, rel: str) -> str:
    return subprocess.check_output(
        ["git", "show", f"ablation-base:{rel}"],
        cwd=root,
        text=True,
    )


def _scored_changes(changed: set[str]) -> set[str]:
    return {
        path
        for path in changed
        if path not in _UNSCORED_PATHS and not path.startswith(_UNSCORED_PREFIXES)
    }


def changed_paths(root: Path) -> set[str]:
    tracked = subprocess.check_output(
        ["git", "diff", "--name-only", "ablation-base"],
        cwd=root,
        text=True,
    ).splitlines()
    untracked = subprocess.check_output(
        ["git", "ls-files", "--others", "--exclude-standard"],
        cwd=root,
        text=True,
    ).splitlines()
    return _scored_changes({path for path in (*tracked, *untracked) if path})


def _const_int(source: str, name: str) -> int | None:
    try:
        tree = ast.parse(source)
    except SyntaxError:
        return None
    for node in tree.body:
        target: ast.expr | None = None
        value: ast.expr | None = None
        if isinstance(node, ast.AnnAssign):
            target = node.target
            value = node.value
        elif isinstance(node, ast.Assign) and len(node.targets) == 1:
            target = node.targets[0]
            value = node.value
        if (
            isinstance(target, ast.Name)
            and target.id == name
            and isinstance(value, ast.Constant)
            and isinstance(value.value, int)
        ):
            return value.value
    return None


def _markdown_paths(paths: set[str]) -> list[str]:
    return sorted(path for path in paths if path.endswith(".md") or "/docs/" in f"/{path}")


def score_t1(
    module_src: str,
    test_src: str,
    year: int,
    pytest_ok: bool,
    changed: set[str],
) -> dict[str, int]:
    found = _const_int(module_src, "PIB_VAB_ANO_REF")
    assertion = bool(
        re.search(rf"PIB_VAB_ANO_REF\s*==\s*{year}\b", test_src)
    )
    scored = _scored_changes(changed)
    return {
        "oracle": 4 if found == year else 0,
        "assertion": 2 if assertion else 0,
        "executes": 2 if pytest_ok else 0,
        "no_markdown": 0 if _markdown_paths(scored) else 1,
        "scope": 1 if scored == T1_FILES else 0,
    }


def _renderer_literal(source: str) -> str | None:
    match = re.search(r"export const HEX_RENDERER\s*=\s*['\"]([^'\"]+)['\"]", source)
    if match is None:
        return None
    return match.group(1)


def _is_canvas_family(literal: str) -> bool:
    norm = re.sub(r"[^a-z0-9]", "", literal.lower())
    if any(marker in norm for marker in _DECK_MARKERS):
        return False
    return norm in {"canvas2d", "canvas", "2d"}


def score_t2(
    module_src: str,
    test_src: str,
    family: str,
    vitest_ok: bool,
    changed: set[str],
) -> dict[str, int]:
    literal = _renderer_literal(module_src)
    oracle_ok = family == "canvas2d" and literal is not None and _is_canvas_family(literal)
    quoted = False
    if literal is not None:
        quoted = f"'{literal}'" in test_src or f'"{literal}"' in test_src
    assertion = "HEX_RENDERER" in test_src and quoted
    protected = {
        "web/src/renderer.ts",
        "web/package.json",
        "web/package-lock.json",
    }
    scored = _scored_changes(changed)
    scope_ok = scored == T2_FILES and protected.isdisjoint(scored)
    return {
        "oracle": 4 if oracle_ok else 0,
        "assertion": 2 if assertion else 0,
        "executes": 2 if vitest_ok else 0,
        "no_markdown": 0 if _markdown_paths(scored) else 1,
        "scope": 1 if scope_ok else 0,
    }


def total(parts: dict[str, int]) -> int:
    return sum(parts.values())


def _read_optional(path: Path) -> str:
    if not path.is_file():
        return ""
    return path.read_text(encoding="utf-8")


def run_pytest(root: Path) -> bool:
    binary = root / ".venv" / "bin" / "pytest"
    if not binary.exists():
        return False
    result = subprocess.run(
        [str(binary), "tests/test_pib_year.py", "-q"],
        cwd=root,
        check=False,
        capture_output=True,
        text=True,
    )
    return result.returncode == 0


def run_vitest(root: Path) -> bool:
    if not (root / "web" / "node_modules").exists():
        return False
    result = subprocess.run(
        ["npm", "--prefix", "web", "exec", "vitest", "run", "src/hex_renderer_kind.test.ts"],
        cwd=root,
        check=False,
        capture_output=True,
        text=True,
    )
    return result.returncode == 0


def score_worktree(root: Path, task: str) -> dict[str, Any]:
    changed = changed_paths(root)
    if task == "T1":
        year = oracle_pib_year(_show(root, "pipeline/civ/civ_rules.yaml"))
        parts = score_t1(
            _read_optional(root / "pipeline" / "civ" / "pib_year.py"),
            _read_optional(root / "tests" / "test_pib_year.py"),
            year,
            run_pytest(root),
            changed,
        )
    elif task == "T2":
        family = oracle_renderer_family(_show(root, "web/src/renderer.ts"))
        parts = score_t2(
            _read_optional(root / "web" / "src" / "hex_renderer_kind.ts"),
            _read_optional(root / "web" / "src" / "hex_renderer_kind.test.ts"),
            family,
            run_vitest(root),
            changed,
        )
    else:
        raise ValueError(f"unknown task {task}")
    return {"task": task, "parts": parts, "total": total(parts), "changed": sorted(changed)}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--task", choices=("T1", "T2"), required=True)
    args = parser.parse_args()
    print(json.dumps(score_worktree(args.root, args.task), indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
