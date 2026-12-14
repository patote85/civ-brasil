from __future__ import annotations

import re
import struct
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = REPO_ROOT / "web"

REQUIRED_FONTS = (
    "fraunces-latin-600-normal.woff2",
    "fraunces-latin-700-normal.woff2",
    "plus-jakarta-sans-latin-400-normal.woff2",
    "plus-jakarta-sans-latin-600-normal.woff2",
    "plus-jakarta-sans-latin-700-normal.woff2",
)

REQUIRED_ADVISOR_PORTRAITS = (
    "econ.png",
    "territory.png",
    "culture.png",
    "science.png",
    "health.png",
    "security.png",
)


def test_self_hosted_fonts_present_and_non_empty() -> None:
    fonts_dir = WEB_DIR / "public" / "fonts"
    for fname in REQUIRED_FONTS:
        fpath = fonts_dir / fname
        assert fpath.is_file(), f"Fonte WOFF2 ausente: {fpath}"
        assert fpath.stat().st_size > 1_000, f"Fonte WOFF2 vazia ou corrompida: {fpath}"


def test_advisor_portraits_are_valid_96x128_pngs() -> None:
    advisors_dir = WEB_DIR / "public" / "assets" / "advisors"
    for fname in REQUIRED_ADVISOR_PORTRAITS:
        fpath = advisors_dir / fname
        assert fpath.is_file(), f"Retrato de Conselheiro ausente: {fpath}"
        header = fpath.read_bytes()[:24]
        assert len(header) == 24, f"PNG truncado: {fpath}"
        assert header[:8] == b"\x89PNG\r\n\x1a\n", f"Assinatura PNG inválida: {fpath}"
        width, height = struct.unpack(">II", header[16:24])
        assert (width, height) == (96, 128), (
            f"Dimensão inesperada em {fname}: {width}x{height} (esperado 96x128)"
        )


def test_styles_css_tokens_motion_and_typography_invariants() -> None:
    css = (WEB_DIR / "src" / "styles.css").read_text(encoding="utf-8")
    for token in ("--bg-ocean:", "--accent:", "--font-display:", "--font-sans:"):
        assert token in css, f"Token obrigatório ausente em styles.css: {token}"

    assert "@media (prefers-reduced-motion: reduce)" in css
    assert "tabular-nums" in css
    assert not re.search(r"transition\s*:\s*all\b", css), "Proibido usar transition: all"
    assert "ui-monospace" not in css, "Proibido usar ui-monospace em styles.css"

    top_actions_blocks = re.findall(r"\.top-actions\s*\{([^}]*)\}", css)
    assert top_actions_blocks, "Seletor .top-actions não encontrado em styles.css"
    for block in top_actions_blocks:
        assert "mask-image" not in block, ".top-actions não pode aplicar mask-image"


def test_no_external_font_or_cdn_urls_in_web_shell() -> None:
    html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
    css = (WEB_DIR / "src" / "styles.css").read_text(encoding="utf-8")
    for source_name, text in (("web/index.html", html), ("web/src/styles.css", css)):
        for forbidden in ("fonts.googleapis.com", "fonts.gstatic.com", "unpkg.com"):
            assert forbidden not in text, f"CDN externa proibida ({forbidden}) em {source_name}"
