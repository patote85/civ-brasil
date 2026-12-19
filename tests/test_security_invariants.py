from __future__ import annotations

import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

REQUIRED_SECURITY_HEADERS = {
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Cross-Origin-Opener-Policy",
    "Cross-Origin-Resource-Policy",
}


def test_vercel_configs_share_strict_security_headers() -> None:
    for rel in ("vercel.json", "web/vercel.json"):
        data = json.loads((REPO_ROOT / rel).read_text(encoding="utf-8"))
        headers_blocks = data.get("headers", [])
        root_block = next((b for b in headers_blocks if b.get("source") == "/(.*)"), None)
        assert root_block is not None, f"Bloco /(.*) ausente em {rel}"
        header_map = {h["key"]: h["value"] for h in root_block.get("headers", [])}
        missing = sorted(REQUIRED_SECURITY_HEADERS - set(header_map))
        assert not missing, f"Headers obrigatórios ausentes em {rel}: {missing}"
        csp = header_map["Content-Security-Policy"]
        assert "style-src 'self'" in csp
        assert "'unsafe-inline'" not in csp
        assert "form-action 'self'" in csp


def test_feedback_api_security_invariants() -> None:
    src = (REPO_ROOT / "api" / "feedback.js").read_text(encoding="utf-8")
    assert "formsubmit.co" not in src
    assert "AbortSignal.timeout" in src
    assert "sanitizeSingleLine" in src
    assert "sanitizeMultiline" in src
    assert "content-type" in src.lower()


def test_frontend_security_invariants() -> None:
    compare_src = (REPO_ROOT / "web" / "src" / "compare" / "compareModal.ts").read_text(
        encoding="utf-8"
    )
    assert 'style="' not in compare_src

    main_src = (REPO_ROOT / "web" / "src" / "main.ts").read_text(encoding="utf-8")
    assert "Object.hasOwn(BR_UF_NAMES" in main_src
    assert "${wonder.name}" not in main_src
    assert "${wonder.summary}" not in main_src


def test_ci_and_dependabot_present() -> None:
    ci_text = (REPO_ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "push:" in ci_text
    assert "main" in ci_text
    assert (REPO_ROOT / ".github" / "dependabot.yml").is_file()
