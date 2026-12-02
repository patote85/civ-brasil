export interface BrasilTour {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly uf: string;
  readonly lensId: string;
  readonly camX: number;
  readonly camY: number;
  readonly camZ: number;
  readonly narrative: string;
  readonly sourceHint: string;
}

export const BRASIL_TOURS: readonly BrasilTour[] = [
  {
    id: "saneamento-abismo",
    title: "O Abismo do Saneamento",
    subtitle: "Brasil · Lente Saneamento",
    uf: "BR",
    lensId: "saneamento",
    camX: 520,
    camY: 320,
    camZ: 1.05,
    narrative:
      "A lente de Esgotamento Adequado escancara o contraste estrutural do país: enquanto o Sudeste concentra municípios acima de 80%, vastas faixas do Norte e Nordeste permanecem abaixo de 20%.",
    sourceHint: "IBGE · Censo Demográfico 2022 (SIDRA 6805)",
  },
  {
    id: "ouro-fluminense",
    title: "O Paradoxo do Ouro Fluminense",
    subtitle: "Rio de Janeiro · Lente Ouro (PIB/hab)",
    uf: "RJ",
    lensId: "ouro",
    camX: 560,
    camY: 360,
    camZ: 1.25,
    narrative:
      "No litoral norte do Rio de Janeiro, royalties e produção offshore elevam o PIB per capita a patamares europeus, contrastando com indicadores sociais moderados na mesma região.",
    sourceHint: "IBGE · PIB dos Municípios 2021",
  },
  {
    id: "fronteira-cerrado",
    title: "A Fronteira do Cerrado",
    subtitle: "Mato Grosso · Lente Produção (PIB Total)",
    uf: "MT",
    lensId: "producao",
    camX: 500,
    camY: 350,
    camZ: 1.15,
    narrative:
      "O eixo centro-norte de Mato Grosso combina baixa densidade demográfica com alta geração de riqueza agrícola, formando polos de PIB total em municípios de grande extensão.",
    sourceHint: "IBGE · PIB dos Municípios 2021",
  },
  {
    id: "polos-ciencia",
    title: "Polos de Ciência & Ensino",
    subtitle: "Brasil · Lente Ciência (INEP)",
    uf: "BR",
    lensId: "ciencia",
    camX: 560,
    camY: 440,
    camZ: 1.25,
    narrative:
      "Matrículas no Ensino Superior formam ilhas luminosas nas capitais e cidades universitárias médias, funcionando como verdadeiros campi de Ciência no tabuleiro brasileiro.",
    sourceHint: "INEP · Censo da Educação Superior",
  },
  {
    id: "dorsal-sp",
    title: "A Dorsal Paulista",
    subtitle: "São Paulo · Lente Produção (VAB Indústria)",
    uf: "SP",
    lensId: "producao",
    camX: 600,
    camY: 390,
    camZ: 1.35,
    narrative:
      "Do Grande ABC a Campinas, São José dos Campos e Ribeirão Preto, a malha hexagonal revela o corredor industrial e tecnológico mais adensado do país.",
    sourceHint: "IBGE / SEADE · VAB Industrial",
  },
  {
    id: "coracao-amazonico",
    title: "O Coração Amazônico",
    subtitle: "Amazonas · Lente Terreno (Biomas)",
    uf: "AM",
    lensId: "terreno",
    camX: 500,
    camY: 350,
    camZ: 1.05,
    narrative:
      "Manaus emerge como uma grande metrópole industrial cercada por milhões de quilômetros quadrados de floresta contínua, onde cada hexágono carrega baixa densidade e alta biodiversidade.",
    sourceHint: "MapBiomas · Cobertura do Solo & Censo 2022",
  },
];
