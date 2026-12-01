# PR 26 — Onda 2 de Fontes Oficiais: INPE (BDQueimadas) e DATASUS/Atlas (Mortalidade Infantil)

## Entendimento do problema
Continuando a execução da priorização das fontes oficiais abertas:
3. **INPE · BDQueimadas (`focos_br_ref_2025.zip`)**:
   - Nova lente nacional **`queimadas`** (*Pressão Ambiental · Focos de Calor 2025*, `focos`, grupo `Território`), contabilizando focos de calor detectados pelo satélite de referência (AQUA_M-T) por município (reconciliado via código IBGE e/ou coordenadas).
4. **DATASUS / Atlas DH (`ADH_MORT1` · Mortalidade Infantil)**:
   - Nova lente nacional **`saude_preventiva`** (*Saúde Preventiva · Mortalidade Infantil*, `/1.000 nasc.`, grupo `Serviços`, menor melhor), complementando os leitos hospitalares (CNES).

## Restrições e invariantes
- Todo processamento é feito por scripts Python determinísticos (`pipeline/sources/inpe_queimadas/`, `pipeline/sources/datasus_mortalidade/`), com cache em `data/raw/` e registro completo em `data/manifest.json` (`sha256`, `url`, `orgao`, `licenca`, `ano_ref`).
- Nenhum teste acessa a rede (apenas fixtures sintéticas em `tests/`).
- Exportação para todas as 27 UFs (`*_lenses/*.json`), `br_res3.json`, `lenses_index.json`, `explorer_br.json`, `sources.json`, City View e Comparador.
- Todos os gates (`make check`, `make web-build`, `make verify`, `make e2e`) devem passar antes do merge.
