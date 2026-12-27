/**
 * Os quatro vilões da ilha e os servos deles: quem luta do lado de lá. TypeScript puro.
 *
 * Cada chefe rival é um vilão, com dois tipos de servo só dele, um jeito que vale a luta toda e uma habilidade que ele
 * solta nas rodadas 3, 7 e 11. Terra sem dono é guardada pelos servos do vilão que mora mais perto, sem ele.
 *
 * No save a tropa dos rivais segue contada por espécie (`Tropa`), como sempre. Aqui se diz que servo cada espécie vira.
 * As fichas ficam em BALANCE.tabuleiro.viloes e as regras de cada um, em tabuleiro.ts.
 */
import { SPECIES_IDS, type SpeciesId } from "./game.ts";
import type { Tropa } from "./tropa.ts";
import { getAi, getTerritory, JOGADOR, type PlayerId, type Territorio, type WorldState } from "./world.ts";

export const VILAO_IDS = ["ganso", "tatu", "urubu", "tamandua"] as const;
export type VilaoId = (typeof VILAO_IDS)[number];
export const SERVO_IDS = ["marreco", "pombo", "rinoceronte", "toupeira", "morcego", "gamba", "formiga", "cupim"] as const;
export type ServoId = (typeof SERVO_IDS)[number];
export type CorpoId = VilaoId | ServoId;

/** Nome e explicação curta, para a tela. */
export interface Truque {
  nome: string;
  faz: string;
}

export interface Servo {
  id: ServoId;
  nome: string;
  plural: string;
  /** "um marreco": para a dica da terra. */
  um: string;
  /** De quem ele é freguês: vale como se fosse desta espécie. */
  classe: SpeciesId;
  truque: Truque;
  /** Quem manda numa terra sem dono. */
  chefes: readonly string[];
}

export interface Vilao {
  id: VilaoId;
  /** O bicho, para o rótulo da peça. */
  bicho: string;
  um: string;
  classe: SpeciesId;
  servos: readonly [ServoId, ServoId];
  /** Vale a luta inteira. */
  jeito: Truque;
  /** A habilidade: rodadas 3, 7 e 11. */
  poder: Truque;
  /** O aviso de uma rodada antes, em cima da cabeça dele. */
  aviso: string;
}

export const SERVOS: Record<ServoId, Servo> = {
  marreco: {
    id: "marreco", nome: "Marreco", plural: "marrecos", um: "um marreco", classe: "lobo",
    truque: { nome: "Fila indiana", faz: "tem vantagem quando há outro marreco do lado" },
    chefes: ["Cabo Concha", "Cabo Escorredor", "Cabo Quá-Quá"],
  },
  pombo: {
    id: "pombo", nome: "Pombo", plural: "pombos", um: "um pombo", classe: "coruja",
    truque: { nome: "Recado", faz: "joga pedra de longe e marca o herói: o próximo golpe nele tem vantagem" },
    chefes: ["Cabo Correio", "Cabo Migalha", "Cabo Selo"],
  },
  rinoceronte: {
    id: "rinoceronte", nome: "Rinoceronte", plural: "rinocerontes", um: "um rinoceronte", classe: "javali",
    truque: { nome: "Escudão", faz: "leva só metade do que vem de longe" },
    chefes: ["Cabo Chifre", "Cabo Porta-Fechada", "Cabo Lustroso"],
  },
  toupeira: {
    id: "toupeira", nome: "Toupeira", plural: "toupeiras", um: "uma toupeira", classe: "ovelha",
    truque: { nome: "Túnel", faz: "cava na rodada 2 e aparece do lado de quem ficou lá atrás" },
    chefes: ["Cabo Buraco", "Cabo Lamparina", "Cabo Terra-na-Unha"],
  },
  morcego: {
    id: "morcego", nome: "Morcego", plural: "morcegos", um: "um morcego", classe: "coruja",
    truque: { nome: "Mordidinha", faz: "recupera vida com metade do que tira" },
    chefes: ["Cabo Cambalhota", "Cabo Orelhão", "Cabo Dente Torto"],
  },
  gamba: {
    id: "gamba", nome: "Gambá", plural: "gambás", um: "um gambá", classe: "urso",
    truque: { nome: "Frasco fedido", faz: "o primeiro frasco deixa o herói tonto" },
    chefes: ["Cabo Pregador", "Cabo Meia Velha", "Cabo Perfume"],
  },
  formiga: {
    id: "formiga", nome: "Formiga", plural: "formigas", um: "uma formiga", classe: "ovelha",
    truque: { nome: "Trabalho em equipe", faz: "tem vantagem quando outra formiga cerca o mesmo herói" },
    chefes: ["Cabo Casca de Noz", "Cabo Torrão", "Cabo Fila"],
  },
  cupim: {
    id: "cupim", nome: "Cupim", plural: "cupins", um: "um cupim", classe: "javali",
    truque: { nome: "Rói a arma", faz: "cada mordida deixa o herói batendo mais fraco" },
    chefes: ["Cabo Serragem", "Cabo Rodapé", "Cabo Guarda-Roupa"],
  },
};

export const VILOES: Record<VilaoId, Vilao> = {
  ganso: {
    id: "ganso", bicho: "Ganso", um: "um ganso", classe: "lobo", servos: ["marreco", "pombo"],
    jeito: { nome: "Bicada de volta", faz: "quem bate nele de perto leva bicada na hora" },
    poder: { nome: "Grasnado de Comando", faz: "todos os servos dele agem de novo na mesma rodada" },
    aviso: "enchendo o papo…",
  },
  tatu: {
    id: "tatu", bicho: "Tatu", um: "um tatu", classe: "ovelha", servos: ["rinoceronte", "toupeira"],
    jeito: { nome: "Casco Grosso", faz: "o primeiro golpe de cada rodada só tira metade" },
    poder: { nome: "Bola de Casco", faz: "rola em linha reta e atropela todo mundo no caminho" },
    aviso: "se enrolando…",
  },
  urubu: {
    id: "urubu", bicho: "Urubu", um: "um urubu", classe: "coruja", servos: ["morcego", "gamba"],
    jeito: { nome: "Mau-Olhado", faz: "tem vantagem contra quem está com menos da metade da vida" },
    poder: { nome: "Rapina", faz: "voa até o herói mais fraco e rouba um grito seu" },
    aviso: "escolhendo a vítima…",
  },
  tamandua: {
    id: "tamandua", bicho: "Tamanduá", um: "um tamanduá", classe: "urso", servos: ["formiga", "cupim"],
    jeito: { nome: "Formigueiro", faz: "uma formiga nova entra na luta nas rodadas 3 e 6" },
    poder: { nome: "Linguada", faz: "puxa o herói mais distante para perto e bate nele" },
    aviso: "preparando a língua…",
  },
};

/** Que vilão é cada chefe rival. Os ids são os do save. */
const VILAO_DO_CHEFE: Record<PlayerId, VilaoId> = { encrenca: "ganso", cafune: "tatu", jeitinho: "urubu", pataquinha: "tamandua" };
export const vilaoDoChefe = (id: PlayerId): VilaoId => VILAO_DO_CHEFE[id] ?? "ganso";

export const eVilao = (corpo: CorpoId | undefined): corpo is VilaoId => VILAO_IDS.includes(corpo as VilaoId);

/** De quem são os servos desta terra: do dono, ou do vilão que mora mais perto quando ela é livre ou do jogador. */
export function vilaoDaTerra(w: WorldState, t: Territorio): VilaoId {
  if (t.dono !== null && t.dono !== JOGADOR) return vilaoDoChefe(getAi(w, t.dono).id);
  const longe = (id: string) => { const c = getTerritory(w, id); return Math.hypot(c.x - t.x, c.y - t.y); };
  const perto = w.territorios.filter((c) => c.capital && c.dono !== null && c.dono !== JOGADOR).sort((a, b) => longe(a.id) - longe(b.id))[0];
  return perto ? vilaoDoChefe(perto.dono!) : "ganso";
}

/** O bicho do save que vira o segundo servo do vilão. Os outros viram o primeiro. */
const SEGUNDO: readonly SpeciesId[] = ["ovelha", "coruja", "urso"];

/** Quantos servos de cada tipo há numa tropa. */
export function servosDaTropa(vilao: VilaoId, tropa: Tropa): Array<{ servo: ServoId; n: number }> {
  const [a, b] = VILOES[vilao].servos;
  const soma = (serve: (id: SpeciesId) => boolean) => SPECIES_IDS.reduce((n, id) => n + (serve(id) ? tropa[id] ?? 0 : 0), 0);
  return [{ servo: a, n: soma((id) => !SEGUNDO.includes(id)) }, { servo: b, n: soma((id) => SEGUNDO.includes(id)) }].filter((x) => x.n > 0);
}

/** "3 marrecos e 1 pombo": a guarda de um rival ou de uma terra sem dono. */
export const listarServos = (vilao: VilaoId, tropa: Tropa): string =>
  servosDaTropa(vilao, tropa).map(({ servo, n }) => `${n} ${n === 1 ? SERVOS[servo].nome.toLowerCase() : SERVOS[servo].plural}`).join(" e ");

export const nomeDoCorpo = (corpo: CorpoId): string => (eVilao(corpo) ? VILOES[corpo].bicho : SERVOS[corpo].nome);
export const classeDoCorpo = (corpo: CorpoId): SpeciesId => (eVilao(corpo) ? VILOES[corpo].classe : SERVOS[corpo].classe);
