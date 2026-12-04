# PR 51 — Poteto Hardening: Property Tests & Invariantes Formais

## Entendimento do problema
Seguindo o checklist pós-sequência de PRs (`@poteto`):
- Transformar cada classe de bug corrigida nos PRs 19–50 em testes de propriedade e invariantes exaustivos (Python + TypeScript).
- Verificar invariantes globais em todos os 5.570 municípios, 27 cartogramas 1:1, 739 hexes H3 res 3, 26 lentes e round-trip de URL.

## Critério de aceite
- `tests/test_pr51_property_invariants.py` e `web/src/pr51_property_invariants.test.ts` passando sem falhas.
- `make check`, `make web-build` (`< 180.000 B`), `make verify`, `make e2e` e CI verdes.
