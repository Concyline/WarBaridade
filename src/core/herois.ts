/**
 * Os seis heróis do tabuleiro: quem são, o que fazem e as classes de cada um. TypeScript puro.
 * Existe um só de cada espécie. Os números da luta ficam em BALANCE.tabuleiro; as regras, em tabuleiro.ts.
 */
import { BALANCE } from "./balance.ts";
import type { ClasseId, DuplaId, SpeciesId } from "./game.ts";

export type { ClasseId };

export interface Heroi {
  id: SpeciesId;
  nome: string;
  apelido: string;
  historia: string;
  /** O sonho dele, que anda um pouco a cada luta. */
  objetivo: string;
  /** Como o objetivo anda, em regra de jogo. */
  conta: string;
  /** O que muda na luta quando o objetivo se cumpre. */
  premio: string;
  /** O sonho realizado acaba com a fraqueza dele. */
  superaFraqueza?: true;
  /** O que a pessoa lê quando o sonho se realiza. */
  final: string;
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
    conta: "Cada vitória com ela no bando vale 1 ovo",
    premio: "o cacarejo alcança uma casa a mais", contador: "Ovos botados",
    final: "Último ovo no lugar. A ilha inteira virou ninho, e ninguém vai virar canja.",
    papel: "Rápida e barulhenta: age cedo e assusta quem está perto",
    poder: "Cacarejo do Pânico", poderFaz: `os inimigos a até ${T.poderes.galinha.raio} casas perdem a vez`,
    fraqueza: "Aguenta pouco, e uma pancada grande deixa ela acuada", frase: "Canja é a sua avó!",
  },
  ovelha: {
    id: "ovelha", nome: "Lãzinha", apelido: "alistada por engano",
    historia: "Entrou no quartel para pedir um cobertor. Saiu com um capacete, um cajado e um contrato assinado.",
    objetivo: "Tricotar um cachecol que dê a volta na ilha, com a lã que cai nas batalhas.",
    conta: "Cada golpe que ela leva, ou que o casulo segura, solta 1 metro de lã",
    premio: "o casulo segura um golpe a mais", contador: "Metros de cachecol",
    final: "O cachecol deu a volta na ilha. Com a sobra, ela finalmente fez o cobertor.",
    papel: "Escudeira: fica ao lado de quem precisa de proteção",
    poder: "Casulo de Lã", poderFaz: "ela e os vizinhos seguram o próximo golpe e devolvem metade",
    fraqueza: "Bate fraco, e fica tosquiada quando o casulo acaba", frase: "Eu só queria um cobertor...",
  },
  coruja: {
    id: "coruja", nome: "Sargento Pestana", apelido: "vigia da noite, escalado de dia",
    historia: "Trocaram o turno dele há três anos e ninguém corrigiu. Dormiu pela última vez numa terça.",
    objetivo: "Descobrir quem canta às cinco da manhã. (É a Dona Crista. Ninguém tem coragem de contar.)",
    conta: "Cada golpe que ele acerta interroga 1 suspeito",
    premio: "não cochila depois do voo (a Assombração, que já não cochilava, bate mais)", contador: "Suspeitos interrogados", superaFraqueza: true,
    final: "Caso encerrado: é a Dona Crista. Ele agradeceu a informação e foi dormir.",
    papel: `Arqueiro: acerta a até ${T.fichas.coruja.alcance} casas, uma a mais se estiver no morro`,
    poder: "Voo Silencioso", poderFaz: "passa por cima de todos e ataca quem está lá atrás",
    fraqueza: "Depois do voo, cochila uma vez", frase: "Eu... zzz... vi tudo.",
  },
  javali: {
    id: "javali", nome: "Tião Cabeçada", apelido: "só conhece linha reta",
    historia: "Apostou que cruza a ilha sem fazer curva. Já derrubou 14 paredes, três delas da própria casa.",
    objetivo: "Vencer a Pedra do Lajedo, a única que ganhou dele.",
    conta: "Cada investida que acerta alguém e cada inimigo que ele derruba valem 1 parede",
    premio: "a investida atravessa e quebra pedra", contador: "Paredes derrubadas",
    final: "A Pedra do Lajedo rachou no meio. Dizem que pediu desculpas.",
    papel: "Tanque: abre caminho e empurra",
    poder: "Investida de Presas", poderFaz: "corre em linha reta, bate forte e joga o inimigo uma casa para trás",
    fraqueza: "Sem ninguém na reta, bate a cabeça e fica tonto", frase: "Desviar é para rio!",
  },
  lobo: {
    id: "lobo", nome: "Uivaldo", apelido: "expulso do coral da matilha",
    historia: "Desafinou no solo de Natal. A matilha pediu que ele uivasse para dentro.",
    objetivo: "Montar o próprio coral, com quem aguentar ouvir.",
    conta: "Cada amigo que ouve o uivo dele vale 1 voz",
    premio: `o uivo também cura ${T.sonhos.lobo.cura} de vida`, contador: "Vozes no coral",
    final: "O coral estreou. A matilha pediu bis, bem de longe.",
    papel: `Flanco: anda ${T.fichas.lobo.passos} casas e dá a volta por trás`,
    poder: "Uivo da Matilha", poderFaz: `o próximo golpe dos aliados por perto bate ${porcento(T.dano.uivo)} a mais, e nada tira essa vantagem`,
    fraqueza: "Fica rouco: um uivo por luta", frase: "Auuu-lá menor!",
  },
  urso: {
    id: "urso", nome: "Barão Melado", apelido: "trocou o castelo por um pote de mel",
    historia: "Era dono de castelo, até o dia em que passou um vendedor de mel. Diz que fez bom negócio.",
    objetivo: "Provar o mel de todas as terras e escrever o guia definitivo.",
    conta: "Cada vitória com ele no bando vale 1 pote, e cada pote que ele come na luta vale mais 1",
    premio: `o mel não atrapalha mais: ele come sem perder a vez e cura ${T.sonhos.urso.cura} de vida`, contador: "Potes avaliados", superaFraqueza: true,
    final: "O guia saiu! Todos os potes levaram nota dez. Ele quer provar tudo de novo, para conferir.",
    papel: "Peso pesado: anda pouco, mas cada pancada decide",
    poder: "Abraço Esmagador", poderFaz: "bate muito forte em quem está ao lado e deixa tonto",
    fraqueza: "Pote de mel a uma casa: ele para e come", frase: "Já vou. Só mais uma colherada.",
  },
};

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
  cacador: { id: "cacador", heroi: "lobo", nome: "Caçador", faz: `Com um amigo do outro lado do alvo, bate ${porcento(C.cacador.cerco)} a mais, em vez de ${porcento(T.dano.vantagem)}` },
  glutao: { id: "glutao", heroi: "urso", nome: "Glutão", faz: `O mel também cura ${C.glutao.cura} de vida` },
  lutador: { id: "lutador", heroi: "urso", nome: "Lutador", faz: `Bate ${porcento(C.lutador.forca)} mais forte` },
};

export const classesDe = (heroi: SpeciesId): Classe[] => Object.values(CLASSES).filter((classe) => classe.heroi === heroi);

export interface Dupla {
  id: DuplaId;
  nome: string;
  herois: readonly [SpeciesId, SpeciesId];
  /** Uma cena por nível de amizade. */
  cenas: readonly [string, string, string];
}

export const DUPLAS: Record<DuplaId, Dupla> = {
  cincoDaManha: {
    id: "cincoDaManha", nome: "Cinco da Manhã", herois: ["galinha", "coruja"],
    cenas: [
      "Ele procura quem canta às cinco. Ela muda de assunto.",
      "Ela passou a cantar às cinco e dez, para ele descansar mais.",
      "Ele já sabe. Guardou o caso na gaveta de baixo.",
    ],
  },
  loboECordeira: {
    id: "loboECordeira", nome: "Lobo e Cordeira", herois: ["lobo", "ovelha"],
    cenas: [
      "Quando ele chegou perto, ela tremeu. Ele também.",
      "Ele uiva baixinho, e ela tricota no ritmo.",
      "Ele ganhou o primeiro cachecol. Não tira nem no verão.",
    ],
  },
  tratorDeMel: {
    id: "tratorDeMel", nome: "Trator de Mel", herois: ["javali", "urso"],
    cenas: [
      "Um não faz curva, e o outro não tem pressa.",
      "Tião derruba a cerca, e o Barão cumprimenta as abelhas.",
      "Dividem o pote meio a meio, contado na colher.",
    ],
  },
};

/** Todo herói tem uma dupla. */
export const duplaDe = (heroi: SpeciesId): Dupla => Object.values(DUPLAS).find((d) => d.herois.includes(heroi))!;
export const parceiroDe = (heroi: SpeciesId): SpeciesId => duplaDe(heroi).herois.find((h) => h !== heroi)!;
