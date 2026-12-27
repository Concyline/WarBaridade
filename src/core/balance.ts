/**
 * BALANCE: todas as constantes PROVISÓRIAS de aldeia, tropa, tabuleiro, mapa, diplomacia e players de IA.
 * Áureo valida os números; nenhuma regra em village.ts, tabuleiro.ts, base.ts, world.ts, diplomacy.ts ou ai.ts tem número escondido.
 * (Custo de obra e produção dos prédios ficam em game.ts, que não pode importar este arquivo.)
 *
 * A luta conta rodadas e casas; a vila e o mapa contam turnos. A produção é por minuto da ilha, como `calculateRates` em
 * game.ts, e um turno tem `mundo.turnoMin` desses minutos.
 */
import { SPECIES, type BuildingId, type Resources, type SpeciesId } from "./game.ts";

export interface EspecieBalance {
  /** Peso nas brigas entre chefes e na guarda das terras. Na luta do bando valem as `fichas` do tabuleiro. */
  forca: number;
  /** Preço do treino no Quartel. */
  custo: Resources;
  /** Lugares que ocupa no Quartel durante o turno de treino: quanto mais forte, menos cabem por turno. */
  treinoLugares: number;
  /** Comida por minuto. Vem de game.ts, para existir um número só. */
  comidaPorMin: number;
  /** Camas no Alojamento e vagas na marcha. */
  vagas: number;
  /** Quem ela mais assusta: contra o freguês, o golpe tem vantagem. */
  fregues: SpeciesId;
}

function comida(id: SpeciesId): number {
  const especie = SPECIES.find((item) => item.id === id);
  if (!especie) throw new Error(`Espécie sem cadastro em game.ts: ${id}`);
  return especie.foodPerAnimal;
}

/** Da mais fraca para a mais forte. Regra do GDD §3.1: mais forte = mais caro, mais comilão e menos numeroso. */
const especies: Record<SpeciesId, EspecieBalance> = {
  galinha: {
    forca: 20, custo: { patacas: 60, madeira: 0, comida: 30 }, treinoLugares: 2,
    comidaPorMin: comida("galinha"), vagas: 1, fregues: "urso",
  },
  ovelha: {
    forca: 26, custo: { patacas: 100, madeira: 0, comida: 45 }, treinoLugares: 2,
    comidaPorMin: comida("ovelha"), vagas: 1, fregues: "lobo",
  },
  coruja: {
    forca: 27, custo: { patacas: 125, madeira: 50, comida: 40 }, treinoLugares: 3,
    comidaPorMin: comida("coruja"), vagas: 1, fregues: "javali",
  },
  javali: {
    forca: 60, custo: { patacas: 340, madeira: 90, comida: 150 }, treinoLugares: 5,
    comidaPorMin: comida("javali"), vagas: 3, fregues: "ovelha",
  },
  lobo: {
    forca: 62, custo: { patacas: 370, madeira: 60, comida: 160 }, treinoLugares: 5,
    comidaPorMin: comida("lobo"), vagas: 3, fregues: "coruja",
  },
  urso: {
    forca: 86, custo: { patacas: 640, madeira: 130, comida: 300 }, treinoLugares: 8,
    comidaPorMin: comida("urso"), vagas: 4, fregues: "ovelha",
  },
};

/** Nível do Quartel que libera cada espécie. */
const quartelMinimo: Record<SpeciesId, number> = {
  galinha: 1, ovelha: 1, coruja: 1, javali: 2, lobo: 2, urso: 3,
};

export const BALANCE = {
  especies,

  /** Filas, tempos e camas da vila do jogador (village.ts). */
  aldeia: {
    /** Turnos da obra que tira o prédio do nível 1, 2, 3... O último número vale daí em diante. */
    obraTurnos: [1, 1, 1, 2, 2, 2, 3],
    /** Obras na fila, contando a que está em andamento. */
    filaDeObras: 3,
    /** Lugares de treino por turno = base + porNivel x nível do Quartel. */
    treinoBase: 6, treinoPorNivel: 2,
    quartelMinimo,
    /** Vagas de tropa = base + porNivel x nível do Alojamento. */
    vagasBase: 16, vagasPorNivel: 8,
  },

  /**
   * Tabuleiro dos heróis (tabuleiro.ts e herois.ts). O golpe nunca erra; só as habilidades soltas têm sorteio, sempre o mesmo para a mesma luta.
   * Quem é freguês de quem vem de `especies[id].fregues`, para existir um lugar só.
   */
  tabuleiro: {
    colunas: 11, linhas: 7, rodadas: 12,
    /** Colunas da esquerda onde o jogador arruma o bando. */
    colunasDoJogador: 3,
    /** Gritos do chefe por luta: soltam um superpoder ou trocam um plano. */
    gritos: 3,
    /** Terceira estrela do resultado: vencer em até tantas rodadas. */
    rodadasDaEstrela: 7,
    /** O capitão inimigo solta o poder dele a partir desta rodada. */
    capitaoGritaNaRodada: 3,
    /** Inimigo de guarda que não achou ninguém até esta rodada larga o posto e parte para cima. */
    guardaAcordaNaRodada: 4,
    /** Capitão caído: a luta segue até o último, mas os inimigos perdem a coragem e batem mais fraco. */
    semCapitao: 0.3,
    /** `ordem`: quem tem o maior número age primeiro na rodada. */
    fichas: {
      galinha: { vida: 60, forca: 16, passos: 4, alcance: 1, ordem: 6 },
      ovelha: { vida: 80, forca: 13, passos: 3, alcance: 1, ordem: 4 },
      coruja: { vida: 48, forca: 18, passos: 3, alcance: 3, ordem: 5 },
      javali: { vida: 105, forca: 20, passos: 3, alcance: 1, ordem: 2 },
      lobo: { vida: 95, forca: 24, passos: 4, alcance: 1, ordem: 7 },
      urso: { vida: 125, forca: 27, passos: 2, alcance: 1, ordem: 1 },
    },
    /**
     * Vilões e servos (viloes.ts). `habilidadeCada` = de quantas em quantas rodadas o vilão repete a habilidade, a partir de
     * `capitaoGritaNaRodada`. O resto são os truques: multiplicadores do golpe, partes de vida e rodadas.
     */
    viloes: {
      habilidadeCada: 4,
      fichas: {
        ganso: { vida: 120, forca: 19, passos: 3, alcance: 1, ordem: 6.5 },
        tatu: { vida: 125, forca: 17, passos: 2, alcance: 1, ordem: 3.5 },
        urubu: { vida: 92, forca: 19, passos: 3, alcance: 3, ordem: 5.5 },
        tamandua: { vida: 150, forca: 24, passos: 2, alcance: 1, ordem: 1.5 },
        marreco: { vida: 62, forca: 15, passos: 4, alcance: 1, ordem: 5 },
        pombo: { vida: 46, forca: 14, passos: 3, alcance: 3, ordem: 5.8 },
        rinoceronte: { vida: 105, forca: 17, passos: 2, alcance: 1, ordem: 2 },
        toupeira: { vida: 68, forca: 17, passos: 3, alcance: 1, ordem: 4 },
        morcego: { vida: 60, forca: 17, passos: 4, alcance: 1, ordem: 7 },
        gamba: { vida: 64, forca: 13, passos: 3, alcance: 2, ordem: 3 },
        formiga: { vida: 44, forca: 14, passos: 4, alcance: 1, ordem: 6 },
        cupim: { vida: 78, forca: 14, passos: 2, alcance: 1, ordem: 2.5 },
      },
      toupeira: { rodada: 2 }, morcego: { cura: 0.5 }, cupim: { forca: 0.88, maximo: 3 },
      ganso: { bicada: 0.3 }, tatu: { casas: 8, dano: 1.3 }, urubu: { fraco: 0.5, dano: 1.4 },
      tamandua: { lingua: 9, dano: 1.4, reforcos: [3, 6] },
    },
    planos: {
      /** Proteger: dá poucos passos, não sai de perto do posto, e quem bate nele tem desvantagem. */
      proteger: { passos: 1, longeDoPosto: 1 },
      /** Flanquear: anda mais e prefere arqueiro e capitão. */
      flanquear: { passosAMais: 1 },
    },
    /**
     * Vantagem e desvantagem: motivos do mesmo lado não somam (vale o maior), e um lado cancela o outro. `uivo` é uma vantagem
     * que nenhuma desvantagem cancela. `resistencia` (casco, escudão) corta o golpe à parte.
     */
    dano: { vantagem: 1.4, desvantagem: 0.7, uivo: 1.5, resistencia: 0.5 },
    /** Condições (tabuleiro.ts, `Estado`): passos de quem está lento, parte dos passos de quem se levanta, e o susto da galinha. */
    estados: { lento: 1, caido: 0.5, sustoDaGalinha: 0.4 },
    /** Habilidades que saem sozinhas num golpe comum. A chance não aparece na tela: lá se diz "de vez em quando". */
    habilidades: {
      chance: {
        escudada: 0.18, ovoNaCara: 0.22, noDeTrico: 0.22, cobertorzinho: 0.3, flechaNoPe: 0.22, duasFlechas: 0.2, cabecada: 0.2, pisao: 0.22,
        rasteiraDoLobo: 0.2, desafinada: 0.22, patadaLarga: 0.25, lambuzada: 0.2,
        asaNaCara: 0.4, rasteiraDeRabo: 0.4, agouro: 0.4, abracoApertado: 0.4,
      },
      /** Vida que o Cobertorzinho devolve, e a parte da força do segundo golpe. */
      cobertorzinho: 14, segundoGolpe: 0.5,
    },
    /** Morro também dá alcance a quem atira. */
    morroAlcance: 1,
    poderes: {
      galinha: { raio: 2 },
      ovelha: { golpes: 1, devolve: 0.5 },
      coruja: { dano: 1.8 },
      javali: { casas: 7, dano: 1.5, porCasa: 0.15 },
      lobo: { raio: 2 },
      urso: { dano: 1.6 },
    },
    classes: {
      corneteira: { raio: 3 }, espadachim: { passos: 1, forca: 1.15 },
      muralha: { golpes: 2 }, tricoteira: { cura: 9 },
      olho: { alcance: 1 }, assombracao: { dano: 2.2 },
      ariete: { investida: 1.35 }, couracado: { guarda: 0.15 },
      maestro: { raio: 3 }, cacador: { cerco: 1.6 },
      glutao: { cura: 45 }, lutador: { forca: 1.2 },
    },
    /**
     * Sonho de cada herói: `meta` é onde ele se realiza, e `porVitoria` é quanto anda ao vencer com ele no bando. O resto anda
     * dentro da luta (tabuleiro.ts). Os outros números são o prêmio.
     */
    sonhos: {
      galinha: { meta: 12, porVitoria: 1, raio: 1 },
      ovelha: { meta: 35, porVitoria: 0, golpes: 1 },
      coruja: { meta: 45, porVitoria: 0, assombracao: 0.3 },
      javali: { meta: 18, porVitoria: 0 },
      lobo: { meta: 18, porVitoria: 0, cura: 12 },
      urso: { meta: 15, porVitoria: 1, cura: 35 },
    },
    /** Dupla: quem bate no mesmo inimigo que o amigo acabou de bater, na mesma rodada, bate mais. Um número por nível de amizade. */
    duplas: { lutas: [0, 6, 18], golpe: [1.45, 1.55, 1.65] },
    /** Como cada peça escolhe para onde ir e em quem bater: vale o maior total de pontos. */
    mira: {
      dano: 2, derruba: 40, porPasso: -1.5, morro: 5, mata: 3, lama: -8, vidaDoAlvo: -0.05, capitao: 4,
      /** Quem atira prefere ficar longe e sem inimigo encostado. */
      arqueiroDistancia: 4, arqueiroEncostado: -9,
      flanquearPreferido: 22,
      /** Só os inimigos: preferem terminar com quem já está machucado e não gastam golpe em casulo. */
      foco: 14, casulo: -30,
      /** Na investida: vale mais correr bastante, e um pouco mais acertar o capitão. */
      investidaCapitao: 3,
    },
    /** Tabuleiro de cada terra do mapa (terras.ts). Listas de 5 números: um por nível da terra. */
    terras: {
      /** Peças inimigas, com o capitão. */
      inimigos: [4, 5, 5, 6, 6],
      /** Vida e força do grupo por nível da terra, medidas em lutas simuladas. É aqui que se acerta a dificuldade de cada vilão. */
      peso: {
        ganso: { comVilao: [0.7, 0.74, 0.78, 0.77, 0.79], soServos: [0.98, 0.91, 0.98, 0.93, 0.94] },
        tatu: { comVilao: [0.8, 0.78, 0.83, 0.78, 0.82], soServos: [0.84, 0.82, 0.87, 0.83, 0.88] },
        urubu: { comVilao: [0.79, 0.82, 0.88, 0.87, 0.93], soServos: [0.86, 0.91, 0.99, 0.98, 1.06] },
        tamandua: { comVilao: [0.75, 0.78, 0.82, 0.8, 0.82], soServos: [1.1, 1.14, 1.24, 1.22, 1.16] },
      },
      /** O chão também ajuda um lado: abaixo de 1, favorece o jogador, e os inimigos ficam mais fortes para compensar. */
      valorDoTerreno: { campo: 1, floresta: 0.98, forte: 0.92, mel: 0.98 }, valorDaPassagem: 0.95,
      /** O servo que manda na terra sem dono. O vilão já tem a ficha dele. */
      capitao: { vida: 1.35, forca: 1.1 },
      /** Guarnição fraca ou reforçada mexe na dificuldade, até estes limites. */
      guarnicaoMexe: [0.9, 1.08],
      /** Terra quase sem guarda tem poucas peças, e elas não viram gigantes para compensar. */
      pesoMaximo: 1.6,
      colunaDosInimigos: 7,
      /** Casas de cada tipo no chão, conforme o terreno da terra. */
      chao: {
        campo: { morro: 3, mata: 3, lama: 0, pedra: 1, mel: 0 },
        floresta: { morro: 1, mata: 10, lama: 2, pedra: 2, mel: 0 },
        forte: { morro: 4, mata: 1, lama: 0, pedra: 0, mel: 0 },
        mel: { morro: 1, mata: 3, lama: 5, pedra: 1, mel: 2 },
      },
      /** Da primeira à última coluna onde cada coisa aparece. As três do jogador ficam sem pedra, lama e mel. */
      colunas: { morro: [2, 9], mata: [1, 9], lama: [3, 7], pedra: [3, 8], mel: [4, 7] },
      /** Forte: muro de pedra de cima a baixo, com alguns portões. */
      muroDoForte: { coluna: 6, portoes: 3 },
      /** Passagem: pedras em cima e embaixo, [linha, coluna], e o caminho estreito no meio. */
      passagem: [[0, 4], [0, 5], [1, 4], [1, 5], [5, 4], [5, 5], [6, 4], [6, 5]],
    },
  },

  /** A vila que cuida dos heróis (base.ts). O limite de cada treino é MAX_TREINO, em game.ts. */
  base: {
    treino: {
      /** Quanto cada nível soma no herói. `guarda` é a parte do dano que ele deixa de levar. */
      soma: { vida: 0.09, forca: 0.08, guarda: 0.05 },
      recurso: { vida: "comida", forca: "patacas", guarda: "madeira" },
      /** Preço do 1º ao 5º nível. */
      custo: [120, 800, 2_400, 5_500, 10_000],
      /** Quartel acima do nível 5 não libera mais treino: cada nível a mais dá este desconto. */
      descontoDoQuartel: 0.06,
    },
    classe: { quartel: 2, treinos: 3, custo: { patacas: 900, madeira: 700, comida: 700 } satisfies Resources, troca: 0.5 },
    /** Heróis por luta, conforme o nível do Alojamento. O último número vale daí em diante. */
    vagas: [4, 4, 4, 5, 5, 5, 5, 6],
    maxAliancas: 2,
    /** Força do jogador aos olhos dos chefes: o bando sem treino e o que cada treino soma. A vila de um rival vai de uns 430 a 850. */
    forca: { bando: 270, porTreino: 6 },
    /** Ajuda de cada aliado na luta, conforme o jeito do chefe. */
    ajuda: { vida: 1.1, saque: 1.25, inimigoVida: 0.92, gritos: 1 },
    /** Bando com fome, e bando com vergonha de quem traiu o adversário (vale também para o rival traidor). */
    fomeForca: 0.85, vergonhaForca: 0.9,
    /** Parte do saque da terra que o bando traz mesmo perdendo. */
    consolo: 0.25,
    /** Os inimigos também treinam: vida e força a mais por turno depois do sossego, mais ainda na reta final, e por temporada. */
    rivaisTreinam: { sossego: 4, porTurno: 0.034, porTemporada: 0.45, maximo: 2.6 },
    /** Save de antes dos heróis: tantas camas ocupadas por uma espécie viram um treino do herói dela, até o teto. */
    veterano: { camasPorTreino: 4, maximo: 6 },
  },

  /**
   * O poder secreto (poder.ts), que não aparece na tela. `contam` = quantos heróis entram na média; `esperado` = o que a ilha espera
   * do bando em cada turno; `pesa` = expoente; `limites` = o mínimo e o máximo que ele mexe na vida e na força dos inimigos.
   */
  poder: {
    base: { galinha: 200, ovelha: 200, coruja: 200, javali: 210, lobo: 215, urso: 220 } satisfies Record<SpeciesId, number>,
    porTreino: 18, classe: 30, sonho: 30, porAmizade: 6, porObra: 5, contam: 4,
    esperado: { inicio: 228, porTurno: 10, porTemporada: 150, maximo: 800 },
    pesa: 0.6, limites: [0.78, 1.3],
  },

  /**
   * Ajudantes (ajudantes.ts): cada um trabalha num lugar por turno. O ganho é
   *   base x nível do prédio x dia da ilha x experiência x montes x ofício x jeito x hora extra.
   */
  ajudantes: {
    /** Nível do Alojamento que chama cada um. */
    chegaNoAlojamento: { capivara: 1, castor: 1, esquilo: 1, jumento: 2, macaco: 4, preguica: 6 },
    /** Ganho por turno no nível 1 do prédio, no primeiro dia. */
    base: {
      farm: { patacas: 0, madeira: 0, comida: 110 }, sawmill: { patacas: 0, madeira: 90, comida: 0 },
      mint: { patacas: 100, madeira: 0, comida: 0 }, commandCenter: { patacas: 40, madeira: 35, comida: 40 },
      barracks: { patacas: 65, madeira: 30, comida: 0 }, housing: { patacas: 0, madeira: 30, comida: 75 },
    } satisfies Record<BuildingId, Resources>,
    /** Cada nível do prédio soma esta parte. */
    porNivel: 0.35,
    /** Terra conquistada: o valor da colheita por nível dela, repartido como em `mundo.bonusPorTerreno`. */
    terra: [0, 120, 150, 190, 240, 300],
    /** Cada dia da ilha soma esta parte: é o que faz a vila render mais perto do fim da temporada. */
    porDia: 0.2,
    /** Experiência: turnos de trabalho para subir um nível, quanto cada nível soma e o nível máximo. */
    experiencia: { turnos: 6, porNivel: 0.1, maximo: 6 },
    /** Lugar parado engorda: 1, 2 ou 3 montes valem isto. */
    montes: [1, 1.5, 2],
    oficio: 1.5,
    /** Hora extra: ganha mais, com risco de se enrolar (traz só uma parte e descansa um turno). */
    extra: { ganho: 1.5, risco: 0.25, enrolado: 0.5 },
    jeitos: {
      /** Castor: com 2 ou 3 montes, rende mais. */
      castor: 1.25,
      /** Esquilo: patacas a mais por terra do jogador. */
      esquilo: 6,
      /** Macaco: não tem ofício, mas se vira em qualquer lugar. */
      macaco: 1.3,
      /** Preguiça: cada turno seguido no mesmo lugar soma isto, até o teto. */
      preguica: { porTurno: 0.2, maximo: 1 },
    },
    /** Terra invadida com ajudante lá: ele foge, perde o que ia trazer e fica tantos turnos sem trabalhar. */
    susto: 2,
    /** Cerca: degraus por terra, preço de cada um, e quanto a vida e a força de quem ataca caem por degrau. */
    cerca: { degraus: 3, madeira: 60, vale: 0.08, doJumento: 2 },
    /** Save de quando a tropa trabalhava: tantas camas ocupadas viram um turno de experiência para cada um. */
    veterano: { camasPorTurno: 4, maximo: 18 },
  },

  /** Derrota cômica e leve (GDD §6.4). */
  resultado: {
    /** Parte da tropa que some de vez nas brigas entre chefes. Os vencidos do bando também perdem `perdaPerdedor`. */
    perdaVencedor: 0.35, perdaPerdedor: 0.6,
    /** "Vergonha": quem perdeu fica um pouco mais fraco por alguns turnos. Para o bando vale `base.vergonhaForca`. */
    vergonhaForca: 0.9, vergonhaTurnos: 2,
  },

  /** Um agrado por voltar ao jogo, igual para todos e sem venda. `horas` = espera entre um e outro, em hora de verdade. */
  presenteDoDia: { horas: 20, recursos: { patacas: 80, madeira: 50, comida: 80 } satisfies Resources },

  /** Empurrõezinhos da primeira sessão (jogada.ts). Não valem quando o tutorial é refeito. */
  tutorial: {
    /** Ajudantes trabalhando para completar o passo. */
    trabalhando: 2,
  },

  /** Temporada (temporada.ts): dura `dias` dias da ilha e termina em festa. */
  temporada: {
    dias: 7,
    /** false = a temporada nova repete o desenho do mapa. Trocar o mapa depende de Áureo. */
    mapaNovo: true,
    /** Quanto da opinião e da reputação passa para a temporada nova (0 = esquecem tudo, 1 = lembram de tudo). */
    memoria: 0.5,
    /** Patacas por posição no placar, mais um tanto por terra. Madeira e comida são frações disso. */
    premio: { porPosicao: [500, 350, 250, 200, 150], porTerra: 15, madeira: 0.6, comida: 0.8 },
    /** Dificuldade a mais nas terras por temporada, até o teto. Acima de 1 as vizinhas passam da força de uma marcha. */
    nivelAMais: 1, nivelAMaisMaximo: 1,
  },

  /** Mapa de territórios e turnos do mundo (world.ts). Força = a mesma de troopStrength. */
  mundo: {
    /** Minutos da ilha em cada turno. O turno só passa quando o jogador manda (turno.ts). */
    turnoMin: 10,
    /** Um dia do mundo; a primeira metade é dia, a segunda é noite. */
    turnosPorDia: 6,
    mapa: {
      territorios: 30, territoriosPorIa: 3, sorteiosPorPonto: 40, tentativas: 600, folgaDaCapital: 0.7,
      /** Começo do jogador: terras livres coladas na vila e passos até a capital rival mais próxima, no mínimo. */
      vizinhasDaVila: 3, passosAteRival: 3,
      /**
       * Continente: `mexe` = quanto cada cabo e baía anda de uma temporada para outra; `torta` = curva dos trechos de praia.
       * A folga entre terras é multiplicada de `terraMiuda` (perto do miolo) a `terraLarga` (a partir da distância `miolo`):
       * número maior atrai mais terras, então elas ficam menores.
       */
      costa: { mexe: 12, torta: 0.2, margem: 24, longeDaPraia: 34, miolo: 380, terraMiuda: 1.3, terraLarga: 0.75 },
      /** Terras de cada tipo espalhadas pelas livres; as que sobram viram campo. */
      terrenos: { floresta: 5, mel: 4, forte: 3 },
      /** Passagens: quantas, e quantos turnos antes o dono fica sabendo de uma marcha. */
      passagens: 4, passagemAvisa: 1,
      /** Fronteira menor que isto é só uma quina: não conta como vizinho. */
      fronteiraMin: 22,
    },
    /** A Coruja rende mais à noite e menos de dia. */
    forcaDaCoruja: { dia: 1 / 1.1, noite: 1.05 },
    /** Índice = nível do território (o 0 é a capital). */
    forcaPorNivel: [0, 120, 400, 700, 1_000, 1_350],
    saquePorNivel: [0, 150, 240, 360, 540, 760],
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
    guarnicaoCresceCada: 3,
    /** Peso extra da paliçada quando a IA calcula o risco. */
    forteVale: 1.25,
    reputacaoInicial: 60, reputacaoVoltaCada: 4,
    noticiasGuardadas: 60,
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
      /** Chance de um chefe socorrer o aliado atacado por outro = lealdade + opinião x `opiniaoAjuda`. */
      lealdade: { amistoso: 0.8, oportunista: 0.3, agressivo: 0.5, comerciante: 0.55 },
      opiniaoAjuda: 0.003,
      /** Teto do socorro: parte da defesa e parte da tropa pronta de quem ajuda. */
      fracaoDaBatalha: 0.5, fracaoDaTropa: 0.4, vagas: 10,
    },
    /** IA com IA: trocam sobras e ficam mais amigas. */
    convivio: { opiniao: 8, fracao: 0.15, maximo: 100 },
    /** Acordo com o jogador que dura: a cada tantos turnos sem ninguém quebrar, os dois ganham confiança. */
    acordoCumprido: { cada: 6, opiniao: 3, reputacao: 1 },
  },

  /** Players de IA (ai.ts). Durações em turnos de mundo. */
  ia: {
    camasBase: 44, camasPorCentro: 10, treinosPorTurno: 4,
    /** Os rivais também crescem com a temporada: por dia da ilha, a mais na produção e na força das marchas deles pelo mapa. */
    porDia: { producao: 0.5, forca: 0.3 },
    /** Obra para sair do nível N ocupa a vila da IA por N vezes este número de turnos. */
    obraTurnosPorNivel: 2,
    /** Guarda desejada em cada terra: força do nível, mais esta fração por nível do Centro do Chefe. */
    guardaPorCentro: 0.02, reforcosPorTurno: 2,
    /**
     * Quem tem terra demais fica mais cauteloso: soma no `risco` por território além de
     * `terrasTranquilas`. Não vale contra o jogador.
     */
    terrasTranquilas: 5, cautelaPorTerra: 0.05,
    /** Contra terra sem dono o chefe arrisca mais: multiplica o `risco` da personalidade. */
    riscoTerraLivre: 0.75,
    /** Com este tanto de Patacas guardado, o chefe tira esta parte da tropa do trabalho e põe de elmo. */
    cofreCheio: 1_000, cofreCheioLarga: 0.6,
    /** Nível do Centro do Chefe exigido para treinar os fortes (a espécie favorita não precisa). */
    centroMinimo: { galinha: 1, ovelha: 1, coruja: 1, javali: 2, lobo: 2, urso: 3 },
    /** Fração da tropa a mais no trabalho quando falta comida. */
    fomeTrabalhaMais: 0.3,
    /** Parte dos sobreviventes que fica de guarda no território tomado. */
    ficaDeGuarda: 0.5,
    /** Quantas vagas de bicho cabem numa marcha. */
    vagasDaMarcha: 40,
    /** Sobra de força que a IA leva além da defesa calculada. */
    margemDaMarcha: 1.35,
    amizade: 30, hostil: -30,
    /** Opinião volta 1 ponto para o jeito natural da IA a cada tantos turnos. */
    opiniaoVoltaCada: 3,
    maxAliancas: 2, reputacaoParaAlianca: 35, forcaParaAlianca: 0.8, aliancaAcabaAbaixoDe: 0,
    guerraDura: 18, treguaDura: 8, vingancaDura: 24, vingancaRisco: 0.7,
    /** Quem foi traído topa atacar até em desvantagem, e essa ideia passa na frente das outras. */
    traidoRisco: 0.4, traidoVontade: 5,
    /** Fração no trabalho enquanto dura a raiva: todo mundo larga a enxada e pega o elmo. */
    traidoTrabalha: 0.2,
    opiniaoAtacado: -30, opiniaoAlianca: 10, opiniaoRecusa: -4, opiniaoTroca: 5, opiniaoPresente: 3,
    traicao: { reputacao: -40, vitima: -100, outros: -25 },
    propostaVale: 4, maxPropostas: 3,
    /** Turnos entre uma conversa (proposta ou presente) e outra do mesmo chefe com o jogador. */
    conversaCada: 4,
    /** Quanto o humor do dia mexe na nota de cada ideia, para mais e para menos: quanto menor, melhor a escolha. */
    capricho: 0.25,
    /** Vontade de ficar em casa. Quem fica treina mais este tanto de bichos. */
    ficarEmCasa: 0.45, treinosEmCasa: 1,
    cobranca: { patacas: 120, opiniaoPaga: 8, opiniaoRecusa: -15 },
    troca: { minimo: 60, passo: 30, passos: 4 },
    /** `aliado` = vontade extra de presentear quem é aliado, para qualquer personalidade. */
    presente: { fracao: 0.2, maximo: 120, aliado: 0.8 },
    contraJogador: {
      /** Turnos entre o aviso e a chegada da marcha. */
      aviso: 2,
      /** Sossego no começo do jogo, e turnos entre uma marcha e outra em cada dia da ilha. */
      primeiroAtaque: 4, intervalo: [5, 5, 4, 3, 3, 2, 2],
      /** Terra com ajudante trabalhando chama mais a atenção, e cada degrau de cerca desanima. */
      gostaDeAjudante: 1.3, fogeDaCerca: 0.15,
      /** A IA manda no máximo esta fração da força pronta do jogador (fora o piso). */
      forcaMinima: 120,
      /** Contra quem tem terra demais, quanto da força do bando os rivais ainda levam em conta antes de marchar. */
      respeito: 0.35,
      /** Do primeiro ao último dia da ilha: quantas marchas ao mesmo tempo e o nível mínimo da luta de quem se defende. */
      marchas: [1, 1, 1, 2, 2, 3, 3], nivel: [1, 2, 3, 3, 4, 4, 5],
      forcaVinganca: 1, forcaTraido: 1.15,
    },
    /**
     * O que os rivais fazem quando o jogador cresce demais. `n` = terras do jogador além de `terrasLivres`.
     * Presente, trégua e aliança tiram o chefe da briga: é a saída de quem quer crescer em paz.
     */
    reage: {
      terrasLivres: 2,
      /** Com tantas terras a mais, ninguém oferece a paz de graça: só pagando ou presenteando. */
      semPaz: 8,
      /** Por terra a mais: sobe a força da marcha, cai o medo de atacar e encurta o sossego (em turnos). */
      /** `larga` = parte de quem trabalha que troca a enxada pelo elmo, por terra a mais. */
      larga: 0.15, largaMaximo: 0.7,
      forca: 0.08, forcaMaxima: 1.7, risco: 0.08, riscoMinimo: 0.55, sossego: 0.1,
      /** Quem não é do jogador reforça a guarda: fração a mais por terra, até o teto, a cada tantos turnos. */
      guarda: 0.12, guardaMaxima: 1.8, guardaCada: 2,
      /** União: a partir de quantas terras a mais, quanto dura, descanso até a próxima e marchas ao mesmo tempo. */
      uniao: { aPartir: 1, dura: 8, pausa: 5, marchas: 3, parteDosSocios: 0.5 },
      /** Aliado que pede uma terra: espera entre pedidos e o que muda ao aceitar ou recusar. */
      divisao: { vontade: 2, espera: 8, aceita: 15, recusa: -12, reputacao: 2, guarda: 0.6 },
    },
    /** Jogador fraco: força total abaixo desta fração da média dos rivais. */
    ajuda: {
      fracoAbaixoDe: 0.6, vontade: 3, vontadeDeAtacar: 1.4, presente: 1.5,
      /** Fome no jogador: a comida acaba em até tantos turnos. `rende` = comida por 1 de outro recurso. */
      fomeEmTurnos: 2, rende: { amistoso: 1.6, comerciante: 0.6 },
    },
    /** Vontade a mais de atacar quem está em guerra com um aliado. */
    guerraDoAliado: 1.4,
    /**
     * Pesos de cada decisão (maior = mais vontade). `risco` = quantas vezes mais forte que a defesa
     * a IA precisa estar para atacar. `trair` só conta se o aliado estiver mais fraco que `traiSeRazao`.
     * Todo chefe joga em todo turno; `folgaDoAtaque` = turnos entre dois ataques dele. `reage` = vontade extra de
     * atacar o jogador por terra a mais (BALANCE.ia.reage).
     */
    personalidades: {
      amistoso: {
        trabalha: 0.6, folgaDoAtaque: [1, 2], reage: 0, opiniaoBase: 15,
        predios: { commandCenter: 1, farm: 1.5, sawmill: 1, mint: 1 },
        atacarLivre: 1, atacarDono: 0, emGuerra: 0.5, risco: 1.5, forcaJogador: 0.9,
        alianca: 1, aliancaOpiniao: 30, exigeForca: false,
        convivio: 0.5, troca: 0.3, presente: 1.1, cobrar: 0, paz: 2, trair: 0, traiSeRazao: 0,
      },
      oportunista: {
        trabalha: 0.5, folgaDoAtaque: [1, 1], reage: 0.3, opiniaoBase: 0,
        predios: { commandCenter: 1.2, farm: 1.5, sawmill: 1, mint: 1.1 },
        atacarLivre: 1.2, atacarDono: 0.7, emGuerra: 0.8, risco: 1.8, forcaJogador: 1.05,
        alianca: 0.9, aliancaOpiniao: 30, exigeForca: true,
        convivio: 0.35, troca: 0.4, presente: 0, cobrar: 0, paz: 0.9, trair: 1.6, traiSeRazao: 0.7,
      },
      agressivo: {
        trabalha: 0.45, folgaDoAtaque: [1, 1], reage: 0.4, opiniaoBase: -20,
        predios: { commandCenter: 1.5, farm: 1.8, sawmill: 0.8, mint: 1 },
        atacarLivre: 1.3, atacarDono: 1.3, emGuerra: 1.6, risco: 1.05, forcaJogador: 1.15,
        alianca: 0.3, aliancaOpiniao: 40, exigeForca: true,
        convivio: 0.1, troca: 0, presente: 0, cobrar: 0.6, paz: 0.2, trair: 0.6, traiSeRazao: 0.5,
      },
      comerciante: {
        trabalha: 0.8, folgaDoAtaque: [1, 2], reage: 0.12, opiniaoBase: 8,
        predios: { commandCenter: 1, farm: 1, sawmill: 1.2, mint: 1.8 },
        atacarLivre: 1, atacarDono: 0.12, emGuerra: 0.6, risco: 1.6, forcaJogador: 0.9,
        alianca: 0.7, aliancaOpiniao: 30, exigeForca: false,
        convivio: 0.6, troca: 1.5, presente: 0.1, cobrar: 0, paz: 1.6, trair: 0.1, traiSeRazao: 0.4,
      },
    },
  },
} as const;
