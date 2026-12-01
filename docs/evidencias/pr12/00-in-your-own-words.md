# PR 12 — Release Brasil + Revisão Geral (Critérios do poteto)

## Entendimento do problema

Com os PRs 1 a 11 concluídos e mergeados na `main`, o PR 12 fecha o ciclo de Release Brasil e executa a **Revisão Geral de Código** segundo os 4 critérios do [post do poteto](https://x.com/poteto/status/2126754224843473374):

1. **Release Brasil (Documentação, Atribuição e Higiene)**:
   - `docs/adr/0004-release-brasil.md`: decisões finais (H3 res 5/res 3, estatísticas municipais no lugar de raster, cache offscreen 4X, conselheiros determinísticos sem LLM, site 100% estático sem Neon) e trade-offs.
   - `README.md` final (visão geral Brasil 27 UFs / 5.570 municípios, comandos `make setup`, `make check`, `make data-sp`, `make web-build`, `make verify`, `make e2e`, fontes, licença MIT e como reportar erro de dado).
   - `CHANGELOG.md` cobrindo os PRs 1 a 12.
   - Verificação de atribuição completa no Almanaque (`pipeline/civ/almanac.py` cobrindo 100% das fontes do `data/manifest.json`) e varredura de segredos/caminhos locais proibidos (`pyproject.toml`, `package.json`, `.npmrc`, `vercel.json`).
2. **Revisão Geral pelos 4 Eixos do poteto (com invariante duro e prova executável)**:
   - **Eixo 1 — Salto quantitativo de performance (10×–100×):** medir antes/depois do cache offscreen 4X no `HexMapRenderer` (render completo vs blit offscreen em hover/seleção) em teste real / Vitest / Playwright, provando o ganho de velocidade sem quebrar nenhum frame visual.
   - **Eixo 2 — Subtração radical:** auditar o codebase (`pipeline/` e `web/src/`) em busca de código morto, wrappers de um único chamador ou duplicações desnecessárias, removendo o que for seguro sem alterar contratos públicos.
   - **Eixo 3 — Sistematização total de regressões (`tests/test_poteto_regressions.py` e `web/src/poteto_regressions.test.ts`):** transformar cada bug histórico já corrigido no repositório em teste de propriedade/invariante permanente:
     1. Datas ISO `YYYY-MM-DD` em IPEA/MDS (mês mais recente no mesmo ano vence).
     2. Campo booleano `ativa=False` no INMET não pode sofrer fallback `or` para `True`.
     3. Corrida `loadSeq` no frontend e feedback rápido de botão Compartilhar.
     4. Blindagem absoluta: nenhuma lente nacional pode usar `ssp_sp`.
     5. `.gitignore` nunca pode perder `.env`, `.env.*`, `.vercel/`, `agy-*.log`, `*-stream.jsonl`.
   - **Eixo 4 — Quebra de premissas implícitas (auditoria adversarial):** testar bordas extremas:
     - Arranjos multi-UF (`Brasília/DF`), municípios fora de arranjo (`Manaus/AM`).
     - URLs malformadas (`?uf=XX&x=NaN&z=-99&modo=invalido&arranjo=../../etc`).
     - Conselheiros sem dado (`None`) vs `0` (`0 homicídios`).
     - PRODES fora da cobertura (`None`) vs `0`.
     - ICMBio `"não monitorado"` (`None`) vs `0`.
     - Empates determinísticos no MapBiomas e Top N de Maravilhas.
