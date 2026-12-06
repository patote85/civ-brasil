# PR 69 — Mobile Clean, Card Social de Cidade & Rankings Rápidos (In Your Own Words)

- **Card Social de Cidade (`composeCityCardPng` em `web/src/export/socialPng.ts`)**: gera um cartão editorial `1200×630` com nome da cidade, UF, população, PIB, PIB/hab e as 5 barras do Termômetro Cívico, pronto para compartilhamento no WhatsApp/X.
- **Anti-colisão Mobile & Subtítulo Limpo (`web/src/renderer.ts`, `web/src/styles.css`)**:
  - Em `drawHubs` no escopo `BR`, quando a largura da tela é `< 600px`, reduzimos o limite de placas simultâneas para evitar poluição sobre Maravilhas e estados vizinhos.
  - Em `styles.css` (`@media (max-width: 720px)`), `brand-subtitle` usa `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` para nunca quebrar um `3` órfão na linha de baixo.
- **Testes (`web/src/pr69_social_mobile.test.ts`)**: validam `composeCityCardPng` e as regras de estilo mobile.
