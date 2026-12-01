# PR 21 — Tours Guiados ("Histórias do Brasil") & Cartão Social PNG 1600×900

## Problema
1. **Descoberta guiada no primeiro acesso:** ao abrir o mapa do Brasil, usuários não analistas podem não saber quais lentes e regiões revelam contrastes marcantes da geografia e economia brasileira.
2. **Compartilhamento visual (PNG):** hoje o botão `Baixar imagem 1600×900 PNG` exporta apenas o canvas cru do mapa, sem título do recorte, lente ativa, fonte oficial ou marca do projeto.

## Solução
1. **Tours Guiados — Histórias do Brasil (`web/src/tours/tours.ts`, `web/src/tours/tourCard.ts`):**
   - 6 histórias curadas e determinísticas (*O Abismo do Saneamento*, *O Paradoxo do Ouro Fluminense*, *A Fronteira do Cerrado*, *Polos de Ciência & Ensino Superior*, *Dorsal Industrial SP–Sul*, *Coração Amazônico*), cada uma com escopo (`BR` ou UF), lente, câmera (`x, y, zoom`), narrativa objetiva e fonte.
   - Botão **`Histórias`** na topbar que abre um cartão flutuante discreto (`#tour-card`) com seletor de história e botões **Anterior / Próxima / Fechar**, aplicando escopo, lente e câmera ao navegar.
2. **PNG Social Editorial (`web/src/export/socialPng.ts`):**
   - `composeSocialPng(sourceCanvas, meta)` compõe imagem `1600×900` com cabeçalho editorial (`civ-brasil` · escopo · lente ativa), mapa enquadrado sem distorção e rodapé com fonte oficial, ano de referência e URL `civ-brasil.vercel.app`.

## Critérios de aceite
- Testes Vitest em `web/src/pr21_tours_social.test.ts` validando as 6 histórias (campos obrigatórios, câmeras válidas), navegação do cartão de tour e dimensões/metadados do `composeSocialPng`.
- Teste E2E em `web/e2e/app.spec.ts` abrindo `Histórias`, avançando para a próxima história e verificando mudança de lente/escopo.
- `make check`, `make web-build`, `make verify` e `make e2e` passando.
