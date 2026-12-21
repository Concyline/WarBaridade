/**
 * BALANCE: todas as constantes PROVISÓRIAS de tropa e batalha.
 * Áureo valida os números; nenhuma regra em battle.ts tem número escondido.
 *
 * Unidades:
 * - tempo de batalha em milissegundos (sufixo `Ms`);
 * - distância em unidades do campo (900 x 520);
 * - tempo de aldeia em minutos (sufixo `Min`), a mesma unidade de `calculateRates` em game.ts.
 */
import { SPECIES, type Resources, type SpeciesId } from "./game";

export interface EspecieBalance {
  /** Pontos de vida em combate. */
  vida: number;
  /** Dano por golpe. */
  dano: number;
  /** Tempo entre golpes: quanto mais forte, mais lento. */
  intervaloAtaqueMs: number;
  /** 0 = corpo a corpo (encosta no alvo); acima disso, ataca de longe. */
  alcance: number;
  /** Deslocamento por segundo. */
  velocidade: number;
  /** Tamanho do corpo no campo. */
  raio: number;
  /** Peso na previsão de risco, na rendição e no saque padrão. */
  forca: number;
  /** Recarga do superpoder: quanto mais forte, maior. */
  recargaPoderMs: number;
  /** Preço do treino no Quartel. */
  custo: Resources;
  /** Tempo de treino. */
  treinoMin: number;
  /** Comida por minuto. Vem de game.ts, para existir um número só. */
  comidaPorMin: number;
  /** Camas no Alojamento e vagas na marcha. */
  vagas: number;
}

function comida(id: SpeciesId): number {
  const especie = SPECIES.find((item) => item.id === id);
  if (!especie) throw new Error(`Espécie sem cadastro em game.ts: ${id}`);
  return especie.foodPerAnimal;
}

/** Da mais fraca para a mais forte. Regra do GDD §3.1: mais forte = mais lento e mais caro. */
const especies: Record<SpeciesId, EspecieBalance> = {
  galinha: {
    vida: 170, dano: 6, intervaloAtaqueMs: 600, alcance: 0, velocidade: 78, raio: 17, forca: 20,
    recargaPoderMs: 8_000, custo: { patacas: 60, madeira: 0, comida: 30 }, treinoMin: 3,
    comidaPorMin: comida("galinha"), vagas: 1,
  },
  ovelha: {
    vida: 400, dano: 11, intervaloAtaqueMs: 900, alcance: 0, velocidade: 60, raio: 20, forca: 26,
    recargaPoderMs: 10_000, custo: { patacas: 100, madeira: 0, comida: 45 }, treinoMin: 4,
    comidaPorMin: comida("ovelha"), vagas: 1,
  },
  coruja: {
    vida: 165, dano: 11, intervaloAtaqueMs: 1_300, alcance: 200, velocidade: 62, raio: 18, forca: 27,
    recargaPoderMs: 12_000, custo: { patacas: 125, madeira: 50, comida: 40 }, treinoMin: 6,
    comidaPorMin: comida("coruja"), vagas: 1,
  },
  javali: {
    vida: 780, dano: 29, intervaloAtaqueMs: 1_800, alcance: 0, velocidade: 46, raio: 26, forca: 60,
    recargaPoderMs: 15_000, custo: { patacas: 340, madeira: 90, comida: 150 }, treinoMin: 10,
    comidaPorMin: comida("javali"), vagas: 2,
  },
  lobo: {
    vida: 600, dano: 38, intervaloAtaqueMs: 2_000, alcance: 0, velocidade: 92, raio: 24, forca: 62,
    recargaPoderMs: 16_000, custo: { patacas: 370, madeira: 60, comida: 160 }, treinoMin: 11,
    comidaPorMin: comida("lobo"), vagas: 2,
  },
  urso: {
    vida: 1_450, dano: 76, intervaloAtaqueMs: 3_200, alcance: 0, velocidade: 34, raio: 31, forca: 86,
    recargaPoderMs: 21_000, custo: { patacas: 640, madeira: 130, comida: 300 }, treinoMin: 16,
    comidaPorMin: comida("urso"), vagas: 3,
  },
};

export const BALANCE = {
  especies,

  /** Superpoder e fraqueza engraçada de cada espécie. */
  poderes: {
    galinha: {
      raio: 135, atordoaMs: 1_700,
      // fraqueza: o grito atrai quem está mais longe, e a coragem acaba logo depois
      atraiRaio: 260, atraiMs: 3_500,
      panicoChance: 0.3, panicoDepoisMs: 1_700, panicoMs: 2_400,
      panicoVida: 0.3, // abaixo desta fração da vida, entra em pânico (uma vez por luta)
      panicoAoVerQuedaChance: 0.15, panicoAoVerQuedaRaio: 90,
      panicoVelocidade: 1.3,
    },
    ovelha: {
      alcance: 160, casuloMs: 7_000, empurra: 95, atordoaMs: 1_000,
      // fraqueza: tosquiada depois do casulo
      tosquiadaMs: 6_000, danoTosquiada: 0.5, levaTosquiada: 1.3,
    },
    coruja: {
      vooMs: 5_000, danoVoo: 1.9, velocidadeVoo: 3.2, alcanceVoo: 70, reveladoAtordoaMs: 2_500,
      danoNoite: 1.25,
      // fraqueza: sono de dia
      lentidaoDia: 1.5, recargaDia: 1.2, cochiloChancePorSegundo: 0.12, cochiloMs: 1_300,
    },
    javali: {
      velocidade: 430, faixa: 44, dano: 95, atordoaMs: 1_500, desvia: 34,
      // fraqueza: só para na parede
      tontoMs: 2_800,
    },
    lobo: {
      raio: 200, duraMs: 6_000, dano: 1.3, rapidez: 1.4, corrida: 1.35, bonusLobo: 1.25,
      // fraqueza: atrai inimigos e, depois de `uivosLimpos`, sai rouco (metade do efeito)
      atraiRaio: 330, atraiMs: 4_000, uivosLimpos: 2, efeitoRouco: 0.5,
    },
    urso: {
      alcance: 120, dano: 330, atordoaMs: 2_600, recargaSemAlvo: 0.4,
      // fraqueza: MEL
      melRaio: 280, melCorrida: 1.8, comendoMs: 3_600, curaPorSegundo: 0.015, enjoaMs: 9_000,
      melPrimeiroMs: 9_000, melCadaMs: 15_000, melDuraMs: 14_000, melTerrenoMel: 0.55,
    },
  },

  batalha: {
    /** Fração da recarga já contando no início: ninguém abre a luta com o poder pronto. */
    recargaInicial: 0.5,
    /** A IA recarrega um pouco mais devagar e pensa a cada `iaPensaMs`. */
    recargaIa: 1.15, iaPensaMs: 600, iaReflexo: 0.35,
    /** Lado se rende quando a saúde da tropa cai abaixo disto. */
    rendicao: 0.12,
    /** Depois deste tempo todo golpe dói cada vez mais, para a luta não emperrar. */
    furiaEmMs: 55_000, furiaDobraEmMs: 15_000, limiteMs: 100_000,
    /** Vários fracos em volta de um forte: ele fica confuso e apanha mais (GDD §3.1). */
    cercoMinimo: 4, cercoLentidao: 1.35, cercoDano: 1.15,
    /** Terrenos especiais. */
    palicadaVida: 700, palicadaReduz: 0.35, emboscadaFracao: 0.25, emboscadaEmMs: 6_000, emboscadaDano: 3,
    /** Limite sugerido de vagas por marcha (a tela de preparação aplica). */
    vagasDaMarcha: 40,
    /** Trava técnica de bichos por lado na simulação. */
    maxBichosPorLado: 150,
  },

  /** Derrota cômica e leve (GDD §6.4). Dos que CAÍRAM na luta, quantos somem de vez. */
  resultado: {
    perdaVencedor: 0.35,
    perdaPerdedor: 0.6,
    /** "Vergonha": fraqueza temporária leve de quem perdeu. */
    vergonhaForca: 0.9, vergonhaMin: 15,
    /** Saque padrão por ponto de força do vencido, quando o território não informa um. */
    saquePorForca: { patacas: 1, madeira: 0.7, comida: 0.6 } satisfies Resources,
    /** Defesa vitoriosa cata só parte das Patacas que o atacante deixou cair. */
    saqueDefesa: 0.5,
    eventosNoRelatorio: 12,
  },
} as const;
