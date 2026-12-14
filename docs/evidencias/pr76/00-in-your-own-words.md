# PR 76 — City Drawer & Perfil UF Editoriais + Botão "Cartão PNG" (In Your Own Words)

- Substitui gaiolas card-dentro-de-card no City Drawer e no Perfil UF por grades métricas tabulares com divisores `1px`, simetria sem 5º card órfão, abas limpas sublinhadas logo após `.city-header` e lista editorial de selos (`[data-testid="city-seals-bar"]`).
- Evolui o Termômetro Cívico (`civicRadar.ts`) com faixas semânticas (`high`/`mid`/`low`), marcador visual de referência em `50%` e título sem en-dash.
- Conecta o botão `[data-testid="btn-city-card-png"]` no cabeçalho do City Drawer em `cityView.ts`, `arranjoView.ts` e `main.ts` chamando `composeCityCardPng` (atualizado para Marine & Latão), e remove estilos inline em `stateView.ts`.
