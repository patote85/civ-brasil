# PR 60 — Correções de Bugs Críticos (B1–B8)

## Entendimento do problema
1. **B1 — Banners de SP destacam hexágono errado:** `profile.hex_idx` vem de `sp/cities.json` (1.091 hexes res 5), enquanto o grid de SP é o cartograma `1:1` de 645 hexes; usar `syncSelectedHex(profile.cd_mun)` resolve o índice real no grid ativo.
2. **B2 — Ordem do DOM no City View:** `attachCitySealsAndHome` e `attachTurnTimeline` inserem elementos acima de `.city-tabs-bar`, e `yieldsGrid` / `#br-mun-hero-grid` não estão dentro de `.city-section[data-city-tab="resumo"]`, empurrando as abas para baixo e mantendo KPIs visíveis nas outras abas. Colocar `seals`, `KPIs` e `turn-timeline` na seção `Resumo` abaixo de `.city-tabs-bar` torna a troca de abas imediata.
3. **B3 — Drawer órfão ao entrar em SP:** `loadScope("SP")` não fecha `cityDrawer` quando vem de outra UF.
4. **B4 — `Escape` no `#daily-modal`:** O handler de `Escape` não verifica `!dailyModal.classList.contains("hidden")`.
5. **B5 — Negativos em `formatPtBrCompact`:** `value >= 1e3` e `value >= 1e6` ignoram `Math.abs(value)`, formatando `-3822` como `"-3.822"` em vez de `"-3,8k"`.
6. **B6 — `wheel` zoom e minimapa:** `wheel` deve usar `zoomAtPoint` no cursor, e `jumpMinimap` deve usar `rect.width` / `rect.height`.
7. **B7 — Almanaque e `mailto:`:** Atualizar nota do Almanaque sobre UFs em `1 Hex = 1 Município` e usar `encodeURIComponent` em `buildFeedbackMailtoUrl` para não gerar `+` literal.
8. **B8 — XSS/HTML no Desafio:** Usar `escapeHtml` em `renderDailyChallengeModal`.

## Critérios de sucesso e invariantes
- `syncSelectedHex(cd)` resolve corretamente os 80 hubs de SP no cartograma de 645 hexes.
- `.city-tabs-bar` é o primeiro bloco após `.city-header` no City View, e abas não-resumo ocultam selos, KPIs e linha do tempo.
- `formatPtBrCompact(-3822, "vagas") === "-3,8k"` e preserva sinal para qualquer `|v| >= 1000`.
- `buildFeedbackMailtoUrl` não emite `+` para espaços.
- `make check`, `make web-build`, `make verify` e CI E2E passam.
