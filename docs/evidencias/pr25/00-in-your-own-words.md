# PR 25 — Onda 1 de Fontes Oficiais: Tesouro Nacional (SICONFI/FINBRA) e ANATEL (Conectividade)

## Entendimento do problema
O usuário solicitou a implementação completa das novas fontes oficiais priorizadas para evoluir o `civ-brasil`. Na Onda 1, integramos as duas fontes de maior impacto estratégico no estilo *Civilization*:
1. **Tesouro Nacional / SICONFI (FINBRA via Ipeadata `RECORRM` e `RECTRIBM`)**:
   - Nova lente nacional **`tesouro`** (*Tesouro · Receita Corrente per capita*, `R$/hab`, grupo `Economia`).
   - Indicador complementar **`autonomia_fiscal_pct`** (proporção da receita tributária própria sobre a receita corrente bruta) disponível no `explorer_br.json`, City View e Comparador.
2. **ANATEL (Dados Abertos · `meu_municipio.zip` / `Meu_Municipio_Acessos.csv`)**:
   - Nova lente nacional **`conectividade`** (*Conectividade · Banda Larga Fixa*, `acessos/100 hab`, grupo `Serviços`).
   - Cobertura de 5.570/5.570 municípios (referência nov/2025).

## Restrições e invariantes
- Todo processamento de dados é feito por scripts Python determinísticos (`pipeline/sources/stn_finbra/`, `pipeline/sources/anatel/`), com cache em `data/raw/` e registro em `data/manifest.json`.
- Nenhum teste acessa a rede: os testes unitários usam fixtures sintéticas em `tests/`.
- As novas lentes são exportadas para todas as 27 UFs (`*_lenses/*.json`), para `br_res3.json`, `lenses_index.json`, `explorer_br.json` e `sources.json` (sincronizado com `data/manifest.json`).
- Todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`) devem passar antes do merge.
