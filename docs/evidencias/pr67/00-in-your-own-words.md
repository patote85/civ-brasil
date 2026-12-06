# PR 67 — Ficha do Estado (`State View`) & Busca Universal (In Your Own Words)

- **Busca Universal (`web/src/main.ts`)**: `renderSearchList` passa a incluir os **27 Estados (UFs)** por nome ou sigla (ex.: `Espírito Santo`, `ES`, `Minas Gerais`) antes dos resultados municipais, permitindo pular direto para qualquer UF com `Enter` ou clique.
- **Ficha Consolidada do Estado (`web/src/br/stateView.ts`)**: ao abrir qualquer UF, o usuário pode abrir/ver o perfil consolidado do Estado no drawer (`Populacao`, `PIB`, `PIB/hab`, `Área`, `Municípios`, ranking entre as 27 UFs e Top 5 cidades clicáveis da UF).
- **Testes (`web/src/pr67_state_view.test.ts`)**: validam a busca de Estados por nome/sigla e a renderização da Ficha do Estado.
