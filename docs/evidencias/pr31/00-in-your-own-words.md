# PR 31 — `/in-your-own-words`

## Problema e objetivo do usuário
Incluir os resultados eleitorais finalizados do **TSE (Tribunal Superior Eleitoral)** — usando o **2º turno onde houver** e o **1º turno nos demais casos** — exibindo na visão detalhada do município (City View) os **top 3 candidatos mais votados** da eleição mais recente para os cargos do Executivo:
- **Prefeito** (Eleições Municipais 2024)
- **Governador** (Eleições Gerais 2026)
- **Presidente** (Eleições Gerais 2026)

Cada candidato exibido deve conter:
1. **Nome do candidato** (`NM_URNA_CANDIDATO`, normalizado em Title Case legível)
2. **Percentual de votação** (% sobre os votos nominais válidos do município no turno decisivo)
3. **Partido** (`SG_PARTIDO`)

## Arquitetura e invariantes
1. **Fonte oficial e determinística:** baixar os zips oficiais do Repositório de Dados Eleitorais do TSE (`cdn.tse.jus.br/estatistica/sead/odsele/votacao_candidato_munzona/votacao_candidato_munzona_2024.zip` e `votacao_candidato_munzona_2026.zip`) via script determinístico em `pipeline/sources/tse/`, mapeando cada município do TSE (`CD_MUNICIPIO` + `SG_UF` + `NM_MUNICIPIO`) para o código IBGE de 7 dígitos (`cd_mun`) de forma exata (tabela de correspondência oficial / normalização determinística por UF + nome) com cobertura validada sobre os 5.570 municípios brasileiros.
2. **Regra do turno finalizador:**
   - Para **Prefeito (2024)**: se o município teve votação no `NR_TURNO == 2` para o cargo Prefeito (`CD_CARGO == 11`), usar exclusivamente o 2º turno; caso contrário, usar o 1º turno.
   - Para **Governador (2026)**: se a UF teve votação no `NR_TURNO == 2` para Governador (`CD_CARGO == 3`), usar exclusivamente o 2º turno para todos os municípios dessa UF; caso contrário, usar o 1º turno.
   - Para **Presidente (2026)**: se houve `NR_TURNO == 2` nacional para Presidente (`CD_CARGO == 1`), usar exclusivamente o 2º turno para todos os municípios; caso contrário, usar o 1º turno.
   - Em turnos com 2 finalistas (2º turno), o bloco exibe os finalistas do 2º turno (2 candidatos) com a indicação explícita `2º turno`; no 1º turno, exibe até os top 3 candidatos mais votados (`1º turno`).
3. **Fonte única de verdade e orçamento de bundle:**
   - Exportar um artefato dedicado e compacto `web/public/data/br/eleicoes_tse.json` (indexado por `cd_mun` de 7 dígitos, carregado sob demanda com cache em memória ao abrir qualquer City View — tanto no mapa BR quanto no mapa SP e demais UFs).
   - Não inflar `explorer_br.json` nem `sp/explorer.json` e manter o bundle JS abaixo de `150 KB`.
   - Registrar ambas as fontes no `data/manifest.json` e em `web/public/data/sources.json` com `sha256`, `url`, `orgao`, `licenca`.
4. **Testes:**
   - Testes unitários Python (`tests/test_pr31_tse.py`) cobrindo reconciliação TSE→IBGE, regra de 2º turno vs 1º turno, cálculo de percentuais, ordenação top-3 e invariantes do artefato gerado `eleicoes_tse.json` (sem acesso à rede).
   - Testes unitários TypeScript (`web/src/pr31_tse.test.ts`) para formatação e renderização da seção Eleições (TSE) no City View.
   - Teste E2E Playwright (`PR 31`) verificando a seção Eleições (Prefeito, Governador, Presidente) com nome, partido e percentual no desktop e mobile.
