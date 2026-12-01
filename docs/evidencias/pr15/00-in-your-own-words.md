# PR 15 — Almanaque / Civilopedia em 7 Abas (Guia de Interpretação & Fontes)

## Entendimento do Problema
Atualmente o botão `Almanaque` abre apenas uma lista de 6 cards de totais e a tabela bruta do `manifest.json`. Falta ao usuário uma documentação interativa — nos moldes da Civilopedia do `usaciv` — que explique o que cada símbolo 4X realmente conta nos dados públicos brasileiros, quais são as limitações metodológicas de cada lente (ex.: IDHM/Gini de 2010, subnotificação, municípios `< 20k hab`), o catálogo visual dos 8 biomas e recursos do mapa, e uma tabela navegável das 27 UFs.

## Objetivo
1. Transformar `web/src/almanac/almanac.ts` em um Almanaque com **7 abas**: *Sobre o Mapa*, *Rendimentos*, *Estados (27 UFs)*, *Terreno & Biomas*, *Lentes & Interpretação*, *Recursos & Maravilhas* e *Fontes Oficiais* (com filtro por órgão/texto e validação segura de URLs).
2. Adicionar o atalho contextual `"Como interpretar →"` no rodapé da legenda (`web/src/ui.ts`), abrindo o Almanaque diretamente na aba *Lentes & Interpretação* com destaque na lente ativa.
3. Permitir salto direto para qualquer UF a partir da aba *Estados* (`onSelectUf`).
4. Validar com testes unitários (`web/src/pr15_almanac.test.ts`) e E2E (`web/e2e/app.spec.ts`).
