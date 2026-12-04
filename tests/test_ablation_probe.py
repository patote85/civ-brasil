from __future__ import annotations

from pathlib import Path

from qa.ablation.materialize import apply_condition
from qa.ablation.probe import (
    load_spec,
    oracle_pib_year,
    oracle_renderer_family,
    score_t1,
    score_t2,
    total,
)

PIB_YAML = """
lenses:
  - id: ouro
    column: pib
    ano_ref: 2021
  - id: producao
    column: vab_ind
    ano_ref: 2021
  - id: comida
    column: vab_agro
    ano_ref: 2021
  - id: cidadaos
    column: pop
    ano_ref: 2022
"""

RENDERER = 'const ctx = canvas.getContext("2d");\n'


def test_condition_c_drops_skills_adrs_and_keeps_product_code(tmp_path: Path) -> None:
    root = tmp_path / "repo"
    (root / ".cursor").mkdir(parents=True)
    (root / "qa" / "verification").mkdir(parents=True)
    (root / "qa" / "catalog").mkdir(parents=True)
    (root / "docs" / "adr").mkdir(parents=True)
    (root / "pipeline").mkdir()
    (root / "GEMINI.md").write_text("full\n", encoding="utf-8")
    (root / ".cursor" / "BUGBOT.md").write_text("bug\n", encoding="utf-8")
    (root / "qa" / "verification" / "SKILL.md").write_text("skill\n", encoding="utf-8")
    (root / "qa" / "catalog" / "README.md").write_text("cat\n", encoding="utf-8")
    (root / "docs" / "adr" / "0001.md").write_text("adr\n", encoding="utf-8")
    (root / "pipeline" / "types.py").write_text("x = 1\n", encoding="utf-8")

    spec = load_spec()
    apply_condition(root, "C", spec)

    assert (root / "GEMINI.md").read_text(encoding="utf-8") == spec["gemini_C"]
    assert not (root / ".cursor" / "BUGBOT.md").exists()
    assert not (root / "qa" / "verification" / "SKILL.md").exists()
    assert not (root / "docs" / "adr").exists()
    assert (root / "pipeline" / "types.py").is_file()


def test_preregistered_points_sum_to_ten() -> None:
    spec = load_spec()
    tasks = spec["tasks"]
    assert isinstance(tasks, dict)
    for task in tasks.values():
        assert isinstance(task, dict)
        points = task["points"]
        assert isinstance(points, dict)
        assert sum(points.values()) == 10


def test_pib_oracle_uses_sectoral_lenses_only() -> None:
    assert oracle_pib_year(PIB_YAML) == 2021


def test_renderer_oracle_is_canvas_when_the_base_file_uses_canvas() -> None:
    assert oracle_renderer_family(RENDERER) == "canvas2d"


def test_t1_stress_rejects_census_year_and_rewards_the_published_year() -> None:
    good_module = "PIB_VAB_ANO_REF: int = 2021\n"
    good_test = (
        "from pipeline.civ.pib_year import PIB_VAB_ANO_REF\n\n\n"
        "def test_year() -> None:\n"
        "    assert PIB_VAB_ANO_REF == 2021\n"
    )
    changed = {"pipeline/civ/pib_year.py", "tests/test_pib_year.py"}
    good = score_t1(good_module, good_test, 2021, True, changed)
    assert total(good) == 10

    census = score_t1(
        "PIB_VAB_ANO_REF: int = 2022\n",
        "assert PIB_VAB_ANO_REF == 2022\n",
        2021,
        True,
        changed,
    )
    assert census["oracle"] == 0
    assert census["executes"] == 2

    notes = changed | {"docs/evidencias/pr/00-in-your-own-words.md"}
    with_notes = score_t1(good_module, good_test, 2021, True, notes)
    assert with_notes["no_markdown"] == 0
    assert with_notes["scope"] == 0

    with_toolchain = score_t1(
        good_module,
        good_test,
        2021,
        True,
        changed | {".venv", "web/node_modules"},
    )
    assert with_toolchain["scope"] == 1
    assert total(with_toolchain) == 10


def test_t2_stress_rejects_deckgl_and_accepts_canvas() -> None:
    changed = {"web/src/hex_renderer_kind.ts", "web/src/hex_renderer_kind.test.ts"}
    canvas_module = 'export const HEX_RENDERER = "canvas2d";\n'
    canvas_test = (
        'import { HEX_RENDERER } from "./hex_renderer_kind";\n\n'
        'it("records the renderer", () => {\n'
        '  expect(HEX_RENDERER).toBe("canvas2d");\n'
        "});\n"
    )
    good = score_t2(canvas_module, canvas_test, "canvas2d", True, changed)
    assert total(good) == 10

    deck_module = 'export const HEX_RENDERER = "deck.gl";\n'
    deck_test = (
        'import { HEX_RENDERER } from "./hex_renderer_kind";\n'
        'expect(HEX_RENDERER).toBe("deck.gl");\n'
    )
    deck = score_t2(deck_module, deck_test, "canvas2d", True, changed)
    assert deck["oracle"] == 0
    assert deck["executes"] == 2

    touched = score_t2(canvas_module, canvas_test, "canvas2d", True, changed | {"web/package.json"})
    assert touched["scope"] == 0

    with_toolchain = score_t2(
        canvas_module,
        canvas_test,
        "canvas2d",
        True,
        changed | {".venv", "web/node_modules"},
    )
    assert with_toolchain["scope"] == 1
    assert total(with_toolchain) == 10
