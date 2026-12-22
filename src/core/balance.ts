/**
 * BALANCE: todas as constantes PROVISÓRIAS de aldeia, tropa, batalha, mapa, diplomacia e players de IA.
 * Áureo valida os números; nenhuma regra em village.ts, battle.ts, world.ts, diplomacy.ts ou ai.ts tem número escondido.
 * (Custo de obra e produção dos prédios ficam em game.ts, que não pode importar este arquivo.)
 *
 * Unidades:
 * - tempo de batalha em milissegundos (sufixo `Ms`);
 * - distância em unidades do campo (900 x 520);
 * - tempo de aldeia em minutos (sufixo `Min`), a mesma unidade de `calculateRates` em game.ts.
 */
import { SPECIES, type BuildingId, type Resources, type SpeciesId } from "./game";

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
    vida: 660, dano: 38, intervaloAtaqueMs: 2_000, alcance: 0, velocidade: 92, raio: 24, forca: 62,
    recargaPoderMs: 16_000, custo: { patacas: 370, madeira: 60, comida: 160 }, treinoMin: 11,
    comidaPorMin: comida("lobo"), vagas: 2,
  },
  urso: {
    vida: 1_450, dano: 76, intervaloAtaqueMs: 3_200, alcance: 0, velocidade: 34, raio: 31, forca: 86,
    recargaPoderMs: 21_000, custo: { patacas: 640, madeira: 130, comida: 300 }, treinoMin: 16,
    comidaPorMin: comida("urso"), vagas: 3,
  },
};

/** Minutos da obra que leva o prédio do nível 1 ao 2. */
const obraMin: Record<BuildingId, number> = {
  commandCenter: 5, barracks: 3, farm: 2, sawmill: 2, mint: 2, housing: 3,
};
/** Nível do Quartel que libera cada espécie. */
const quartelMinimo: Record<SpeciesId, number> = {
  galinha: 1, ovelha: 1, coruja: 1, javali: 2, lobo: 2, urso: 3,
};

export const BALANCE = {
  especies,

  /** Filas, tempos e camas da vila do jogador (village.ts). */
  aldeia: {
    obraMin,
    /** Cada nível multiplica o tempo da obra por isto. */
    obraCresce: 1.6,
    /** Obras na fila, contando a que está em andamento. */
    filaDeObras: 3,
    /** Vagas na fila de treino = base + nível do Quartel. */
    filaDeTreino: 3,
    quartelMinimo,
    /** Cada nível do Quartel acima do 1 corta esta fração do tempo de treino. */
    quartelRapidez: 0.07,
    /** Vagas de tropa = base + porNivel x nível do Alojamento. */
    vagasBase: 16, vagasPorNivel: 8,
  },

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
      danoNoite: 1.15,
      // fraqueza: sono de dia
      lentidaoDia: 1.3, recargaDia: 1.2, cochiloChancePorSegundo: 0.12, cochiloMs: 1_300,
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
    cercoMinimo: 4, cercoLentidao: 1.35, cercoDano: 1.3,
    /** Terrenos especiais. */
    palicadaVida: 700, palicadaReduz: 0.35, emboscadaFracao: 0.25, emboscadaEmMs: 9_000, emboscadaDano: 3,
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

  /** Trabalhar ou lutar é uma escolha (descanso.ts). */
  descanso: {
    /** Quem atacou só ataca de novo depois disto. Enquanto isso, pode trabalhar e defender. */
    depoisDoAtaqueMin: 30,
    /** Tempo entre largar o trabalho e estar pronto para a luta. */
    largarTrabalhoMin: 5,
    /** Força (vida e dano) da tropa que luta com a comida zerada. */
    fomeForca: 0.8,
  },

  /** Limites dos poderes que chegam da tela: a luta anda no máximo a 2x, e a rede tem folga. */
  relogioDaLuta: { velocidadeMaxima: 2, folgaMs: 3_000 },

  /** Tela de preparação: nossa força dividida pela deles. Abaixo de `apertado` é perigoso; de `facil` em diante, fácil. */
  previsao: { apertado: 0.9, facil: 1.2 },

  /** Batalha aberta e abandonada: depois deste tempo, a tropa termina a luta sozinha. */
  batalhaEsperaMin: 10,

  /** Empurrõezinhos da primeira sessão (jogada.ts). Não valem quando o tutorial é refeito. */
  tutorial: {
    /** Bichos trabalhando para completar o passo (a vila começa com 6; pôr todas as galinhas já resolve). */
    trabalhando: 9,
    /** A primeira obra e o primeiro treino saem rapidinho. */
    prontoEmSegundos: 10,
  },

  /** Mapa de territórios e turnos do mundo (world.ts). Força = a mesma de troopStrength. */
  mundo: {
    /** Um turno de mundo a cada tantos minutos. Ausência longa simula no máximo `maxTurnosDeUmaVez`. */
    turnoMin: 10, maxTurnosDeUmaVez: 48,
    /** Um dia do mundo; a primeira metade é dia, a segunda é noite. */
    turnosPorDia: 24,
    mapa: {
      territorios: 12, territoriosPorIa: 2, sorteiosPorPonto: 30, tentativas: 60,
      /** Fronteira menor que isto é só uma quina: não conta como vizinho. */
      fronteiraMin: 22,
    },
    /** Índice = nível do território (o 0 é a capital). */
    forcaPorNivel: [0, 180, 380, 650, 950, 1_300],
    saquePorNivel: [0, 180, 320, 520, 850, 1_300],
    saqueMadeira: 0.7, saqueComida: 0.6,
    /** Soma do bônus de produção por minuto, repartida conforme o terreno. */
    bonusPorNivel: [0, 8, 14, 22, 30, 45],
    bonusPorTerreno: {
      campo: { patacas: 0.5, madeira: 0, comida: 0.5 },
      floresta: { patacas: 0.3, madeira: 0.7, comida: 0 },
      forte: { patacas: 0.5, madeira: 0.4, comida: 0.1 },
      mel: { patacas: 0.4, madeira: 0, comida: 0.6 },
    },
    /** A cada tantos turnos, guarnição de terra sem dono ganha um bicho até voltar à força do nível. */
    guarnicaoCresceCada: 6,
    /** Peso extra da paliçada quando a IA calcula o risco. */
    forteVale: 1.25,
    reputacaoInicial: 60, reputacaoVoltaCada: 4,
    noticiasGuardadas: 30,
  },

  /** Ações do jogador e regras de acordo (diplomacy.ts). Durações em turnos de mundo. */
  diplomacia: {
    /** Reputação que se ganha cumprindo acordos. */
    reputacao: { alianca: 3, paz: 3, troca: 1 },
    presente: {
      pontosPor100: 8, maximo: 20,
      /** Cada presente recente multiplica o próximo por `enjoo`; um deles é esquecido a cada `enjooPassa`. */
      enjoo: 0.6, enjooPassa: 6, reclamaCom: 2,
      emGuerra: 0.5, famaRuim: 0.5,
      gosto: {
        amistoso: { patacas: 1.1, madeira: 1.1, comida: 1.4 },
        oportunista: { patacas: 1.2, madeira: 0.9, comida: 0.8 },
        agressivo: { patacas: 0.6, madeira: 0.4, comida: 1.2 },
        comerciante: { patacas: 1.2, madeira: 1, comida: 0.8 },
      },
    },
    troca: {
      /** Quanto cada chefe pede por 1. Cada ponto de opinião desconta `desconto`; nunca abaixo de 1. */
      preco: { amistoso: 1.1, oportunista: 1.4, agressivo: 1.6, comerciante: 1.15 },
      desconto: 0.005, famaRuim: 0.01, reputacaoMinima: 15, fracaoDoCofre: 0.5,
      agradaCada: 6, minimoQueAgrada: 50,
    },
    esperaDepoisDoNao: 3,
    romper: { opiniao: -15, reputacao: -5 },
    guerra: { reputacaoAvisou: -2, reputacaoSurpresa: -8, reputacaoAmigo: -6, aliadoDoAlvo: -10, inimigoDoAlvo: 6 },
    paz: {
      patacas: 200, razaoMin: 0.5, razaoMax: 2,
      fator: { amistoso: 0.5, oportunista: 1, agressivo: 1.4, comerciante: 1.1 },
    },
    traicao: { rouboFracao: 0.3, rouboMaximo: 300 },
    reforco: {
      /** Chance de vir = lealdade + opinião x `opiniaoAjuda`. */
      lealdade: {
        amistoso: { ataque: 0.45, defesa: 0.8 },
        oportunista: { ataque: 0.45, defesa: 0.3 },
        agressivo: { ataque: 0.85, defesa: 0.5 },
        comerciante: { ataque: 0.35, defesa: 0.55 },
      },
      opiniaoAjuda: 0.003,
      /** Teto do reforço: parte da tropa enviada (ou da marcha inimiga) e parte da tropa pronta do aliado. */
      fracaoDaBatalha: 0.5, fracaoDaTropa: 0.4, vagas: 10, descanso: 6,
    },
    /** IA com IA: trocam sobras e ficam mais amigas. */
    convivio: { opiniao: 20, fracao: 0.15, maximo: 100 },
  },

  /** Players de IA (ai.ts). Durações em turnos de mundo. */
  ia: {
    camasBase: 24, camasPorCentro: 6, treinosPorTurno: 2,
    /** Obra para sair do nível N ocupa a vila da IA por N vezes este número de turnos. */
    obraTurnosPorNivel: 2,
    /** Guarda desejada em cada terra: força do nível, mais esta fração por nível do Centro do Chefe. */
    guardaPorCentro: 0.02, reforcosPorTurno: 2,
    /**
     * Quem tem terra demais fica mais cauteloso: soma no `risco` por território além de
     * `terrasTranquilas`. Não vale contra o jogador.
     */
    terrasTranquilas: 2, cautelaPorTerra: 0.25,
    /** Nível do Centro do Chefe exigido para treinar os fortes (a espécie favorita não precisa). */
    centroMinimo: { galinha: 1, ovelha: 1, coruja: 1, javali: 2, lobo: 2, urso: 3 },
    /** Fração da tropa a mais no trabalho quando falta comida. */
    fomeTrabalhaMais: 0.3,
    /** Parte dos sobreviventes que fica de guarda no território tomado. */
    ficaDeGuarda: 0.5,
    /** Sobra de força que a IA leva além da defesa calculada. */
    margemDaMarcha: 1.35,
    amizade: 30, hostil: -30,
    /** Opinião volta 1 ponto para o jeito natural da IA a cada tantos turnos. */
    opiniaoVoltaCada: 3,
    maxAliancas: 2, reputacaoParaAlianca: 35, forcaParaAlianca: 0.8, aliancaAcabaAbaixoDe: 0,
    guerraDura: 18, treguaDura: 18, vingancaDura: 24, vingancaRisco: 0.7,
    /** Quem foi traído topa atacar até em desvantagem, e essa ideia passa na frente das outras. */
    traidoRisco: 0.4, traidoVontade: 5,
    /** Fração no trabalho enquanto dura a raiva: todo mundo larga a enxada e pega o elmo. */
    traidoTrabalha: 0.2,
    opiniaoAtacado: -30, opiniaoAlianca: 10, opiniaoRecusa: -4, opiniaoTroca: 5, opiniaoPresente: 3,
    traicao: { reputacao: -40, vitima: -100, outros: -25 },
    propostaVale: 6, maxPropostas: 3,
    cobranca: { patacas: 120, opiniaoPaga: 8, opiniaoRecusa: -15 },
    troca: { minimo: 60, passo: 30, passos: 4 },
    /** `aliado` = vontade extra de presentear quem é aliado, para qualquer personalidade. */
    presente: { fracao: 0.2, maximo: 120, aliado: 0.8 },
    contraJogador: {
      /** Turnos entre o aviso e a chegada da marcha. */
      aviso: 3,
      /** Sossego no começo do jogo e entre um ataque e outro. */
      primeiroAtaque: 24, intervalo: 12,
      /** A IA manda no máximo esta fração da força pronta do jogador (fora o piso). */
      forcaMinima: 120,
      /** Quem está trabalhando também conta, por esta fração: esconder a tropa na roça não encolhe a marcha. */
      pesoDeQuemTrabalha: 0.5,
      forcaVinganca: 1, forcaTraido: 1.15,
    },
    /**
     * Pesos de cada decisão (maior = mais vontade). `risco` = quantas vezes mais forte que a defesa
     * a IA precisa estar para atacar. `trair` só conta se o aliado estiver mais fraco que `traiSeRazao`.
     */
    personalidades: {
      amistoso: {
        trabalha: 0.6, agir: [6, 11], opiniaoBase: 15,
        predios: { commandCenter: 1, farm: 1.5, sawmill: 1, mint: 1 },
        atacarLivre: 0.35, atacarDono: 0, emGuerra: 0.5, risco: 1.5, forcaJogador: 0.6,
        alianca: 1, aliancaOpiniao: 30, exigeForca: false,
        convivio: 0.5, troca: 0.3, presente: 1.1, cobrar: 0, paz: 2, trair: 0, traiSeRazao: 0,
      },
      oportunista: {
        trabalha: 0.5, agir: [5, 10], opiniaoBase: 0,
        predios: { commandCenter: 1.2, farm: 1, sawmill: 1, mint: 1.2 },
        atacarLivre: 0.8, atacarDono: 0.7, emGuerra: 0.8, risco: 1.8, forcaJogador: 0.75,
        alianca: 0.9, aliancaOpiniao: 30, exigeForca: true,
        convivio: 0.35, troca: 0.4, presente: 0, cobrar: 0, paz: 0.9, trair: 1.6, traiSeRazao: 0.7,
      },
      agressivo: {
        trabalha: 0.45, agir: [5, 10], opiniaoBase: -20,
        predios: { commandCenter: 1.5, farm: 1.3, sawmill: 0.8, mint: 1 },
        atacarLivre: 1, atacarDono: 1.3, emGuerra: 1.6, risco: 1.05, forcaJogador: 0.85,
        alianca: 0.3, aliancaOpiniao: 40, exigeForca: true,
        convivio: 0.1, troca: 0, presente: 0, cobrar: 0.6, paz: 0.2, trair: 0.6, traiSeRazao: 0.5,
      },
      comerciante: {
        trabalha: 0.7, agir: [6, 11], opiniaoBase: 8,
        predios: { commandCenter: 1, farm: 1, sawmill: 1.2, mint: 1.8 },
        atacarLivre: 0.4, atacarDono: 0.12, emGuerra: 0.6, risco: 1.6, forcaJogador: 0.6,
        alianca: 0.7, aliancaOpiniao: 30, exigeForca: false,
        convivio: 0.6, troca: 1.5, presente: 0.1, cobrar: 0, paz: 1.6, trair: 0.1, traiSeRazao: 0.4,
      },
    },
  },
} as const;
