# PR 19 — Seleção Completa e Espacialmente Precisa de Cidades por Hexágono

## Problema
Relato do usuário testando a Baixada Santista (Itanhaém e região) em SP:
1. **Quadrantes que não abrem nenhuma cidade:** em SP, o clique em hexágonos buscava apenas em `sp/cities.json` (que contém só as 80 maiores cidades de SP). Os outros 565 municípios existem em `sp/explorer.json`, mas 768 dos 1.091 hexágonos de SP (70,4%) não continham nenhuma das 80 cidades e ficavam mudos ao clicar (ex.: Peruíbe, Bertioga, Itariri, Iguape).
2. **Quadrantes vizinhos abrindo a mesma cidade ou cidade distante:** quando um hexágono H3 res 5 intersecta múltiplos municípios (ex.: `['Itanhaém', 'Mongaguá', 'São Paulo']` ou `['Itanhaém', 'Pedro de Toledo', 'Peruíbe']`), o clique escolhia apenas pela maior população (e em SP apenas entre o top 80), fazendo hexes da Baixada Santista abrirem São Paulo ou repetirem Itanhaém em vários quadrantes, sem oferecer como alternar para os demais municípios daquele hexágono.

## Solução
1. Exportar `rankHexMunicipalities(hexX, hexY, munNames, rows)` em `web/src/data.ts`: ordena os municípios presentes no hexágono pela menor distância euclidiana entre `(row.x, row.y)` e `(hexX, hexY)` (desempatando por população decrescente).
2. No clique em hexágono em SP (`web/src/main.ts`): usar `rankHexMunicipalities` sobre todos os 645 municípios de `explorerData` (100% de cobertura — zero hexes mudos). Se o município escolhido estiver em `cities.json`, abrir `openCityView`; caso contrário, abrir `openBrMunView` com os indicadores completos do município.
3. No clique em hexágono nas demais 26 UFs (`inspectBrMun`): usar o mesmo `rankHexMunicipalities` com `(grid.cx[pickedHex], grid.cy[pickedHex])`.
4. Quando o hexágono clicado intersecta 2+ municípios, renderizar no topo do `#city-drawer` um seletor de chips clicáveis (`[data-testid="hex-mun-switcher"]`) listando todos os municípios daquele hexágono em ordem de proximidade, permitindo alternar entre eles com 1 clique.

## Critérios de aceite
- 100% dos 1.091 hexágonos de SP abrem uma cidade ao clicar (0 hexes mudos).
- Na Baixada Santista, hexes de Peruíbe, Mongaguá, Bertioga, Guarujá, Praia Grande, São Vicente, Santos e Itanhaém abrem a cidade correspondente mais próxima e exibem os demais municípios do hexágono como chips clicáveis.
- `make check`, `make web-build`, `make verify` e `make e2e` passando.
