# PR 28 — Onda 4 de Fontes Oficiais: MTE Novo CAGED (Dinamismo Econômico) e STN Ciência & Tecnologia

## Entendimento do problema
Fechando a execução completa das ondas priorizadas de fontes oficiais abertas:
7. **MTE · Novo CAGED (`ADMISNC` e `DESLIGNC` via Ipeadata, série mensal até out/2026)**:
   - Nova lente nacional **`dinamismo`** (*Dinamismo · Saldo Novo CAGED 12m*, `vagas`, grupo `Economia`), medindo o saldo líquido de geração de empregos formais nos últimos 12 meses (`admissões - desligamentos`) em todos os 5.570 municípios.
8. **Tesouro Nacional / SICONFI (`DFCETM` · Despesa Municipal em Ciência & Tecnologia per capita)**:
   - Novo indicador **`ciencia_tec_pc`** (*Investimento em C&T per capita*, `R$/hab`) no `explorer_br.json`, City View e Comparador, complementando a lente `Ciência` (INEP Ensino Superior).

## Restrições e invariantes
- Todo processamento é determinístico (`pipeline/sources/mte_caged/`, `pipeline/sources/stn_cet/`), com cache em `data/raw/` e registro em `data/manifest.json`.
- Nenhum teste acessa a rede (apenas fixtures sintéticas em `tests/`).
- Exportação para todas as 27 UFs (`*_lenses/*.json`), `br_res3.json`, `lenses_index.json`, `explorer_br.json`, `sources.json`, City View e Comparador.
- Todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`) devem passar antes do merge.
