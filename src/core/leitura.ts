/**
 * Como os rivais leem o jogador antes de cada jogada. TypeScript puro.
 *
 * Só consulta, nunca altera. A tela usa a mesma leitura, então o que ela avisa é o que os chefes veem.
 * Ordem de imports: diplomacy < leitura < ai.
 */
import { BALANCE } from "./balance";
import { fullStrength, hash, readyStrength, type GameWithWorld } from "./diplomacy";
import { calculateRates } from "./game";
import { getAi, isBetrayed, JOGADOR, pactBetween, relation, territoriesOf, type PlayerId, type WorldState } from "./world";

const R = BALANCE.ia.reage;

/** Terras do jogador além do que os rivais toleram. 0 = ninguém se incomoda. */
export const terrasAMais = (w: WorldState): number =>
  Math.max(0, territoriesOf(w, JOGADOR).length - R.terrasLivres);

/** Quanto cresce a guarda de quem não é do jogador (1 = normal). */
export const guardaReforcada = (w: WorldState): number =>
  Math.min(R.guardaMaxima, 1 + R.guarda * terrasAMais(w));

export interface LeituraDoJogador {
  terras: number;
  /** Terras além do tolerado: é o que assusta os rivais. */
  aMais: number;
  /** Bem mais fraco que a média dos rivais, mesmo com todo mundo de elmo. */
  fraco: boolean;
  /** Tem tropa, mas quase ninguém ficou livre para defender. */
  exposto: boolean;
  /** A comida acaba nos próximos turnos. */
  fome: boolean;
}

/** `emCasa` = força que ficou livre para defender neste turno. Quem saiu para atacar deixou o portão aberto. */
export function lerJogador(g: GameWithWorld, emCasa = readyStrength(g, JOGADOR)): LeituraDoJogador {
  const w = g.world;
  const A = BALANCE.ia.ajuda;
  const total = fullStrength(g, JOGADOR);
  const media = w.ias.reduce((soma, ia) => soma + fullStrength(g, ia.id), 0) / Math.max(1, w.ias.length);
  const saldo = calculateRates(g).comida;
  return {
    terras: territoriesOf(w, JOGADOR).length,
    aMais: terrasAMais(w),
    fraco: total < media * A.fracoAbaixoDe,
    exposto: emCasa < total * A.expostoAbaixoDe,
    fome: saldo < 0 && g.resources.comida <= -saldo * BALANCE.mundo.turnoMin * A.fomeEmTurnos,
  };
}

// ───────────────────────────── União ─────────────────────────────

export const uniaoAtiva = (w: WorldState): boolean => (w.uniao?.ateTurno ?? 0) > w.turno;

/** Está na união que vale agora? Quem fez acordo com o jogador depois sai dela. */
export const naUniao = (w: WorldState, id: PlayerId): boolean =>
  uniaoAtiva(w) && w.uniao!.membros.includes(id) && topaUniao(w, id);

/** Amigo, aliado ou quem está em trégua com o jogador fica fora. Quem foi traído por ele sempre entra. */
export function topaUniao(w: WorldState, id: PlayerId): boolean {
  if (isBetrayed(w, id, JOGADOR)) return true;
  const pacto = pactBetween(w, id, JOGADOR)?.tipo;
  return pacto !== "alianca" && pacto !== "tregua" && relation(w, id) !== "amizade";
}

// ───────────────────────────── O motivo, em frase ─────────────────────────────

export type Motivo =
  | "crescendo" | "uniao" | "fraco" | "exposto" | "vinganca" | "traicao" | "guerra" | "ambicao" | "terraLivre"
  | "aliado" | "divisao" | "ajudaFraco" | "fomeCara" | "fomeBarata" | "amizade" | "alianca" | "paz" | "troca"
  | "cobranca" | "convivio" | "descanso" | "treino" | "medo" | "acordo";

/** Curtas e engraçadas. {n} = terras do jogador, {alvo} = o outro player. */
const FRASES: Record<Motivo, readonly string[]> = {
  crescendo: [
    "Você já tem {n} terras, e daqui a pouco falta chão para os outros.",
    "Com {n} terras suas, até a cerca do vizinho ficou nervosa.",
    "{n} terras? Alguém precisa segurar essa tropa!",
  ],
  uniao: [
    "Sozinho ninguém segura as suas {n} terras. Em bando, quem sabe.",
    "A reunião contra as suas {n} terras teve bolo e tudo.",
  ],
  fraco: ["A sua tropa anda magrinha, e o cheiro de vitória fácil chegou longe.", "Viu pouca gente no seu muro e muita gente no lanche."],
  exposto: ["Sua tropa saiu, e só ficou o espantalho no portão.", "Contou os elmos no seu portão. Deu para contar numa pata."],
  vinganca: ["Ainda não engoliu a última briga com {alvo}.", "Tem uma lista de vingança, e {alvo} está em primeiro."],
  traicao: ["{alvo} estava distraído demais. A tentação foi maior.", "Achou a letra miúda da aliança."],
  guerra: ["Está em guerra com {alvo} e não ia ficar tricotando.", "Guerra é guerra, e {alvo} estava logo ali."],
  ambicao: ["O gramado de {alvo} parecia mais verde.", "Acordou com vontade de aumentar o quintal."],
  terraLivre: ["Terra sem dono é igual a último biscoito: alguém pega.", "Estava ali, sem dono, dando sopa."],
  aliado: ["{alvo} brigou com um aliado, e amigo é para isso.", "Mexeu com a turma, mexeu com todo mundo."],
  divisao: ["Você já tem {n} terras. Aliado bom divide a sobremesa.", "Fez as contas: {n} terras suas e bem menos do lado de cá."],
  ajudaFraco: ["Ficou com pena da sua tropa magrinha.", "Viu a sua vila apertada e não conseguiu nem dormir."],
  fomeCara: ["Ouviu a sua barriga roncar e aumentou o preço.", "Fome de cliente é o melhor vendedor."],
  fomeBarata: ["Ouviu a sua barriga roncar e baixou o preço.", "Ninguém passa fome perto de uma panela dessas."],
  amizade: ["Gosta de você e não sabe disfarçar.", "Fez demais e lembrou de você."],
  alianca: ["Prefere você do lado de cá da briga.", "Melhor ter você por perto do que pela frente."],
  paz: ["Cansou de brigar. O elmo estava apertado.", "Guerra comprida dá calo no pé."],
  troca: ["Tem coisa sobrando e o celeiro não fecha a porta.", "Negócio parado não rende nem fofoca."],
  cobranca: ["O cofre estava vazio, e a cara de mau estava pronta.", "Achou que rosnar rendia mais que trabalhar."],
  convivio: ["Foi tomar um chá com {alvo} e fazer uma troca.", "Queria companhia, e {alvo} tinha biscoito."],
  descanso: ["A tropa ainda está procurando o outro pé da bota.", "Depois da última briga, até o tambor pediu folga."],
  treino: ["Quer estar pronto para o próximo turno.", "Ninguém ganha briga de barriga para cima."],
  medo: ["A sua tropa está assustadora. Melhor treinar mais.", "Olhou para o seu exército e resolveu esperar."],
  acordo: ["Já são {n} turnos sem ninguém quebrar o combinado.", "{n} turnos de palavra cumprida. Até o carteiro emocionou."],
};

/** A frase do motivo. Mesmo turno e mesmo chefe = mesma frase, sem gastar o sorteio do mundo. */
export function porque(w: WorldState, quem: PlayerId, motivo: Motivo, alvo?: PlayerId | null, n?: number): string {
  const frases = FRASES[motivo];
  const nome = !alvo ? "o vizinho" : alvo === JOGADOR ? "você" : getAi(w, alvo).vila;
  const frase = frases[hash(`${w.turno}|${quem}|${motivo}`) % frases.length]!
    .replace("{n}", String(n ?? territoriesOf(w, JOGADOR).length)).replace("{alvo}", nome);
  return frase.charAt(0).toUpperCase() + frase.slice(1);
}

/** Todas as frases, para o teste de tamanho e tom. */
export const FRASES_DE_MOTIVO: readonly string[] = Object.values(FRASES).flat();
