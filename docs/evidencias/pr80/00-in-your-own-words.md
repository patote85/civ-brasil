# PR #80 — Hardening crítico de `/api/feedback` e cabeçalhos Vercel/CSP

- Endurece `api/feedback.js`: exige `Content-Type: application/json`, valida `Origin`/`Sec-Fetch-Site`, limita tamanho do payload, adiciona honeypot opcional, separa `sanitizeSingleLine`/`sanitizeMultiline` contra injeção de quebras de linha em cabeçalhos, aplica regex estrita de e-mail e allowlist de categorias, adiciona timeout `AbortSignal.timeout(8000)`, remove o fallback terceiro `formsubmit.co`, lê destino de `FEEDBACK_TARGET_EMAIL`, não expõe `provider`/`target` na resposta e retorna `Cache-Control: no-store`.
- Unifica os cabeçalhos de segurança entre `vercel.json` e `web/vercel.json`, adicionando `Strict-Transport-Security`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `form-action 'self'` e `Cache-Control: no-store` em `/api/(.*)`.
- Move os 2 atributos inline `style="width:..."` de `compareModal.ts` para CSSOM (`element.style.width`) e endurece `style-src 'self'` na CSP.
- Adiciona testes unitários offline para `api/feedback.js` em `web/src/pr80_feedback_api.test.ts`.
