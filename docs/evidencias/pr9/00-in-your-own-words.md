# PR 9 — Terreno Real & Maravilhas (MapBiomas, PRODES, INMET, ICMBio)

## Entendimento do problema

Até o PR 8, a camada visual 4X usa uma classificação heurística de biomas no frontend (`web/src/art/terrain.ts`) e os pontos de infraestrutura cobrem apenas São Paulo (`usinas`, `portos`, `hospitais`). O PR 9 substitui a heurística de terreno por estatísticas municipais oficiais e adiciona camadas de Desmatamento, Clima e Maravilhas para o Brasil:

1. **Quatro novas fontes oficiais em `pipeline/sources/` (determinísticas, com `fetch`/`ensure`, `load`, schema e testes offline via `CIVBR_RAW`)**:
   - `mapbiomas`: estatísticas municipais de cobertura e uso do solo (XLSX/CSV, sem rasters). Reconciliado por fração de área municipal no hex para determinar a classe dominante determinística (regra fixa de desempate por nome de classe) e o percentual de vegetação nativa (`%`).
   - `inpe_prodes`: desmatamento acumulado e incremento anual por município nos biomas cobertos (Amazônia Legal e Cerrado). Municípios fora da cobertura ficam explicitamente `None` ("fora da cobertura"), nunca `0`.
   - `inmet`: catálogo de estações com coordenadas + normais climatológicas (temperatura média anual em °C e precipitação anual em mm). Cada hex recebe a estação mais próxima do seu centróide (distância geodésica em km), registrando a distância e respeitando estações desativadas quando houver flag.
   - `icmbio`: visitação em unidades de conservação federais (tratando registros `"não monitorado"` como `None`, não zero, e suportando UC em múltiplos municípios). **Maravilhas** = Top 30 UCs do Brasil por visitas + Top N maiores usinas (MW), portos (t) e universidades (matrículas) dos datasets já existentes, conforme regra determinística no YAML.
2. **Regras Civ, ADR e Integração 4X**:
   - Lentes `terreno`, `desmatamento`, `clima` e `maravilhas` registradas em `pipeline/civ/civ_rules.yaml` (com `source_id`, `ano_ref`, `unit` e `note`) e regra `maravilhas_rules` em YAML.
   - `docs/adr/0003-terreno-por-municipio.md` explicando a decisão de usar estatísticas municipais do MapBiomas/PRODES no lugar de rasters (memória/determinismo/sandbox offline).
   - Integração no frontend (`web/src/art/terrain.ts`, `web/src/art/sprites.ts`, `web/src/renderer.ts`, `web/src/main.ts`) para ler bioma/terreno real quando disponível (com fallback gracioso) e renderizar medalhões de `maravilha` no mapa 4X.
3. **Invariantes e Gates (TDD)**:
   - Testes de invariantes escritos antes do código (`tests/test_pr9_invariants.py`): soma das áreas por classe por município = área total ±1%; desempate determinístico; PRODES fora de cobertura = `None`; Top N de Maravilhas determinístico e idempotente entre execuções; `pipeline.sources` sem importar `grid`/`reconcile`/`civ`.
   - Validação final com `make check`, `make web-build`, `make verify`, `make e2e`, CI no GitHub e merge automático após aprovação.
