# PR 16 — Conselheiros Globais (Briefing BR/UF) & Seletor de Lentes `usaciv` (`Lentes ▾`)

## Entendimento do Problema
Até aqui, os Conselheiros do `civ-brasil` só aparecem após clicar em um município específico, enquanto a barra de lentes exibe todos os 15 botões lado a lado ocupando grande largura horizontal. No `usaciv`, há um botão global **Advisors** na topbar que sintetiza o país/estado em eixos estratégicos com salto rápido para cidades, e a barra de lentes mantém apenas os atalhos principais visíveis + um menu dropdown agrupado (`Lenses ▾`) com descrição de cada lente.

## Objetivo
1. Criar o painel global **Conselheiros (`web/src/advisors/advisorsModal.ts`)**, acessível pelo botão `Conselheiros` na topbar, gerando deterministicamente 6 briefings (*Economia*, *Demografia*, *Trabalho & Produção*, *Educação & Ciência*, *Saúde & Saneamento*, *Sociedade & Segurança*) para o escopo ativo (`BR` ou qualquer UF) a partir dos dados já existentes (`explorer_br.json` / `explorer.json`), com clique nos destaques municipais para saltar direto no mapa.
2. Adotar o padrão `usaciv` no seletor de lentes (`web/src/ui.ts`): exibir até 5 lentes rápidas na barra principal + botão `Mais lentes ▾` abrindo um popover agrupado por eixo com descrição de 1 linha para cada lente, preservando `[data-lens-id]` e o atalho `L` / `Shift+L`.
3. Validar com testes unitários (`web/src/pr16_advisors_lenses.test.ts`) e E2E (`web/e2e/app.spec.ts`).
