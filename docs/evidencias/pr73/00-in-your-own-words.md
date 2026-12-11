# PR 73 — Sprites das Maravilhas no Mapa (`renderer.ts`) (In Your Own Words)

- Pré-carrega os 5 sprites PNG das Maravilhas (`cristo-redentor`, `cataratas-iguacu`, `teatro-amazonas`, `itaipu`, `fernando-noronha`) em `web/src/renderer.ts`.
- Quando `img.complete && img.naturalWidth > 0`, desenha o sprite isométrico no Canvas 2D na posição da Maravilha (com fallback automático para o losango geométrico enquanto carrega ou em ambiente headless).
- Ao carregar cada imagem, dispara `onSpriteLoad` / redesenho para aparecer imediatamente no mapa.
