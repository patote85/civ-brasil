# PR 55 — Melhorias de Navegação (N1–N5)

## Entendimento do problema
1. **N1 — Abas do City View:** `.city-tabs-bar` é inserida após selos, KPIs e Linha do Tempo, ficando abaixo da dobra no desktop e no mobile. Tornar `.city-tabs-bar` fixa (`position: sticky; top: 0`) e/ou posicionada logo após o cabeçalho melhora a troca imediata de abas sem precisar rolar.
2. **N2 — Topo desktop:** O grupo `Jogar e Camadas` tem muitos botões expostos simultaneamente; agrupar `Modo`, `Cidades` e `Pontos` em um menu `Exibir ▾` (preservando os IDs `#btn-mode`, `#btn-banners`, `#btn-points` e os atalhos `M`/`R` para compatibilidade total) reduz o ruído visual no topo.
3. **N3 — Mobile:** A barra de ações no mobile corta à direita sem indicação clara de rolagem horizontal, e o card de boas-vindas ocupa metade do mapa. Adicionar máscara/gradiente de rolagem na linha de ações e tornar o card de boas-vindas mais compacto no mobile (`<= 640px`).
4. **N4 — `?lente=` inválido:** Quando a URL traz `?lente=<inexistente>`, o app cai silenciosamente em `terreno` sem avisar o usuário. Exibir aviso claro em `#status` (`Lente "<id>" não encontrada; exibindo Terreno.`).
5. **N5 — Breadcrumb `Brasil › UF › Município`:** Exibir trilha navegável no subtítulo do topo (`#brand-subtitle`) permitindo voltar um nível com 1 clique (`Brasil` → `BR`, `UF` → mapa estadual sem City View).

## Critérios de sucesso e invariantes
- Todos os botões e atalhos existentes (`#btn-mode`, `#btn-banners`, `#btn-points`, `M`, `R`, `/`, `E`, `C`, `?`) continuam funcionando normalmente.
- `.city-tabs-bar` fica visível sem precisar rolar ou permanece `sticky` ao rolar o City View.
- `?lente=invalida` exibe mensagem explícita de fallback em `#status`.
- Breadcrumb reflete o escopo e cidade ativos e navega para cima ao clicar.
- `make check`, `make web-build`, `make verify` e CI passam sem regressões.
