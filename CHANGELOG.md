# Changelog

Todas as entregas notáveis do `civ-brasil` (PRs 1 a 12):

- **PR 1–4 (Piloto SP):** malha IBGE de São Paulo, grade H3 res 5 (1.091 hexes), reconciliação dasimétrica via Grade Estatística 1 km, 11 lentes temáticas, City View municipal, Explorer (645 municípios) e lentes sensíveis (TSE, IDHM/Gini, SSP-SP).
- **PR 5 (Almanaque & Produção SP):** catálogo oficial de fontes, URLs compartilháveis, CSP e headers de segurança em `vercel.json`.
- **PR 6 (Base Brasil):** 27 UFs, 5.570 municípios, 32.173 hexes H3 res 5 sob demanda, visão Brasil H3 res 3 (739 hexes) e Arranjos Populacionais do IBGE.
- **PR 7 (Fontes Nacionais):** Atlas da Violência (IPEA/FBSP), Bolsa Família (MDS), Saneamento (IBGE Censo 2022) e extensão nacional de RAIS, CNES, INEP, ANEEL, ANTAQ, TSE e IDHM/Gini.
- **PR 8 (Camada Visual 4X):** motor procedural em Canvas 2D inspirado no USA Civ (8 biomas, costa náutica, fronteiras estaduais, sprites de cidades/recursos, HUD 4X e galeria `dev-art.html`).
- **PR 9 (Terreno Real & Maravilhas):** loaders e reconciliação de MapBiomas, INPE PRODES, INMET e ICMBio (Maravilhas Top N), lentes no `civ_rules.yaml` e ADR 0003.
- **PR 10 (22 Lentes, Explorer BR & Arranjos):** catálogo das 22 lentes nacionais agrupadas, Explorer paginado para 5.570 municípios com filtros UF/Região e City View dos Arranjos Populacionais.
- **PR 11 (Conselheiros & Performance):** 5 Conselheiros determinísticos sem LLM fatiados por UF, cache offscreen da camada estática 4X e orçamento de performance travado no CI (`perf.json`).
- **PR 12 (Release Brasil & Revisão Geral):** documentação final, atribuição completa, ADR 0004 e suíte de invariantes/regressões pelos 4 eixos do poteto.
