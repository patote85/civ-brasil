# ADR 0004 — Release Brasil (Arquitetura Final e Trade-offs)

- **Status:** Aceito (PR 12)
- **Contexto:** Conclusão da expansão do piloto de São Paulo para todo o território nacional (27 UFs, 5.570 municípios, 32.173 hexes H3 res 5 e 739 hexes H3 res 3).
- **Decisões consolidadas:**
  1. **Grade dupla H3 (res 3 Brasil + res 5 por UF sob demanda):** mantém o payload inicial leve e permite detalhamento estadual sem servidor nem banco de dados (zero Neon, R$ 0 de infraestrutura).
  2. **Camada Visual 4X 100% procedural em Canvas 2D + cache offscreen:** biomas regionais, costa náutica, fronteiras estaduais duplas e sprites desenhados em código determinístico (seed H3), preservando o Modo Atlas como alternativa analítica.
  3. **Estatísticas municipais no lugar de rasters (MapBiomas/PRODES):** garante conservação de área (`±1%`) com baixo consumo de memória e execução determinística offline.
  4. **Conselheiros determinísticos por regra YAML:** 5 conselheiros pré-gerados em JSON fatiado por UF, sem LLM em runtime e com varredura automática de termos proibidos.
  5. **Orçamento de performance travado no CI:** medianas de primeiro desenho, troca de lente e abertura do Explorer medidas em Playwright e verificadas em `pipeline/verify.py`.
- **Próximos passos (pós-v1):** ingestão opcional de séries anuais de infraestrutura (ANP/ANM/ANAC/BCB) e rios principais vetoriais sobre a camada 4X.
