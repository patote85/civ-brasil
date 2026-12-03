# PR 43 — Rampas com direção, Banner dinâmico & Legenda no PNG

## Entendimento do problema
Na auditoria de 03/12/2026:
1. **Rampas invertidas (`Homicídios` / `unrest`)**: a faixa mais crítica (42,2–102,6/100k) estava mais clara que as faixas intermediárias, confundindo a leitura visual de "menor é melhor" vs "maior gravidade". As rampas precisam ter progressão perceptual clara (baixo → claro/neutro, alto → intenso/escuro) e seguras para daltonismo.
2. **Banner no mapa mostra só população**: com `Ouro` ou `Homicídios` ligado, o banner de Cuiabá continua exibindo `650,9k` (população). Deve exibir o valor formatado da lente ativa para o município quando houver lente temática ligada (mantendo população na lente Terreno/Cidadãos).
3. **PNG 1600×900 sem legenda**: a exportação PNG sai com título e fonte, mas sem as faixas de cor e rótulos da legenda ativa.

## Objetivo
1. Ajustar as paletas `unrest` / `inequality` em `web/src/data.ts` para progressão perceptual monotônica (claro → escuro/intenso, segura para daltonismo).
2. Atualizar `drawCityBanner` / `renderer.ts` para mostrar o valor da lente ativa no banner do município (ex.: `R$ 45,7k` na lente Ouro).
3. Atualizar `composeSocialPng` (`web/src/export/socialPng.ts`) para desenhar a caixa de legenda (título da lente + até 5 faixas coloridas com rótulos) no PNG exportado.
4. Garantir testes unitários (`pr43_ramps_banner_png.test.ts`) e E2E (`PR 43` em `app.spec.ts`).
