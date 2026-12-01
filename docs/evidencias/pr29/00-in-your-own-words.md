# PR 29 — `/correct`: Fonte Única de Verdade para Detalhes Municipais (Mongaguá, Peruíbe e 5.570 cidades)

## Entendimento do problema
Relato do usuário: cidades como **Mongaguá** (`3531100`) e **Peruíbe** (`3537602`) em SP aparecem sem dados no detalhe (City View) para os indicadores nacionais recentes, sinalizando repetição de erro por falta de salvaguardas arquiteturais (`/correct`).

## Causa raiz identificada
1. **Duas fontes de verdade divergentes (`sp/explorer.json` vs `br/explorer_br.json`)**:
   - Ao navegar no mapa de `SP`, `main.ts` lia `primaryRow` apenas de `explorerData` (`web/public/data/sp/explorer.json`), que só continha os 12 campos antigos de PR4 e não era atualizado pelo `br_export.py`.
   - Cidades fora do top 80 de `sp/cities.json` (como Mongaguá e Peruíbe) caíam em `openBrMunView(primaryRow)`, exibindo `"—"` em todos os 12 indicadores nacionais novos (`Receita/hab`, `Autonomia Fiscal`, `Banda Larga`, `Água`, `Saneamento`, `Bolsa Família`, `Saldo CAGED`, `C&T`, `Mortalidade Infantil`, `Focos Calor`, `Aeródromos`).
   - Além disso, as 80 cidades de `sp/cities.json` (`renderCityView`) não exibiam os indicadores nacionais de `brExplorerData`.

## Solução (`/correct`)
1. **Arquitetura (Fonte Única de Verdade)**:
   - `br/explorer_br.json` passa a ser a fonte única de verdade para os indicadores municipais de todos os 5.570 municípios (inclusive SP).
   - Em `web/src/main.ts`, ao inspecionar qualquer cidade de SP (via clique no hex, busca ou switcher), `brExplorerData` é carregado/consultado para enriquecer o `ExplorerRow` com todos os campos nacionais antes de abrir `openBrMunView` ou `openCityView`.
   - Em `web/src/city-view/cityView.ts`, `renderCityView` recebe opcionalmente o `ExplorerRow` nacional para exibir o painel completo de indicadores nacionais também nas 80 cidades de `sp/cities.json`.
   - Em `pipeline/civ/br_export.py`, `export_br_pr10_bundle()` também sincroniza os campos nacionais no `web/public/data/sp/explorer.json` (preservando `x`, `y`, `hex_idx` de SP) para eliminar qualquer divergência entre os dois arquivos.
2. **Testes e Invariantes**:
   - `tests/test_correct_invariants.py`: garante que 100% dos 645 municípios de SP em `br/explorer_br.json` e `sp/explorer.json` possuem os novos campos e zero divergência de métricas.
   - `web/e2e/app.spec.ts`: testa no navegador (desktop + mobile) abrir Mongaguá e Peruíbe em SP e garante que `Receita/hab`, `Banda Larga`, `Água (Rede 2022)` e `Saldo CAGED (12m)` exibem valores reais (não `"—"`).
3. **Tabela de Regras (`GEMINI.md`)**: registrar cada classe de erro e o check automatizado que a impede.
