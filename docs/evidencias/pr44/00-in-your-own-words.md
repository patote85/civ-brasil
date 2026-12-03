# PR 44 — Dados frescos (Censo 2022) & Auditoria de `0` vs `Sem dado`

## Entendimento do problema
1. **Dados frescos (Censo 2022 IBGE)**: os indicadores sociais municipais dependiam do Censo 2010 (IDHM/Gini). O IBGE já publicou via API de Agregados v3 os dados municipais completos do Censo 2022 para:
   - Crescimento populacional geométrico 2010→2022 (`agregado 4709 / var 10605`, `% a.a.`)
   - Idade mediana (`agregado 9515 / var 10613`, `anos`)
   - Taxa de alfabetização 15+ anos (`agregado 9543 / var 2513`, `%`)
2. **Auditoria de `0` vs `Sem dado`**: em `ciencia_tec_pc` (Função 19 STN/SICONFI), `5.137` de `5.570` municípios (incluindo Manaus) apareciam com `"R$ 0"` no City View porque não declaram despesa na Função 19 separada — o que é ausência de declaração/dado (`null` -> `"Sem dado"`), não zero auditado. Já em `mat_superior` (INEP) e `leitos` (CNES), `0` é zero real de estabelecimentos/vagas no município.

## Objetivo
1. Baixar e integrar determinísticamente `crescimento_2010_2022_pct`, `idade_mediana` e `alfabetizacao_pct` do Censo 2022 IBGE (API Agregados v3) em `explorer_br.json`, `ExplorerRow` (`data.ts`), `City View` (`cityView.ts` + `arranjoView.ts`) e `Comparar` (`compare.ts`).
2. Auditar `ciencia_tec_pc`: converter `0.0` não declarado em `null` (`Sem dado`) na exportação e no frontend para que Manaus e municípios sem declaração não exibam falso `"R$ 0"`.
3. Garantir testes determinísticos em Python (`tests/test_pr44_fresh_data.py`, sem acesso à rede) e TypeScript (`web/src/pr44_fresh_data.test.ts`), além de E2E (`PR 44` em `app.spec.ts`).
