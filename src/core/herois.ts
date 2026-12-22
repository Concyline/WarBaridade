/**
 * Os seis heróis do tabuleiro: quem são, o que fazem e as classes de cada um. TypeScript puro.
 * Existe um só de cada espécie. Os números da luta ficam em BALANCE.tabuleiro; as regras, em tabuleiro.ts.
 */
import { BALANCE } from "./balance";
import { SPECIES_IDS, type SpeciesId } from "./game";

export type ClasseId =
  | "corneteira" | "espadachim" // galinha
  | "muralha" | "tricoteira" // ovelha
  | "olho" | "assombracao" // coruja
  | "ariete" | "couracado" // javali
  | "maestro" | "cacador" // lobo
  | "glutao" | "lutador"; // urso

export interface Heroi {
  id: SpeciesId;
  nome: string;
  apelido: string;
  historia: string;
  /** O sonho dele, que anda um pouco a cada luta. */
  objetivo: string;
  /** O que muda na luta quando o objetivo se cumpre. */
  premio: string;
  /** Nome do contador do objetivo na tela. */
  contador: string;
  papel: string;
  poder: string;
  poderFaz: string;
  fraqueza: string;
  frase: string;
}

export interface Classe {
  id: ClasseId;
  heroi: SpeciesId;
  nome: string;
  faz: string;
}

const T = BALANCE.tabuleiro;
const porcento = (multiplicador: number) => `${Math.round((multiplicador - 1) * 100)}%`;

export const HEROIS: Record<SpeciesId, Heroi> = {
  galinha: {
    id: "galinha", nome: "Dona Crista", apelido: "a que se recusou a virar canja",
    historia: "Fugiu da panela no dia do próprio almoço, com o elmo do cozinheiro na cabeça. Nunca devolveu.",
    objetivo: "Botar um ovo em cada terra da ilha, para provar que passou por lá.",
    premio: "o cacarejo alcança uma casa a mais", contador: "Ovos botados",
    papel: "Rápida e barulhenta: age cedo e assusta quem está perto",
    poder: "Cacarejo do Pânico", poderFaz: `os inimigos a até ${T.poderes.galinha.raio} casas perdem a vez`,
    fraqueza: "Aguenta pouco: não deixe ela sozinha", frase: "Canja é a sua avó!",
  },
  ovelha: {
    id: "ovelha", nome: "Lãzinha", apelido: "alistada por engano",
    historia: "Entrou no quartel para pedir um cobertor. Saiu com um capacete, um cajado e um contrato assinado.",
    objetivo: "Tricotar um cachecol que dê a volta na ilha, com a lã que cai nas batalhas.",
    premio: "o casulo segura dois golpes", contador: "Metros de cachecol",
    papel: "Escudeira: fica ao lado de quem precisa de proteção",
    poder: "Casulo de Lã", poderFaz: "ela e os vizinhos seguram o próximo golpe e devolvem metade",
    fraqueza: "Bate fraco e tem medo da própria sombra", frase: "Eu só queria um cobertor...",
  },
  coruja: {
    id: "coruja", nome: "Sargento Pestana", apelido: "vigia da noite, escalado de dia",
    historia: "Trocaram o turno dele há três anos e ninguém corrigiu. Dormiu pela última vez numa terça.",
    objetivo: "Descobrir quem canta às cinco da manhã. (É a Dona Crista. Ninguém tem coragem de contar.)",
    premio: "não cochila depois do voo", contador: "Suspeitos interrogados",
    papel: `Arqueiro: acerta a até ${T.fichas.coruja.alcance} casas, uma a mais se estiver no morro`,
    poder: "Voo Silencioso", poderFaz: "passa por cima de todos e ataca quem está lá atrás",
    fraqueza: "Depois do voo, cochila uma vez", frase: "Eu... zzz... vi tudo.",
  },
  javali: {
    id: "javali", nome: "Tião Cabeçada", apelido: "só conhece linha reta",
    historia: "Apostou que cruza a ilha sem fazer curva. Já derrubou 14 paredes, três delas da própria casa.",
    objetivo: "Vencer a Pedra do Lajedo, a única que ganhou dele.",
    premio: "a investida quebra pedra", contador: "Paredes derrubadas",
    papel: "Tanque: abre caminho e empurra",
    poder: "Investida de Presas", poderFaz: "corre em linha reta, bate forte e joga o inimigo uma casa para trás",
    fraqueza: "Sem ninguém na reta, bate a cabeça e fica tonto", frase: "Desviar é para rio!",
  },
  lobo: {
    id: "lobo", nome: "Uivaldo", apelido: "expulso do coral da matilha",
    historia: "Desafinou no solo de Natal. A matilha pediu que ele uivasse para dentro.",
    objetivo: "Montar o próprio coral, com quem aguentar ouvir.",
    premio: "o uivo também cura um pouco", contador: "Vozes no coral",
    papel: `Flanco: anda ${T.fichas.lobo.passos} casas e dá a volta por trás`,
    poder: "Uivo da Matilha", poderFaz: `o próximo golpe dos aliados por perto bate ${porcento(T.dano.uivo)} a mais`,
    fraqueza: "Fica rouco: um uivo por luta", frase: "Auuu-lá menor!",
  },
  urso: {
    id: "urso", nome: "Barão Melado", apelido: "trocou o castelo por um pote de mel",
    historia: "Era dono de castelo, até o dia em que passou um vendedor de mel. Diz que fez bom negócio.",
    objetivo: "Provar o mel de todas as terras e escrever o guia definitivo.",
    premio: "o mel deixa de distrair e passa a curar", contador: "Potes avaliados",
    papel: "Peso pesado: anda pouco, mas cada pancada decide",
    poder: "Abraço Esmagador", poderFaz: "bate muito forte em quem está ao lado e deixa tonto",
    fraqueza: "Pote de mel a uma casa: ele para e come", frase: "Já vou. Só mais uma colherada.",
  },
};

export const HEROI_IDS = SPECIES_IDS;

const C = T.classes;

/** Duas classes por herói. O efeito de cada uma está em tabuleiro.ts. */
export const CLASSES: Record<ClasseId, Classe> = {
  corneteira: { id: "corneteira", heroi: "galinha", nome: "Corneteira", faz: `O cacarejo alcança ${C.corneteira.raio} casas em vez de ${T.poderes.galinha.raio}` },
  espadachim: { id: "espadachim", heroi: "galinha", nome: "Espadachim", faz: `Anda ${C.espadachim.passos} casa a mais e bate ${porcento(C.espadachim.forca)} mais forte` },
  muralha: { id: "muralha", heroi: "ovelha", nome: "Muralha de Lã", faz: `O casulo segura ${C.muralha.golpes} golpes em vez de ${T.poderes.ovelha.golpes}` },
  tricoteira: { id: "tricoteira", heroi: "ovelha", nome: "Tricoteira", faz: `Na vez dela, remenda ${C.tricoteira.cura} de vida de cada vizinho` },
  olho: { id: "olho", heroi: "coruja", nome: "Olho de Águia", faz: `A flecha alcança ${C.olho.alcance} casa a mais` },
  assombracao: { id: "assombracao", heroi: "coruja", nome: "Assombração", faz: "O voo bate mais e ele não cochila depois" },
  ariete: { id: "ariete", heroi: "javali", nome: "Aríete", faz: `A investida bate ${porcento(C.ariete.investida)} mais forte` },
  couracado: { id: "couracado", heroi: "javali", nome: "Couraçado", faz: `Leva ${Math.round(C.couracado.guarda * 100)}% menos dano de tudo` },
  maestro: { id: "maestro", heroi: "lobo", nome: "Maestro", faz: `O uivo alcança ${C.maestro.raio} casas em vez de ${T.poderes.lobo.raio}` },
  cacador: { id: "cacador", heroi: "lobo", nome: "Caçador", faz: `Pelas costas bate ${porcento(C.cacador.costas)} a mais, em vez de ${porcento(T.dano.costas)}` },
  glutao: { id: "glutao", heroi: "urso", nome: "Glutão", faz: `O mel também cura ${C.glutao.cura} de vida` },
  lutador: { id: "lutador", heroi: "urso", nome: "Lutador", faz: `Bate ${porcento(C.lutador.forca)} mais forte` },
};

export const classesDe = (heroi: SpeciesId): Classe[] => Object.values(CLASSES).filter((classe) => classe.heroi === heroi);
