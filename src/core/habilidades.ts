/**
 * Todas as habilidades da luta: nome, o que faz e a história de cada uma. TypeScript puro, só dados e leitura.
 *
 * São quatro jeitos de uma habilidade sair:
 *   grito   o superpoder do herói, quando o chefe grita
 *   aviso   a habilidade do vilão, com aviso uma rodada antes
 *   sempre  vale a luta inteira
 *   sozinha sai por conta própria num golpe comum, de vez em quando. Quando sai, sempre acerta
 *
 * As regras ficam em tabuleiro.ts, as chances em BALANCE.tabuleiro.habilidades, e o desenho em ui/CenaDaHabilidade.tsx.
 */
import { BALANCE } from "./balance";
import type { SpeciesId } from "./game";
import { HEROIS } from "./herois";
import { eVilao, SERVOS, VILOES, type CorpoId, type VilaoId } from "./viloes";

const H = BALANCE.tabuleiro.habilidades;

/** As que saem sozinhas. */
export type HabilidadeId = keyof typeof H.chance;

export type JeitoDeSair = "grito" | "aviso" | "sempre" | "sozinha";

export interface FichaDaHabilidade {
  /** Único no jogo: é a chave do desenho. */
  id: string;
  nome: string;
  /** Uma frase, sem ponto no fim. */
  faz: string;
  lore: string;
  sai: JeitoDeSair;
}

interface Solta {
  nome: string;
  faz: string;
  lore: string;
}

export const SOLTAS: Record<HabilidadeId, Solta> = {
  escudada: {
    nome: "Escudada", faz: "bate a tampa da panela na testa do alvo, que fica tonto e perde a vez",
    lore: "A tampa é da mesma panela em que ela ia virar canja. Dona Crista chama isso de reciclagem.",
  },
  ovoNaCara: {
    nome: "Ovo na Cara", faz: "o alvo fica acuado: ataca com desvantagem na próxima vez",
    lore: "Ovo de três semanas, guardado para ocasiões especiais. Toda ocasião é especial.",
  },
  noDeTrico: {
    nome: "Nó de Tricô", faz: "amarra os pés do alvo: preso, ele não anda, e quem bate nele tem vantagem",
    lore: "Ela só queria ensinar o ponto cruz. O aluno se mexeu demais.",
  },
  cobertorzinho: {
    nome: "Cobertorzinho", faz: `cobre o amigo mais machucado por perto e cura ${H.cobertorzinho} de vida`,
    lore: "Tem cheiro de sabão e de casa de avó. Ninguém devolve, e ela já desistiu de pedir.",
  },
  flechaNoPe: {
    nome: "Flecha no Pé", faz: "prega o pé do alvo no chão: preso, ele não anda, e quem bate nele tem vantagem",
    lore: "Ele jura que mirou na cabeça. O relatório diz “disparo de advertência”.",
  },
  duasFlechas: {
    nome: "Duas Flechas por Engano", faz: "solta mais uma flecha, com metade da força",
    lore: "Piscou devagar demais, viu dois inimigos e atirou nos dois. Só tinha um.",
  },
  cabecada: {
    nome: "Cabeçada", faz: "joga o alvo uma casa para trás; se não couber, ele cai",
    lore: "É assim que Tião diz bom dia. Na vila, ninguém mais toma café perto dele.",
  },
  pisao: {
    nome: "Pisão no Dedão", faz: "o alvo fica lento: só anda uma casa na próxima vez",
    lore: "Ele nunca aprendeu a dançar, mas todo par lembra dele para sempre.",
  },
  rasteiraDoLobo: {
    nome: "Puxão de Rabo", faz: "derruba o alvo: caído, ele levanta devagar, e quem bate de perto tem vantagem",
    lore: "Expulso do coral por isso também. O maestro ainda não consegue sentar direito.",
  },
  desafinada: {
    nome: "Desafinada", faz: "todo inimigo encostado nele fica acuado: ataca com desvantagem na próxima vez",
    lore: "É um si bemol que ninguém pediu. Dizem que o leite da fazenda azeda junto.",
  },
  patadaLarga: {
    nome: "Patada Larga", faz: "o golpe pega também outro inimigo encostado, com metade da força",
    lore: "O Barão abriu os braços para se espreguiçar. O resto foi coincidência.",
  },
  lambuzada: {
    nome: "Lambuzada", faz: "gruda mel no alvo: lento, ele só anda uma casa na próxima vez",
    lore: "Custa meio pote por luta. Ele chora em silêncio cada vez que usa.",
  },
  asaNaCara: {
    nome: "Asa na Cara", faz: "o herói fica acuado: ataca com desvantagem na próxima vez",
    lore: "O Capitão chama de continência. O problema é que ele fica perto demais.",
  },
  rasteiraDeRabo: {
    nome: "Rasteira de Rabo", faz: "derruba o herói: caído, ele levanta devagar, e quem bate de perto tem vantagem",
    lore: "Dona Cafuné pede desculpa antes, durante e depois. Mas não para.",
  },
  agouro: {
    nome: "Agouro", faz: "marca o herói: o próximo golpe nele tem vantagem",
    lore: "Ele só comentou: “que saúde a sua, hein?”. O herói tropeçou na mesma hora.",
  },
  abracoApertado: {
    nome: "Abraço Apertado", faz: "segura o herói: preso, ele não anda, e quem bate nele tem vantagem",
    lore: "O Barão abraça todo cliente. É para conferir quanto tem no bolso.",
  },
};

/** Quem tem quais. Servo não solta habilidade sozinho: o truque dele já vale a luta toda. */
export const SOLTAS_DE: Record<SpeciesId | VilaoId, readonly HabilidadeId[]> = {
  galinha: ["escudada", "ovoNaCara"], ovelha: ["noDeTrico", "cobertorzinho"], coruja: ["flechaNoPe", "duasFlechas"],
  javali: ["cabecada", "pisao"], lobo: ["rasteiraDoLobo", "desafinada"], urso: ["patadaLarga", "lambuzada"],
  ganso: ["asaNaCara"], tatu: ["rasteiraDeRabo"], urubu: ["agouro"], tamandua: ["abracoApertado"],
};

const LORE_DO_SUPERPODER: Record<SpeciesId, string> = {
  galinha: "Ela treinou esse grito às cinco da manhã, todo dia, na janela do Sargento Pestana. Agora a ilha inteira tem medo de despertador.",
  ovelha: "Tricotou dormindo, numa noite fria. Acordou dentro e achou que era a barriga da mãe.",
  coruja: "É silencioso porque ele voa dormindo. Quem ouve um ronco lá em cima já perdeu.",
  javali: "Não é coragem: ele só esqueceu onde fica o freio. Catorze paredes já reclamaram.",
  lobo: "Desafina tanto que os amigos batem mais forte só para a luta acabar logo.",
  urso: "Começou como abraço de aniversário. O aniversariante ainda está de repouso.",
};

const LORE_DO_VILAO: Record<VilaoId, { jeito: string; poder: string }> = {
  ganso: {
    jeito: "Ele não morde, porque é nobre. Bicar é outra coisa: está no regulamento, que ele mesmo escreveu.",
    poder: "Um “QUÁ!” dele vale por três ordens. Ninguém entende nenhuma, então todos fazem tudo de novo.",
  },
  tatu: {
    jeito: "Quinze camadas de casco e uma de creme hidratante. Dona Cafuné se cuida.",
    poder: "Ela fica tonta também, mas nunca admitiu. Diz que o mundo é que gira errado.",
  },
  urubu: {
    jeito: "Ele olha, suspira e balança a cabeça. Médico nenhum explica, mas a pessoa piora.",
    poder: "Migué nunca rouba. Ele “pega emprestado sem combinar”, e já saiu voando.",
  },
  tamandua: {
    jeito: "Ele prometeu às formigas um piquenique. Elas continuam chegando com a cesta.",
    poder: "Sessenta centímetros de língua e nenhuma vergonha. Já pegou até chapéu de visita.",
  },
};

const LORE_DO_SERVO: Record<keyof typeof SERVOS, string> = {
  marreco: "Se o da frente cai no buraco, os outros vão atrás, por educação.",
  pombo: "O bilhete diz “bata aqui”. Ele também entrega contas de luz.",
  rinoceronte: "O escudo era a porta de uma padaria. O padeiro ainda procura.",
  toupeira: "Queria sair na praia. Errou o mapa, como sempre, e saiu atrás de você.",
  morcego: "Ele prefere suco de tomate, mas ninguém leva suco de tomate para a guerra.",
  gamba: "É perfume francês, segundo ele. A França não quis comentar.",
  formiga: "Uma só não faz nada. Dez já levaram um piano, com o pianista tocando.",
  cupim: "Pediu a carta de vinhos e comeu a carta. E a mesa.",
};

/** As habilidades de um herói, de um vilão ou de um servo, na ordem em que a tela mostra. */
export function habilidadesDe(corpo: SpeciesId | CorpoId): FichaDaHabilidade[] {
  const soltas = (id: SpeciesId | VilaoId) => SOLTAS_DE[id].map((s): FichaDaHabilidade => ({ id: s, ...SOLTAS[s], sai: "sozinha" }));
  if (corpo in HEROIS) {
    const id = corpo as SpeciesId;
    return [{ id: `poder-${id}`, nome: HEROIS[id].poder, faz: HEROIS[id].poderFaz, lore: LORE_DO_SUPERPODER[id], sai: "grito" }, ...soltas(id)];
  }
  const rival = corpo as CorpoId;
  if (eVilao(rival)) {
    const { jeito, poder } = VILOES[rival];
    return [
      { id: `poder-${rival}`, ...poder, lore: LORE_DO_VILAO[rival].poder, sai: "aviso" },
      { id: `jeito-${rival}`, ...jeito, lore: LORE_DO_VILAO[rival].jeito, sai: "sempre" },
      ...soltas(rival),
    ];
  }
  return [{ id: `truque-${rival}`, ...SERVOS[rival].truque, lore: LORE_DO_SERVO[rival], sai: "sempre" }];
}
