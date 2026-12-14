# PR 75 — Topbar de Linha Única, Seletor de 27 UFs, Lensbar Segmentada e Onboarding Enxuto (In Your Own Words)

- Compacta a `.topbar` em uma única linha no desktop (~52 px) movendo `#yields-bar` para faixa HUD translúcida sobre o mapa, removendo a cápsula `TURNO` e o jargão `"H3 res 3"`, mantendo wordmark destacado sem quebra de linha no mobile e substituindo a parede de botões por links planos nos 3 `.top-group`.
- Substitui o atalho fixo `"Ver SP (1:1)"` na visão Brasil pelo seletor neutro `"Explorar UF ▾"` com popover grade para todas as 27 UFs (e `"← Brasil (27 UFs)"` dentro de qualquer UF).
- Transforma os botões de lente rápida em controle segmentado contínuo, remove a caixa decorativa de `.legend-dir` mantendo `data-testid="legend-direction"`, e enxuga `welcomeCard.ts` (1 CTA primário + 3 passos sem prefixo numérico) e `tourCard.ts` (sem eyebrow `.tour-kicker`).
