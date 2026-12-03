# PR 37 — `/in-your-own-words`

## Problema e objetivo do usuário
1. **Primeira visita sem orientação**: quem acessa o `civ-brasil` pela primeira vez encontra 13 botões na barra superior sem explicação do fluxo principal (trocar lentes, clicar em um hexágono para abrir o detalhe da cidade, ou buscar qualquer município).
2. **Busca presa ao escopo da UF**: dentro de uma UF (ex.: SP), buscar uma cidade de outro estado (ex.: Manaus ou Recife) retorna `"Nenhum município encontrado"`.
3. **Sem histórico de buscas recentes** e **sem aviso quando `?cidade=` ou `?uf=` na URL é inválido**.

## Solução
- **Cartão de Boas-Vindas (3 passos)** (`web/src/onboarding/welcomeCard.ts`):
  - Exibido uma única vez na primeira visita (persistido em `localStorage["civbr_welcomed"]`, e ocultado automaticamente em links profundos `?cidade=`/`?comparar=`/`?arranjo=`).
  - Mostra 3 passos objetivos com atalhos clicáveis: **1. Explore lentes** (abre popover/troca lente), **2. Busque sua cidade** (foca a busca nacional), **3. Clique no hexágono** (abre o City View 1:1).
- **Busca nacional em qualquer escopo** (`web/src/main.ts`):
  - Ao digitar na busca em qualquer UF, garante o carregamento de `explorer_br.json` e busca nos **5.570 municípios do Brasil**, exibindo a UF ao lado do nome e saltando automaticamente para a UF selecionada.
  - Salva até 5 buscas recentes em `localStorage["civbr_recent_searches"]` e as exibe quando o campo de busca está vazio.
- **Aviso de URL inválida**:
  - Se `?uf=` não existir em `BR_UF_NAMES` ou `?cidade=` não for encontrado, exibe aviso claro na barra de status (`#status`).
- **Testes**: `web/src/pr37_onboarding_search.test.ts` + E2E `PR 37` em `web/e2e/app.spec.ts`.
