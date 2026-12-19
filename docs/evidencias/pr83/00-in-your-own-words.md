# PR #83 — Supply Chain, CI/CD e invariantes permanentes de segurança

- Adiciona trigger `push: branches: [main]` em `.github/workflows/ci.yml` (mantendo `permissions: contents: read`).
- Cria `.github/dependabot.yml` para monitoramento semanal de dependências (`npm` em `/web`, `uv` em `/` e `github-actions` em `/`).
- Adiciona `tests/test_security_invariants.py` garantindo que cabeçalhos CSP/Vercel, remoção de `formsubmit.co`, `AbortSignal.timeout`, sanitização de `api/feedback.js`, ausência de `style="` em `compareModal.ts` e `Object.hasOwn` em `main.ts` não regridam.
