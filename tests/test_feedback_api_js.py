from __future__ import annotations

import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
FEEDBACK_JS = (REPO_ROOT / "api" / "feedback.js").as_uri()


def _run_node(script: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["node", "--input-type=module", "-e", script],
        capture_output=True,
        text=True,
        check=False,
        timeout=15,
    )


def test_feedback_api_sanitization_and_security_controls() -> None:
    script = f"""
import assert from "node:assert/strict";
import handler, {{ sanitizeSingleLine, sanitizeMultiline }} from "{FEEDBACK_JS}";

function makeRes() {{
  return {{
    statusCode: 200,
    headers: {{}},
    body: null,
    setHeader(k, v) {{ this.headers[k] = v; }},
    status(c) {{ this.statusCode = c; return this; }},
    json(p) {{ this.body = p; return this; }},
  }};
}}

const valid = {{
  name: "Maria Silva",
  email: "maria@example.com",
  rating: 5,
  category: "Sugestão de melhoria",
  message: "Adorei o mapa e os indicadores oficiais.",
  context: "Escopo: BR · Lente: terreno",
}};

assert.equal(
  sanitizeSingleLine("Maria\\r\\nBcc: evil@x.com\\x00\\tTest"),
  "Maria Bcc: evil@x.com Test",
);
assert.equal(
  sanitizeMultiline("Linha 1\\r\\nLinha 2\\rLinha 3\\x00"),
  "Linha 1\\nLinha 2\\nLinha 3",
);

const resCt = makeRes();
await handler({{
  method: "POST",
  headers: {{ "content-type": "text/plain", origin: "https://civ-brasil.vercel.app" }},
  body: JSON.stringify(valid),
}}, resCt);
assert.equal(resCt.statusCode, 415);
assert.equal(resCt.headers["Cache-Control"], "no-store");

const resOrigin = makeRes();
await handler({{
  method: "POST",
  headers: {{
    "content-type": "application/json",
    origin: "https://evil.example",
    "sec-fetch-site": "cross-site",
  }},
  body: valid,
}}, resOrigin);
assert.equal(resOrigin.statusCode, 403);

const resEmail = makeRes();
await handler({{
  method: "POST",
  headers: {{ "content-type": "application/json", origin: "https://civ-brasil.vercel.app" }},
  body: {{ ...valid, email: "not@anemail" }},
}}, resEmail);
assert.equal(resEmail.statusCode, 400);

let fetchCalls = 0;
globalThis.fetch = async () => {{
  fetchCalls += 1;
  return new Response("{{}}", {{ status: 200 }});
}};

const resBot = makeRes();
await handler({{
  method: "POST",
  headers: {{ "content-type": "application/json", origin: "https://civ-brasil.vercel.app" }},
  body: {{ ...valid, website: "https://spam.example" }},
}}, resBot);
assert.equal(resBot.statusCode, 200);
assert.deepEqual(resBot.body, {{ ok: true, delivered: false }});
assert.equal(fetchCalls, 0);

delete process.env.RESEND_API_KEY;
const resNoKey = makeRes();
await handler({{
  method: "POST",
  headers: {{ "content-type": "application/json", origin: "https://civ-brasil.vercel.app" }},
  body: valid,
}}, resNoKey);
assert.equal(resNoKey.statusCode, 503);
assert.equal(fetchCalls, 0);

process.env.RESEND_API_KEY = "test-key";
const resOk = makeRes();
await handler({{
  method: "POST",
  headers: {{ "content-type": "application/json", origin: "https://civ-brasil.vercel.app" }},
  body: valid,
}}, resOk);
assert.equal(resOk.statusCode, 200);
assert.deepEqual(resOk.body, {{ ok: true, delivered: true }});
assert.equal("provider" in resOk.body, false);
assert.equal("target" in resOk.body, false);
assert.equal(fetchCalls, 1);
"""
    proc = _run_node(script)
    assert proc.returncode == 0, f"stdout={proc.stdout}\nstderr={proc.stderr}"
