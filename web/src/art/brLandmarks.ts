export interface BrRiver {
  readonly id: string;
  readonly name: string;
  readonly points: readonly (readonly [number, number])[];
}

export interface BrWonder {
  readonly id: string;
  readonly name: string;
  readonly uf: string;
  readonly kind: "natural" | "cultural" | "engenharia";
  readonly x: number;
  readonly y: number;
  readonly summary: string;
}

export const BR_RIVERS: readonly BrRiver[] = [
  {
    id: "amazonas",
    name: "Rio Amazonas",
    points: [
      [182, 195],
      [255, 190],
      [340, 182],
      [420, 165],
      [485, 128],
      [518, 118],
    ],
  },
  {
    id: "negro",
    name: "Rio Negro",
    points: [
      [238, 128],
      [292, 150],
      [340, 182],
    ],
  },
  {
    id: "tocantins",
    name: "Rio Tocantins",
    points: [
      [535, 345],
      [548, 285],
      [542, 220],
      [524, 156],
    ],
  },
  {
    id: "sao-francisco",
    name: "Rio São Francisco",
    points: [
      [592, 435],
      [624, 375],
      [648, 305],
      [690, 268],
      [735, 286],
    ],
  },
  {
    id: "parana",
    name: "Rio Paraná",
    points: [
      [516, 405],
      [496, 455],
      [464, 515],
      [452, 540],
    ],
  },
];

export const BR_WONDERS: readonly BrWonder[] = [
  {
    id: "cristo-redentor",
    name: "Cristo Redentor",
    uf: "RJ",
    kind: "cultural",
    x: 642,
    y: 482,
    summary: "Maravilha Cultural · Rio de Janeiro (Corcovado)",
  },
  {
    id: "cataratas-iguacu",
    name: "Cataratas do Iguaçu",
    uf: "PR",
    kind: "natural",
    x: 487,
    y: 533,
    summary: "Maravilha Natural · Parque Nacional do Iguaçu",
  },
  {
    id: "itaipu",
    name: "Usina de Itaipu",
    uf: "PR",
    kind: "engenharia",
    x: 485,
    y: 528,
    summary: "Infraestrutura · Maior geradora hidrelétrica binacional",
  },
  {
    id: "teatro-amazonas",
    name: "Teatro Amazonas",
    uf: "AM",
    kind: "cultural",
    x: 342,
    y: 182,
    summary: "Maravilha Cultural · Encontro dos Rios Negro e Solimões",
  },
  {
    id: "lencois-maranhenses",
    name: "Lençóis Maranhenses",
    uf: "MA",
    kind: "natural",
    x: 626,
    y: 180,
    summary: "Maravilha Natural · Dunas e lagoas interdunares (ICMBio)",
  },
  {
    id: "pantanal",
    name: "Pantanal",
    uf: "MS",
    kind: "natural",
    x: 441,
    y: 406,
    summary: "Maravilha Natural · Maior planície alagável contínua do planeta",
  },
  {
    id: "ouro-preto",
    name: "Ouro Preto",
    uf: "MG",
    kind: "cultural",
    x: 618,
    y: 434,
    summary: "Patrimônio Mundial · Conjunto histórico do Ciclo do Ouro",
  },
  {
    id: "pelourinho",
    name: "Centro Histórico de Salvador",
    uf: "BA",
    kind: "cultural",
    x: 696,
    y: 332,
    summary: "Patrimônio Mundial · Primeira capital e polo cultural atlântico",
  },
  {
    id: "chapada-diamantina",
    name: "Chapada Diamantina",
    uf: "BA",
    kind: "natural",
    x: 652,
    y: 330,
    summary: "Maravilha Natural · Cânions, grutas e nascentes do sertão baiano",
  },
  {
    id: "fernando-noronha",
    name: "Fernando de Noronha",
    uf: "PE",
    kind: "natural",
    x: 823,
    y: 190,
    summary: "Maravilha Natural · Arquipélago vulcânico e santuário marinho",
  },
];

export function pickBrWonder(
  worldX: number,
  worldY: number,
  maxDistWorld = 14,
): BrWonder | null {
  let best: BrWonder | null = null;
  let bestD = maxDistWorld;
  for (const w of BR_WONDERS) {
    const d = Math.hypot(w.x - worldX, w.y - worldY);
    if (d <= bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}
