# PR 32 — `/in-your-own-words`

## Problema e objetivo do usuário
Hoje os 80 maiores municípios de SP usam o layout estruturado de `renderCityView` (`web/src/city-view/cityView.ts`), com cabeçalho tipográfico limpo (`.city-header`), cards de destaque (`.city-stats-grid` / `.city-stat-card`) e seções temáticas organizadas (`.city-section` / `.city-section-title` + `.city-footer`). Já os outros 5.490 municípios do Brasil (inclusive Mongaguá, Peruíbe, Rio de Janeiro, Salvador, Curitiba, Brasília etc.) usam `renderBrMunView` (`web/src/city-view/arranjoView.ts`), que despeja 21 KPIs em um bloco plano e visualmente inferior (`.city-kpis`).

O objetivo é unificar o layout de detalhes de **todos os 5.570 municípios** usando exatamente o mesmo design visual, hierarquia de cards e seções temáticas do Top 80.

## Solução
- Refatorar `renderBrMunView` em `web/src/city-view/arranjoView.ts` para usar os mesmos componentes visuais e classes CSS de `renderCityView` (`.city-header`, `.city-title`, `.city-subtitle`, `.city-rank-badge`, `.city-stats-grid`, `.city-stat-card`, `.city-section`, `.city-section-title`, `.city-footer`).
- Agrupar os indicadores nacionais em seções claras e escaneáveis:
  1. Destaque principal (População 2022, Ouro / PIB, PIB per capita, Vínculos RAIS)
  2. Finanças Públicas & Dinamismo (SICONFI · Novo CAGED · STN)
  3. Ciência, Educação & Saúde (INEP · CNES · DATASUS)
  4. Infraestrutura, Conectividade & Ambiente (ANATEL · IBGE · ANAC · INPE)
  5. Indicadores Cívicos, Sociais & Segurança (TSE · IPEA · Ipeadata)
  6. Eleições — Executivo (TSE)
  7. Conselheiros do Civ
  8. Arranjo Populacional (quando aplicável) + rodapé de fontes oficiais.
- Manter compatibilidade com todos os `data-testid` e botões existentes (`#btn-close-br-mun`, `[data-testid="btn-city-compare"]`, `[data-testid="city-rank-badge"]`, `[data-testid="tse-elections-section"]`, `[data-testid="conselheiros-list"]`).
- Adicionar teste unitário em `web/src/pr32_unified_city_view.test.ts` garantindo paridade de estrutura visual (`.city-header`, `.city-stats-grid`, `.city-stat-card`, `.city-section`, `.city-footer`) para municípios fora do Top 80.
