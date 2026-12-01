# PR 10 — 22 Lentes BR, Explorer Nacional (5.570 municípios) e City View dos Arranjos

## Entendimento do problema

Até o PR 9, o Explorer de municípios, o City View e a maior parte das lentes temáticas estão restritos ao piloto de São Paulo (`activeScope === "SP"`), enquanto o escopo Brasil (`?uf=BR` e UFs individuais) expõe apenas 4 lentes base (`ouro`, `populacao`, `producao`, `densidade`) + `terreno`, apesar de `data/processed/br_municipios_indicators.parquet` (5.570 municípios) e `data/processed/br_arranjos.parquet` já existirem no repositório desde os PRs 6 e 7.

O PR 10 leva a experiência completa para todo o Brasil:

1. **Catálogo nacional das 22 lentes agrupadas (`Economia, Pessoas, Serviços, Sociedade, Infraestrutura, Território`)**:
   - Exportador determinístico em Python (`pipeline/civ/export_br_lenses.py` / `br_explorer_arranjos`) gerando a partir de `data/processed/br_municipios_indicators.parquet` e `data/processed/br_arranjos.parquet`:
     - `web/public/data/br/lenses_index.json` com as 22 lentes agrupadas, cada uma com `fonte`, `ano_ref`, `unit`, `note` e garantia de que nenhuma lente nacional usa fonte estadual (`ssp_sp`).
     - `web/public/data/br/explorer_br.json` compacto para os **5.570 municípios** (com UF, região, população, PIB, PIB per capita, IDHM, saneamento, Bolsa Família, homicídios Atlas, IDEB, arranjo e coordenadas/posição).
     - `web/public/data/br/arranjos.json` com os Arranjos Populacionais do IBGE, seus municípios, população, PIB e Top 5 lentes em que cada arranjo mais se destaca em relação à média nacional (regra determinística `ratio / z-score` registrada).
   - Orçamento estrito: `≤ 150 KB` por arquivo de lente/UF.
2. **Explorer Nacional (5.570 municípios) e Filtro por UF/Região (`web/src/explorer/explorer.ts`, `web/src/main.ts`)**:
   - Remover a trava `activeScope !== "SP"` do botão Explorer.
   - Suportar os 5.570 municípios com paginação/renderização incremental na tabela (sem travar em `375 px`), filtros por UF e Região (N, NE, CO, SE, S), busca sem acentos e gráfico de dispersão em Canvas para até 5.570 pontos.
3. **City View por Arranjo Populacional (`web/src/city-view/arranjoView.ts`)**:
   - Painel dedicado de Arranjo Populacional (acessível pelo Explorer, busca ou clique no mapa) exibindo municípios do arranjo, população total, PIB total, Top 5 destaques vs média nacional e link de volta para o mapa mantendo a lente ativa.
   - Municípios fora de arranjo populacional exibem perfil municipal sem quebrar o link de retorno.
4. **Testes e Gates (TDD)**:
   - Testes em `tests/test_pr10_invariants.py` (22 lentes com fonte/ano/notas, nenhuma lente nacional usando `ssp_sp`, 5.570 municípios no `explorer_br.json`, Top 5 determinístico dos arranjos, orçamento ≤ 150 KB).
   - Testes em `web/src/data.test.ts` e `web/e2e/app.spec.ts` cobrindo Explorer BR (5.570 linhas/pontos), 3 arranjos (`São Paulo/SP`, `Recife/PE`, `Manaus/AM`) e retrocompatibilidade das URLs antigas de SP em `1280×800` e `375×812`.
