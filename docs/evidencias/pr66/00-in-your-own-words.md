# PR 66 — Qualidade de Dados, Unidades, Higienização SICONFI e Taxas Justas (In Your Own Words)

- **Formatação e Unidades Explícitas (`web/src/data.ts`, `cityView.ts`, `arranjoView.ts`)**:
  - `formatPtBrCompact` passa a exibir unidades explícitas para `/100 hab` (`acessos/100 hab`), `/1k nasc.` (`por mil nasc.`), `vagas` (com sinal `+` quando positivo) e `% a.a.` (com sinal `+` quando positivo).
  - `C&T / hab (STN)` só é exibido no card quando o município reporta valor (evitando `—` em 92,3% das cidades).
- **Higienização de Outliers Contábeis**:
  - Em `explorer_br.json` (e no pipeline), municípios com declaração SICONFI incompleta (`receita_pc < R$ 1.000` e `autonomia_fiscal_pct >= 95%`, como Epitaciolândia, Confins e Peabiru) têm `autonomia_fiscal_pct` higienizada para `null` para não liderarem falsamente rankings nacionais.
- **Categorização de Lentes (`lenses_index.json`)**:
  - Atribuição de `group` às 4 lentes que estavam órfãs (`crescimento` → `Pessoas`, `alfabetizacao` → `Serviços`, `idade_mediana` → `Pessoas`, `desmatamento` → `Território`).
- **Taxas Justas por Habitante**:
  - Helpers determinísticos em `data.ts` para `Leitos / 1.000 hab`, `Empregos Formais / 100 hab` e `Bolsa Família / 1.000 hab` exibidos nos cards do City View.
