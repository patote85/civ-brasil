# PR 23 — Auditoria de Dados de Segurança, Scroll/Dropdown do Comparador e Filtro Clicável na Legenda

## Problema
Relato direto do usuário com evidências mobile e desktop:
1. **Dados de Segurança (`homicidio_100k`) corrompidos na origem Ipeadata (`AVIOL12_THOMIC` 2022):** 182 municípios apresentavam distorções > 5/100k e 35 tinham valores impossíveis (> 200/100k, ex.: Belém = `7.179,16/100k`, Santo André = `1.334,86/100k`, Praia Grande = `459,49/100k`), porque a série pré-calculada de taxa do Ipeadata teve denominador populacional corrompido em 2020 e 2022. A série oficial de **números absolutos** (`AVIOL12_HOMIC`, SIM/MS via IPEA) está íntegra (ex.: Praia Grande = 38 óbitos / 349.935 hab = `10,86/100k`; Belém = 339 / 1.303.403 = `26,01/100k`; Santo André = 35 / 748.919 = `4,67/100k`).
2. **Scroll travado/cortado e bug de `<select>` no Comparador Versus:**
   - `.modal-card` tinha `overflow: hidden` sem flex layout com scroll no corpo, cortando as últimas linhas (`IDHM`, `Gini`, `Segurança`) no mobile e espremendo o cabeçalho no desktop.
   - `listA`/`listB` faziam `.filter(...).slice(0, 80)`, excluindo municípios fora do top 80 (ex.: Peruíbe) do `<select>`, fazendo o dropdown mostrar `São Paulo (SP)` enquanto o placar mostrava `Peruíbe (SP)`.
   - `formatPtBrCompact` não formatava `"R$/hab"` com prefixo `R$`, exibindo `24,9k` em vez de `R$ 24,9k`.
3. **Filtro por faixas da Legenda (desktop e mobile):** hoje a legenda só filtra no `hover` (impossível no mobile touch e some ao mover o mouse no desktop). Clicar em uma faixa (ex.: range de habitantes, PIB ou bioma) deve travar o filtro no mapa com opção de limpar.
4. **Higiene responsiva web + mobile:** compactar cabeçalho de modais e evitar cortes horizontais na topbar em larguras intermediárias.

## Solução
1. **Pipeline & Dados (`pipeline/sources/ipea_atlas_violencia/loader.py`, `pipeline/run_br_sources.py`, `data/processed/br_municipios_indicators.parquet`):**
   - Passar a consumir `AVIOL12_HOMIC` (homicídios absolutos SIM/MS via IPEA) e calcular `taxa_homic_100k = round(100_000 * homicidios / pop_2022, 2)` com o Censo 2022 exato.
   - Regenerar todos os artefatos BR (`explorer_br.json`, `br_res3.json`, `*_lenses.json`, `conselheiros/*.json`, `sources.json`, `manifest.json`) via `pipeline.civ.br_export` e `pipeline.civ.conselheiros`.
   - Adicionar testes de invariante em `tests/test_pr23_data_integrity.py` garantindo ausência de taxas impossíveis (> 250/100k em municípios >= 20k hab) e validando Praia Grande, Belém e Santo André.
2. **Comparador Versus (`web/src/compare/compareModal.ts`, `web/src/data.ts`, `web/src/styles.css`):**
   - Garantir que o item selecionado (`selMunA` / `selMunB`) esteja SEMPRE presente nas opções do `<select>`, mesmo quando fora do top 80.
   - Tornar `.modal` e `.modal-card` totalmente roláveis (`max-height: calc(100dvh - 20px)`, flex column, `.compare-body` rolável com padding inferior) e compactar `.modal-header` no mobile/desktop.
   - Formatar `"R$/hab"` com `R$` em `formatPtBrCompact`.
3. **Filtro clicável na Legenda (`web/src/ui.ts`, `web/src/main.ts`, `web/src/styles.css`):**
   - Clique em qualquer faixa/bioma da legenda trava o filtro no mapa (`lockedBucket`), destacando a faixa com estado `locked` e exibindo botão **`Limpar filtro`** (`[data-testid="legend-clear-filter"]`) para desativar (ou novo clique na mesma faixa / `Esc`).

## Critérios de aceite
- Testes Python (`tests/test_pr23_data_integrity.py`) e Vitest (`web/src/pr23_audit_ux.test.ts`) escritos em TDD (RED -> GREEN).
- Testes E2E em `web/e2e/app.spec.ts` cobrindo:
  - Scroll completo do Comparador até `Segurança` no mobile (`375×812`) e seleção correta de `Peruíbe (SP)` no dropdown Lado A;
  - Taxa de segurança corrigida de Praia Grande (`< 20/100k`);
  - Clique em faixa da legenda travando e limpando filtro no mapa.
- `make check`, `make web-build`, `make verify` e `make e2e` passando 100%.
