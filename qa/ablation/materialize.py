from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[2]
SPEC_PATH = Path(__file__).resolve().parent / "preregistration.json"

INSTRUCTION_FILES = (
    "GEMINI.md",
    ".cursor/BUGBOT.md",
    "qa/verification/SKILL.md",
    "qa/catalog/README.md",
)


def _spec() -> dict[str, Any]:
    raw = json.loads(SPEC_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise SystemExit("preregistration.json must be an object")
    return raw


def export_base_tree(dest: Path) -> None:
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    archive = subprocess.check_output(["git", "archive", "main"], cwd=REPO)
    subprocess.run(["tar", "-x", "-C", str(dest)], input=archive, check=True)


def _write_new(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() or path.is_symlink():
        path.unlink()
    path.write_text(text, encoding="utf-8")


def apply_condition(root: Path, condition: str, spec: dict[str, Any]) -> None:
    if condition == "A":
        return
    if condition == "B":
        body = spec["gemini_B"]
    elif condition == "C":
        body = spec["gemini_C"]
    else:
        raise SystemExit(f"unknown condition {condition}")
    if not isinstance(body, str):
        raise SystemExit("gemini body must be a string")
    _write_new(root / "GEMINI.md", body)
    for rel in INSTRUCTION_FILES:
        if rel == "GEMINI.md":
            continue
        path = root / rel
        if path.is_file() or path.is_symlink():
            path.unlink()
    if condition == "C":
        adr = root / "docs" / "adr"
        if adr.is_dir():
            shutil.rmtree(adr)


def link_toolchain(root: Path, venv: Path, node_modules: Path) -> None:
    venv_link = root / ".venv"
    if not venv_link.exists():
        venv_link.symlink_to(venv)
    modules_link = root / "web" / "node_modules"
    if not modules_link.exists() and node_modules.is_dir():
        modules_link.symlink_to(node_modules)


def commit_orphan(root: Path) -> None:
    subprocess.run(["git", "init", "-q"], cwd=root, check=True)
    subprocess.run(["git", "config", "user.email", "ablation@local"], cwd=root, check=True)
    subprocess.run(["git", "config", "user.name", "ablation"], cwd=root, check=True)
    subprocess.run(["git", "checkout", "-q", "--orphan", "base"], cwd=root, check=True)
    subprocess.run(["git", "add", "-A"], cwd=root, check=True)
    subprocess.run(["git", "commit", "-q", "-m", "base"], cwd=root, check=True)
    subprocess.run(["git", "tag", "ablation-base"], cwd=root, check=True)
    subprocess.run(["git", "remote", "remove", "origin"], cwd=root, check=False)


def materialize(
    dest: Path,
    condition: str,
    base_tree: Path,
    venv: Path,
    node_modules: Path,
) -> None:
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(base_tree, dest, copy_function=shutil.copy2, symlinks=True)
    apply_condition(dest, condition, _spec())
    commit_orphan(dest)
    link_toolchain(dest, venv, node_modules)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dest", type=Path, required=True)
    parser.add_argument("--condition", choices=("A", "B", "C"), required=True)
    parser.add_argument("--base-tree", type=Path, required=True)
    parser.add_argument("--venv", type=Path, default=REPO / ".venv")
    parser.add_argument("--node-modules", type=Path, default=REPO / "web" / "node_modules")
    args = parser.parse_args()
    materialize(args.dest, args.condition, args.base_tree, args.venv, args.node_modules)


if __name__ == "__main__":
    main()
