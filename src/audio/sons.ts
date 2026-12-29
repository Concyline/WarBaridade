/**
 * Receitas de som do WarBaridade: só dados, sem Web Audio. Quem toca é audio.ts.
 *
 * Um som é uma lista de notas. Para mudar um timbre, mexa aqui; não precisa saber Web Audio.
 * Volumes e timbres são PROVISÓRIOS até Áureo ouvir e validar.
 */
import type { AjudanteId, SpeciesId } from "../core/game";
import type { VilaoId } from "../core/viloes";

export interface Nota {
  /** "ruido" = chiado (poeira, sopro, ronco); o resto é a forma da onda. */
  onda: "sine" | "square" | "sawtooth" | "triangle" | "ruido";
  /** Pontos [segundo, Hz]. A nota desliza de um para o outro. O ruído ignora. */
  curva?: ReadonlyArray<readonly [number, number]>;
  /** Duração em segundos. */
  dura: number;
  /** De 0 a 1, antes do volume geral. */
  volume: number;
  /** Quando começa, em segundos. */
  em?: number;
  /** Tremor da altura: [vezes por segundo, Hz para cima e para baixo]. */
  vibrato?: readonly [number, number];
  /** Liga e desliga rápido (vezes por segundo): é o que faz roncar e rosnar. */
  tremor?: number;
  filtro?: readonly ["lowpass" | "bandpass" | "highpass", number, number?];
}

export type Som = readonly Nota[];

export type EfeitoId =
  // telas
  | "clique" | "negado" | "moeda" | "aviso"
  // aldeia
  | "construcao" | "obraPronta" | "treinoPronto"
  // batalha
  | "golpe" | "flecha" | "boing" | "parede" | "abraco" | "caiu"
  | "vitoria" | "derrota"
  // fraquezas
  | "panico" | "sono" | "comendo"
  // diplomacia
  | "acordo" | "traicao";

/** Volume geral quando não está mudo. */
export const VOLUME_GERAL = 0.35;
/** Tempo mínimo entre dois sons iguais, em ms. Sem isto, três bichos caindo juntos viram um trovão. */
export const ESPERA_MS: Partial<Record<EfeitoId, number>> & { padrao: number; especie: number } = {
  padrao: 80, especie: 300, golpe: 110, flecha: 120, caiu: 130, panico: 900, sono: 1_600, comendo: 1_500,
};

const melodia = (
  notas: readonly number[], passo: number, onda: Nota["onda"], volume: number, inicio = 0,
): Nota[] =>
  notas.map((hz, i) => ({
    onda, volume, curva: [[0, hz]], em: inicio + i * passo, dura: i === notas.length - 1 ? passo * 3 : passo * 1.1,
  }));

/** Som-assinatura: dá para reconhecer cada bicho de olhos fechados (GDD §12). */
export const SONS_ESPECIE: Record<SpeciesId, Som> = {
  /** có-có-có-CÓÓÓ! */
  galinha: [
    ...[0, 0.13, 0.26].map((em): Nota => ({
      onda: "square", curva: [[0, 620], [0.07, 480]], dura: 0.09, volume: 0.4, em, filtro: ["bandpass", 1_500, 2],
    })),
    { onda: "square", curva: [[0, 560], [0.14, 1_050], [0.5, 700]], dura: 0.52, volume: 0.6, em: 0.4, vibrato: [22, 40], filtro: ["bandpass", 1_600, 2] },
  ],
  /** béééé, tremido */
  ovelha: [
    { onda: "sawtooth", curva: [[0, 400], [0.12, 440], [0.8, 360]], dura: 0.85, volume: 0.5, vibrato: [9, 34], filtro: ["bandpass", 950, 2.5] },
  ],
  /** hu... huuuu */
  coruja: [
    { onda: "sine", curva: [[0, 430], [0.2, 390]], dura: 0.24, volume: 0.55 },
    { onda: "sine", curva: [[0, 450], [0.15, 470], [0.7, 340]], dura: 0.72, volume: 0.6, em: 0.34, vibrato: [6, 8] },
  ],
  /** ronc, ronc, ronc */
  javali: [0, 0.22, 0.44].flatMap((em): Nota[] => [
    { onda: "sawtooth", curva: [[0, 95], [0.18, 70]], dura: 0.2, volume: 0.6, em, tremor: 28, filtro: ["lowpass", 700, 3] },
    { onda: "ruido", dura: 0.18, volume: 0.16, em, tremor: 30, filtro: ["bandpass", 500, 2] },
  ]),
  /** auuuuUUUuuu, com um segundo lobo lá longe */
  lobo: [
    { onda: "triangle", curva: [[0, 260], [0.35, 620], [1, 640], [1.6, 380]], dura: 1.65, volume: 0.5, vibrato: [5.5, 12] },
    { onda: "sine", curva: [[0, 390], [0.4, 820], [1.4, 520]], dura: 1.4, volume: 0.14, em: 0.12, vibrato: [5, 10] },
  ],
  /** GRRROOOAR e um "hmm" de barriga cheia */
  urso: [
    { onda: "sawtooth", curva: [[0, 80], [0.25, 130], [1, 48]], dura: 1.05, volume: 0.7, tremor: 19, filtro: ["lowpass", 520, 4] },
    { onda: "ruido", dura: 0.9, volume: 0.35, tremor: 21, filtro: ["lowpass", 420, 2] },
    { onda: "triangle", curva: [[0, 120], [0.18, 150], [0.4, 105]], dura: 0.42, volume: 0.45, em: 1.12 },
  ],
};

/** As vozes dos quatro vilões. Os servos falam com a voz do chefe deles. */
export const SONS_VILAO: Record<VilaoId, Som> = {
  /** Ganso: HONC! honc, HONC! */
  ganso: [[0, 1], [0.26, 0.7], [0.5, 1.15]].map(([em, f]): Nota => ({
    onda: "sawtooth", curva: [[0, 300 * f!], [0.06, 390 * f!], [0.2, 250 * f!]], dura: 0.22, volume: 0.6, em: em!, filtro: ["bandpass", 1_150, 3],
  })),
  /** Tatu: o casco rola e raspa no chão */
  tatu: [0, 0.13, 0.25, 0.36, 0.46, 0.55].flatMap((em): Nota[] => [
    { onda: "triangle", curva: [[0, 260], [0.05, 120]], dura: 0.08, volume: 0.5, em },
    { onda: "ruido", dura: 0.07, volume: 0.2, em, filtro: ["bandpass", 900, 2] },
  ]),
  /** Urubu: krááá, rouco */
  urubu: [
    { onda: "sawtooth", curva: [[0, 520], [0.2, 610], [0.6, 330]], dura: 0.62, volume: 0.4, tremor: 34, filtro: ["bandpass", 1_700, 2] },
    { onda: "ruido", dura: 0.5, volume: 0.14, tremor: 34, filtro: ["bandpass", 2_100, 2] },
  ],
  /** Tamanduá: um sorvo comprido de língua e um "hmpf" */
  tamandua: [
    { onda: "sine", curva: [[0, 240], [0.3, 900], [0.36, 300]], dura: 0.38, volume: 0.35 },
    { onda: "ruido", dura: 0.34, volume: 0.2, filtro: ["bandpass", 1_600, 3] },
    { onda: "sawtooth", curva: [[0, 95], [0.2, 125], [0.5, 60]], dura: 0.55, volume: 0.6, em: 0.42, filtro: ["lowpass", 460, 4] },
  ],
};

/** As vozes dos seis ajudantes, para quando a pessoa toca neles na vila. */
export const SONS_AJUDANTE: Record<AjudanteId, Som> = {
  /** capivara: hum baixinho e calmo */
  capivara: [
    { onda: "sine", curva: [[0, 185], [0.5, 165]], dura: 0.55, volume: 0.4, vibrato: [4, 6], filtro: ["lowpass", 700, 1] },
    { onda: "ruido", dura: 0.3, volume: 0.1, em: 0.08, filtro: ["lowpass", 600, 1] },
  ],
  /** castor: roendo madeira, toc toc toc */
  castor: [0, 0.11, 0.22, 0.33, 0.44].flatMap((em): Nota[] => [
    { onda: "triangle", curva: [[0, 320], [0.04, 180]], dura: 0.06, volume: 0.35, em },
    { onda: "ruido", dura: 0.05, volume: 0.16, em, filtro: ["bandpass", 1_600, 1] },
  ]),
  /** esquilo: guinchos fininhos */
  esquilo: [0, 0.12, 0.24].map((em): Nota => ({
    onda: "square", curva: [[0, 1_700], [0.06, 2_400], [0.1, 1_900]], dura: 0.11, volume: 0.28, em, filtro: ["bandpass", 2_400, 1.5],
  })),
  /** jumento: iôôô, descendo e reclamando */
  jumento: [
    { onda: "sawtooth", curva: [[0, 310], [0.35, 260], [0.7, 180], [1, 240]], dura: 1.05, volume: 0.4, tremor: 16, filtro: ["bandpass", 800, 2] },
  ],
  /** macaco: tagarelice rápida */
  macaco: [0, 0.09, 0.18, 0.27, 0.36, 0.45].map((em): Nota => ({
    onda: "square", curva: [[0, 700 - em * 500], [0.05, 520 - em * 400]], dura: 0.07, volume: 0.3, em, filtro: ["bandpass", 1_300, 2],
  })),
  /** preguiça: bocejo bem devagar */
  preguica: [
    { onda: "sine", curva: [[0, 520], [0.8, 380], [1.3, 300]], dura: 1.35, volume: 0.38, filtro: ["lowpass", 900, 1] },
    { onda: "ruido", dura: 0.8, volume: 0.08, em: 0.15, filtro: ["lowpass", 500, 1] },
  ],
};

const martelada = (em: number): Nota[] => [
  { onda: "triangle", curva: [[0, 900], [0.05, 300]], dura: 0.07, volume: 0.4, em },
  { onda: "ruido", dura: 0.05, volume: 0.16, em, filtro: ["bandpass", 2_200, 1] },
];

export const SONS_EFEITO: Record<EfeitoId, Som> = {
  clique: [{ onda: "triangle", curva: [[0, 520], [0.05, 340]], dura: 0.06, volume: 0.25 }],
  negado: [{ onda: "square", curva: [[0, 170], [0.15, 110]], dura: 0.18, volume: 0.15 }],
  moeda: [
    { onda: "square", curva: [[0, 988]], dura: 0.07, volume: 0.14 },
    { onda: "square", curva: [[0, 1_319]], dura: 0.22, volume: 0.14, em: 0.07 },
  ],
  aviso: melodia([392, 392, 523], 0.13, "sawtooth", 0.2),

  /** toc, toc, toc: a obra começou */
  construcao: [0, 0.16, 0.32].flatMap(martelada),
  /** toc, toc, ta-dá! */
  obraPronta: [...[0, 0.12].flatMap(martelada), ...melodia([523, 659, 784], 0.09, "triangle", 0.35, 0.28)],
  treinoPronto: [
    { onda: "ruido", dura: 0.12, volume: 0.16, filtro: ["highpass", 3_000, 1] },
    ...melodia([392, 523, 392, 523], 0.1, "square", 0.13, 0.08),
  ],

  golpe: [
    { onda: "ruido", dura: 0.07, volume: 0.2, filtro: ["bandpass", 1_400, 1] },
    { onda: "sine", curva: [[0, 190], [0.06, 110]], dura: 0.08, volume: 0.26 },
  ],
  flecha: [{ onda: "ruido", dura: 0.13, volume: 0.7, filtro: ["bandpass", 2_600, 2] }],
  /** mola */
  boing: [{ onda: "sine", curva: [[0, 150], [0.08, 480], [0.2, 210], [0.45, 330]], dura: 0.5, volume: 0.5, vibrato: [24, 60] }],
  parede: [
    { onda: "sine", curva: [[0, 240], [0.14, 90]], dura: 0.2, volume: 0.8 },
    { onda: "ruido", dura: 0.08, volume: 0.3, filtro: ["lowpass", 900, 1] },
    ...[0, 0.1, 0.2].map((em): Nota => ({ onda: "sine", curva: [[0, 1_700 - em * 1_500]], dura: 0.14, volume: 0.12, em: 0.22 + em })),
  ],
  abraco: [
    { onda: "ruido", dura: 0.16, volume: 0.35, filtro: ["lowpass", 500, 1] },
    { onda: "square", curva: [[0, 300], [0.12, 90]], dura: 0.16, volume: 0.22, em: 0.06, filtro: ["lowpass", 900, 1] },
  ],
  /** puf: bicho tonto saindo de cena, nunca um som de dor */
  caiu: [
    { onda: "ruido", dura: 0.16, volume: 0.2, filtro: ["bandpass", 900, 1] },
    { onda: "sine", curva: [[0, 700], [0.18, 260]], dura: 0.18, volume: 0.12, em: 0.03 },
  ],
  vitoria: [
    ...melodia([523, 659, 784, 659, 784, 1_047], 0.13, "square", 0.18),
    ...melodia([262, 330, 392, 330, 392, 523], 0.13, "triangle", 0.35),
  ],
  /** uó, uó, uó, uóóóó */
  derrota: [392, 370, 349, 311].map((hz, i): Nota => {
    const ultima = i === 3;
    return {
      onda: "sawtooth", curva: [[0, hz], [ultima ? 0.9 : 0.26, hz * (ultima ? 0.88 : 0.97)]],
      dura: ultima ? 1 : 0.3, volume: 0.28, em: i * 0.32, filtro: ["lowpass", 1_100, 2],
      ...(ultima ? { vibrato: [6, 10] as const } : {}),
    };
  }),

  panico: [0, 0.08, 0.16, 0.24, 0.32].map((em, i): Nota => ({
    onda: "square", curva: [[0, 820 + (i % 2) * 260], [0.06, 640]], dura: 0.07, volume: 0.45, em, filtro: ["bandpass", 1_700, 2],
  })),
  /** rooonc... fiiiu */
  sono: [
    { onda: "sawtooth", curva: [[0, 85], [0.5, 110]], dura: 0.5, volume: 0.22, tremor: 22, filtro: ["lowpass", 480, 3] },
    { onda: "sine", curva: [[0, 1_250], [0.5, 620]], dura: 0.5, volume: 0.09, em: 0.6 },
  ],
  /** nhac, nhac, nhac */
  comendo: [0, 0.2, 0.4].flatMap((em): Nota[] => [
    { onda: "ruido", dura: 0.07, volume: 0.2, em, filtro: ["bandpass", 1_100, 2] },
    { onda: "sine", curva: [[0, 230], [0.07, 330]], dura: 0.08, volume: 0.2, em: em + 0.04 },
  ]),

  acordo: melodia([523, 659, 784], 0.12, "triangle", 0.4),
  traicao: melodia([330, 311, 233], 0.18, "sawtooth", 0.25),
};

/** Duração total de um som, em segundos. */
export const duracao = (som: Som): number => Math.max(...som.map((n) => (n.em ?? 0) + n.dura));
