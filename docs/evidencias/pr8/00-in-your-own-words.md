# PR 8 — Camada Visual 4X Estilo Civilization (Terreno Procedural, Fronteiras, Sprites e HUD)

## Entendimento do problema

Até o PR 7, o `civ-brasil` consolidou a grade hexagonal H3 (SP res 5 e Brasil 27 UFs res 3/res 5), reconciliação dasimétrica, lentes temáticas, City View, Explorer e Almanaque, mas o renderizador (`web/src/renderer.ts`) ainda desenha hexágonos de cor sólida chapada e marcadores geométricos básicos (triângulo, losango, círculo), o que deixa o visual mais próximo de um mapa coroplético tradicional do que de um jogo de estratégia 4X como o [USA Civ](https://karpathy.ai/usaciv/).

O PR 8 implementa a camada visual 4X completa em **Canvas 2D procedural** (sem PNGs externos, sem mapa-base de terceiros e sem chamadas de rede):

1. **Terreno procedural determinístico por hex (`web/src/art/terrain.ts`)**:
   - Classificação determinística de bioma/terreno por UF, posição e densidade/dados (Floresta/Amazônia, Mata Atlântica, Cerrado, Caatinga, Pantanal, Pampa, Agro/Lavoura e Urbano) com PRNG seeded pelo índice `h3`.
   - Ilustração procedural com LOD por zoom (copas de árvores, vegetação de cerrado, cactáceas/textura árida de caatinga, espelhos d'água no pantanal, talhões agrícolas, quadras urbanas e sombreamento interno/bevel de hexágono).
   - Na lente temática ativa no modo `"civ"`, a cor da lente é aplicada como tingimento sobre o terreno ilustrado (mantendo a textura de mapa 4X); no modo `"atlas"`, preserva-se a visualização coroplética limpa.
2. **Oceano, costa e fronteiras territoriais (`web/src/art/geography.ts`)**:
   - Carta náutica estilizada no oceano com paralelos/meridianos sutis e halo de água rasa (costa) nas bordas de hexes sem vizinho.
   - Detecção automática de arestas entre hexes de UFs distintas (`ufDom` no mapa Brasil) desenhadas como fronteiras territoriais duplas estilo Civilization.
3. **Sprites procedurais de cidades, recursos e infraestrutura (`web/src/art/sprites.ts`)**:
   - Silhuetas urbanas desenhadas no hex das cidades-polo em 4 portes (vila, cidade, metrópole, megalópole), com estrela dourada nas capitais e banners estilo Civ com medalhão dourado de população + nome.
   - Ícones procedurais em medalhões circulares para usinas (raio/turbina), portos (âncora) e hospitais (cruz), substituindo triângulos, losangos e círculos simples.
4. **HUD 4X e Modo `"civ"` como padrão (`web/index.html`, `web/src/styles.css`, `web/src/ui.ts`, `web/src/main.ts`)**:
   - Barra superior de yields com ícones SVG inline (População, Ouro, Produção, Comida, Território) e selo de turno (ano de referência).
   - Estética de painel tático escuro com filetes dourados sutis (`#d4a226`), minimapa com cores de terreno e modo `"civ"` como padrão inicial (preservando `Modo: Atlas` no toggle `M` e na URL).
   - Galeria de arte de desenvolvimento (`web/dev-art.html`) para inspeção dos biomas, sprites e níveis de zoom.
5. **Testes e validação**:
   - Testes unitários de determinismo do PRNG/biomas/fronteiras/sprites em Vitest (sem rede), preservando compatibilidade com URLs existentes e passando todos os gates (`make check`, `make web-build`, `make verify` e e2e se disponível).
