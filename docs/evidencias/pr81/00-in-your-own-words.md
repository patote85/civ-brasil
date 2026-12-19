# PR #81 — Privacidade (LGPD) e defesa em profundidade no front-end

- Torna o salvamento de nome/e-mail em `localStorage` (`civbr_feedback_identity_v1`) explícito/opt-in no modal de avaliação (`feedbackModal.ts`) e remove o envio automático da URL completa (`window.location.href`) no `context`.
- Padroniza `escapeHtml` em `main.ts` (tooltip de maravilhas), `compareModal.ts` (atributos `value`/`data-cd`) e `cityGame.ts` (substituindo helper local `esc()`), e constrói `<option>` via DOM em `explorer.ts`.
- Protege lookups dinâmicos com `Object.hasOwn` em `main.ts` (`by_mun`, `BR_UF_NAMES`) e `eleicoesSection.ts` (`dataset.m`), valida o formato mínimo de `eleicoes_tse.json`, restringe links clicáveis do Almanaque a `https://` e sanitiza o nome de arquivo PNG em `main.ts`.
