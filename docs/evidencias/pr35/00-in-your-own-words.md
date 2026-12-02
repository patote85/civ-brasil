# PR 35 — `/in-your-own-words`

## Problema e objetivo do usuário
Corrigir os problemas de confiança de dados e textos herdados identificados na auditoria de produto (`civ-brasil-analise-de-produto-e-plano-de-evolucao`), garantindo que nenhum número exibido na tela esteja trocado ou contraditório:

1. **Lentes da UF no cartograma 1:1 (`web/src/cartogram/cartogramLens.ts`)**:
   - Cada lente deve ler exatamente o campo correspondente à sua definição e unidade em `lenses_index.json` (`ouro`, `producao`, `dinamismo`, `ciencia`, `comida`, `infra`, `usinas`, etc.), respeitando diferenças entre `BR` (`ouro` = `pib_pc` em `R$/hab`) e `SP` (`ouro` = `pib_mil` em `R$ mil`), ou carregando a lente municipal real quando a métrica não estiver em `explorer_br.json` (como `terreno` / `maravilhas` / `vab_agro`).
   - Adicionar teste de invariante garantindo que toda lente do índice tem sua unidade e semântica preservadas.
2. **Legenda no cartograma 1:1 (`web/src/cartogram/cartogramLens.ts`)**:
   - Calcular **4 quebras de quantil** (`p20, p40, p60, p80`) em vez de 3 (`p25, p50, p75`), eliminando a 5ª faixa duplicada (`min – max`) na legenda.
3. **Seleção e câmera por link `?uf=XX&cidade=<cd_mun>` (`web/src/main.ts`)**:
   - No cartograma 1:1, resolver sempre o índice do hexágono via `grid.cd_muns.indexOf(cd_mun)` (nunca pelo `profile.hex_idx` legado de 1.091 hexes) e centralizar a câmera no hexágono do município quando não houver `x/y` explícitos na URL.
4. **Faxina de textos herdados e ruído técnico**:
   - Subtítulo inicial em `web/index.html` não pisca mais `"São Paulo · H3 res 5"`.
   - Tooltip em `web/src/ui.ts` não exibe o ID interno `"H3 c1:..."` no modo cartograma.
   - Almanaque (`web/src/almanac/almanacModal.ts`) exibe `"1 Hex = 1 Município"` em vez de `"H3 res 0"`.
   - `404.html`, notas de `lenses_index.json` e `CNAE 53` (`Correios e Entregas` em `pipeline/civ/districts.py` + `sp/cities.json`) atualizados.
