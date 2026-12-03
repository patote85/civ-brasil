# PR 40 — Correções da rodada (P0)

## Entendimento do problema
A validação de 03/12/2026 apontou regressões e atritos imediatos após os PRs 35–39:
1. **Cor da lente apagada (`renderer.ts`)**: em modo Civ com lente temática ligada, o terreno continuava com opacidade total e a camada da lente foi reduzida para `0.26`, deixando a cor do indicador ilegível. Precisamos suavizar a textura do terreno sob lentes temáticas e subir a opacidade da lente para `≥ 0.68`.
2. **Lente Comida vazia em SP**: o atalho `Comida` em SP abre 645 hexes `"Sem dado"` e legenda `"R$ 0 – R$ 0"`. Precisamos popular a lente com os dados reais de VAB Agro (`vab_agro_mil`) ou ocultar o atalho quando não houver dados disponíveis.
3. **Faixas `"0 – 0"` em lentes esparsas (ex.: Ciência no MT)**: quando o mínimo (`0`) se repete em `> 20%` dos municípios, os quantis colapsam. Precisamos criar uma faixa explícita `"Zero"` (ou `"0"`) e calcular os quantis apenas sobre os valores `> 0`.
4. **Selo normativo indevido em totais**: lentes de soma/volume (`PIB total`, `admissões`, `matrículas`, `Comida`) devem mostrar `"● Descritivo"` em vez de `"▲ Maior é melhor"`, reservando `▲/▼` para taxas e índices.
5. **Câmera por link `?uf=XX&cidade=<cd_mun>`**: sem `x`/`y` na URL, a câmera fica na UF inteira e deixa a cidade na borda (ex.: Santos). Deve centralizar no hex do município com `z = 2.8`, como na busca.
6. **Faxina de textos e busca vazia**: remover `"grade H3 res 5"` da nota da lente Cidadãos em SP e evitar despejar toda a lista alfabética de municípios da UF abaixo das buscas recentes quando o campo de busca está vazio.

## Critério de aceite
- Testes unitários e E2E validando todos os 6 pontos (incluindo Santos/Praia Grande por link, Ciência no MT sem `"0 – 0"`, Comida em SP sem `"Sem dado"`, contraste de homicídios e `make check` / `make web-build` / `make verify` / `make e2e` verdes).
