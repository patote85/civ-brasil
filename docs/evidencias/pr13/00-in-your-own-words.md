# PR 13 — Hardening & Otimização Geral (4 Critérios do Poteto)

## Entendimento do problema

A revisão adversarial executada sobre a `main` (`bbe021f`) no app compilado (`web/dist/`) e nos artefatos reais provou **10 achados concretos** nos 4 eixos do poteto:

1. **Performance 10×–100× (Eixo 1):**
   - O cache offscreen de `HexMapRenderer` incluía `camera.x/y` na chave, invalidando o canvas em todo pixel de pan (`~72 ms/frame` em SP e `~700 ms/frame` / `1,4 fps` no Amazonas com 6.256 hexes), além de redesenhar todos os pontos do minimapa a cada frame.
   - Os arquivos estáticos `conselheiros/*.json` (`7,88 MB`) e `explorer_br.json` (`1,84 MB`) repetiam strings/chaves 5.570 vezes.
   - `pointermove` reconstruía `tooltip.innerHTML` a cada pixel no mesmo hex e `explorer.ts` re-normalizava 5.570 strings a cada tecla.
2. **Subtração & Conexão Real (Eixo 2):**
   - `web/public/data/br/lenses_index.json` (22 lentes) nunca era carregado pela UI (`/?uf=BR` exibia apenas 5 botões), e os diretórios `<uf>_lenses/` e `br_res3.json` só tinham 4 lentes apesar de `br_municipios_indicators.parquet` + `dasymetric_weights` já estarem prontos no repo.
   - `mapBiomasClassToBiome` em `terrain.ts` estava morto sem chamador nem teste.
3. **Sistematização de Regressões (Eixo 3):**
   - `pipeline/verify.py` validava apenas SP, ignorando artefatos do Brasil (`br_res3.json`, `explorer_br.json`, `arranjos.json`, `conselheiros/`, `sources.json` defasado com 19 de 128 fontes).
   - `make e2e` sobrescrevia PNGs e `perf.json` versionados no git em toda execução.
4. **Quebra de Premissas Implícitas (Eixo 4):**
   - `pickHex` (`bestDist = 11.5`), `drawHexTerrain` (`r = 10 * scale`) e o frustum culling (`36 px`) assumiam o raio fixo de SP (~9,78), quebrando **100% do hover/clique no DF** (`radius = 71,78`, `0/81` acertos) e distorcendo o AM (`radius = 1,01`).
   - Abrir `/?uf=BR` diretamente e clicar em `Fontes` exibia Almanaque vazio (`0` linhas).
   - Clicar em hexes fora de SP não abria perfil municipal nem Conselheiros.

O PR 13 corrige todos os 10 achados com TDD (testes falhando antes da correção), compactação real dos payloads, reconciliação das lentes nacionais reais para todas as 27 UFs e Brasil res 3, cache offscreen em espaço do mundo (`>100×` mais rápido no pan do AM) e verificação completa no `verify.py` e no Playwright.
