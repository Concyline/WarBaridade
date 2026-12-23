import type { BatalhaPendente, Desfecho } from "./jogada";
import type { WorldState } from "./world";
import { parseBatalha, parseDesfecho, parseWorld } from "./world-save";

export const SPECIES_IDS = [
  "galinha",
  "ovelha",
  "coruja",
  "javali",
  "lobo",
  "urso",
] as const;

export type SpeciesId = (typeof SPECIES_IDS)[number];
/** "reserve" = descansando. "ready" = de elmo, e só vale nas vilas dos chefes. */
export type StandbyMode = "ready" | "reserve";

export interface Species {
  id: SpeciesId;
  name: string;
  stars: number;
  productionPerWorker: Resources;
  foodPerAnimal: number;
}

export interface Resources {
  patacas: number;
  madeira: number;
  comida: number;
}

export interface TroopGroup {
  count: number;
  working: number;
  standbyMode: StandbyMode;
}

export type TroopMap = Record<SpeciesId, TroopGroup>;

export const BUILDING_IDS = [
  "commandCenter",
  "barracks",
  "farm",
  "sawmill",
  "mint",
  "housing",
] as const;

export type BuildingId = (typeof BUILDING_IDS)[number];
export type Buildings = Record<BuildingId, number>;

/** Obra na fila. Datas em ISO; só uma obra roda por vez, então cada uma começa quando a anterior acaba. */
export interface BuildJob {
  id: number;
  building: BuildingId;
  startsAt: string;
  endsAt: string;
}

/** Um bicho em treino no Quartel. Mesma regra de datas da obra. */
export interface TrainJob {
  id: number;
  species: SpeciesId;
  startsAt: string;
  endsAt: string;
}

/** Filas da aldeia. As regras (custo, tempo, vagas) ficam em village.ts. */
export interface VillageQueues {
  /** Nunca volta atrás: um id cancelado não é reaproveitado. */
  nextId: number;
  build: BuildJob[];
  train: TrainJob[];
}

/** Passos do tutorial depois de nomear a vila (GDD §8.1), na ordem. */
export const PASSOS_TUTORIAL = ["trabalhar", "construir", "treinar", "turno", "batalhar", "diplomacia", "fim"] as const;
export type PassoTutorial = (typeof PASSOS_TUTORIAL)[number];

export interface Tutorial {
  passo: PassoTutorial;
  /** Refeito pelo menu: ensina igual, mas sem os empurrõezinhos da primeira vez. */
  revisao: boolean;
}

/** O que Comida, Patacas e Madeira treinam em cada herói. Custos e limites em base.ts. */
export const ATRIBUTOS = ["vida", "forca", "guarda"] as const;
export type Atributo = (typeof ATRIBUTOS)[number];
export const MAX_TREINO = 5;

/** Duas classes por herói. Nome e efeito ficam em herois.ts. */
export const CLASSES_DO_HEROI = {
  galinha: ["corneteira", "espadachim"],
  ovelha: ["muralha", "tricoteira"],
  coruja: ["olho", "assombracao"],
  javali: ["ariete", "couracado"],
  lobo: ["maestro", "cacador"],
  urso: ["glutao", "lutador"],
} as const satisfies Record<SpeciesId, readonly [string, string]>;
export type ClasseId = (typeof CLASSES_DO_HEROI)[SpeciesId][number];

/** Treino de um herói: de 0 a MAX_TREINO em cada atributo. */
export type TreinoDoHeroi = Record<Atributo, number> & { classe: ClasseId | null };
export type Herois = Record<SpeciesId, TreinoDoHeroi>;

/** Amizades de dois heróis. Quem são e as frases ficam em herois.ts. */
export const DUPLA_IDS = ["cincoDaManha", "loboECordeira", "tratorDeMel"] as const;
export type DuplaId = (typeof DUPLA_IDS)[number];
/** O que os heróis já viveram: quanto o sonho de cada um andou e quantas lutas cada dupla fez junta. Regras em sonhos.ts. */
export interface Feitos {
  sonhos: Record<SpeciesId, number>;
  duplas: Record<DuplaId, number>;
}

/** Os ajudantes da vila: bichos únicos, que não lutam. Quem são e o que rendem fica em ajudantes.ts. */
export const AJUDANTE_IDS = ["capivara", "castor", "esquilo", "jumento", "macaco", "preguica"] as const;
export type AjudanteId = (typeof AJUDANTE_IDS)[number];
/** Onde um ajudante trabalha: um prédio, a colheita de uma terra ou a cerca dela. */
export type LugarDeTrabalho = BuildingId | `colher:${string}` | `cercar:${string}`;

export interface AjudanteNaVila {
  /** Turnos já trabalhados: é a experiência dele. */
  turnos: number;
  /** null = de folga. */
  lugar: LugarDeTrabalho | null;
  /** Vai fazer hora extra neste turno. */
  extra: boolean;
  /** Enrolou-se na hora extra e descansa neste turno. */
  cansado: boolean;
  /** Turnos seguidos no mesmo lugar. */
  seguidos: number;
}

export interface Ajudantes {
  time: Record<AjudanteId, AjudanteNaVila>;
  /** Trabalho acumulado em cada lugar: de 1 a 3 montes. Ausente = 1. */
  montes: Partial<Record<LugarDeTrabalho, number>>;
  /** Degraus de cerca em cada terra do jogador. */
  cercas: Record<string, number>;
  /** O que o Quartel e o Alojamento prepararam para as lutas deste turno. */
  preparo: { forca: number; vida: number };
}

export interface GameState {
  villageName: string | null;
  resources: Resources;
  troops: TroopMap;
  buildings: Buildings;
  /** Os seis heróis do tabuleiro. Ausente = save de antes deles: comHerois (base.ts) cria a partir da tropa. */
  herois?: Herois;
  /** Quem trabalha na vila. Ausente = save de quando a tropa trabalhava: comAjudantes (ajudantes.ts) converte. */
  ajudantes?: Ajudantes;
  /** Sonhos e duplas. Ausente = ninguém começou: leia com feitosDe (sonhos.ts). */
  feitos?: Feitos;
  /** Hora da ilha (ISO). Só anda quando o turno passa: leia com relogio, de turno.ts. */
  lastTickAt: string;
  /** Ausente = save de quando o tempo andava sozinho: aTurnos (turno.ts) converte. */
  ritmo?: "turnos";
  /** Quando pegou o último presente do dia, em hora de verdade (ISO). */
  presenteEm?: string;
  /** Filas de construção e treino. Ausente (save antigo) = filas vazias; leia com getQueues. */
  queues?: VillageQueues;
  /** Mapa e players de IA. Saves antigos não têm: ensureWorld (ai.ts) cria. */
  world?: WorldState;
  /** Batalha que começou e ainda não teve o fim gravado (jogada.ts). O mundo espera por ela. */
  battle?: BatalhaPendente;
  /** Ausente (save antigo) = tutorial já feito. */
  tutorial?: Tutorial;
  /** Relatório da última batalha, até a pessoa fechar. */
  ultimoDesfecho?: Desfecho;
  /** Id do último pedido que valeu: o mesmo pedido reenviado não vale duas vezes (api/jogo.ts). */
  ultimaJogada?: string;
}

export interface Rates extends Resources {
  hunger: boolean;
}

export const MAX_RESOURCE = 999_999;
export const MAX_TICK_MINUTES = 8 * 60;
export const MAX_BUILDING_LEVEL = 10;
/** Limite de bichos por espécie que o save aceita. */
export const MAX_TROOP_COUNT = 999;

const zero: Resources = { patacas: 0, madeira: 0, comida: 0 };

export const SPECIES: Species[] = [
  {
    id: "galinha",
    name: "Galinha Guerreira",
    stars: 1,
    productionPerWorker: { patacas: 2, madeira: 1, comida: 3 },
    foodPerAnimal: 0.35,
  },
  {
    id: "ovelha",
    name: "Ovelha",
    stars: 2,
    productionPerWorker: { patacas: 3, madeira: 1, comida: 1 },
    foodPerAnimal: 0.45,
  },
  {
    id: "coruja",
    name: "Coruja",
    stars: 2,
    productionPerWorker: { patacas: 2, madeira: 2, comida: 0 },
    foodPerAnimal: 0.6,
  },
  {
    id: "javali",
    name: "Javali",
    stars: 4,
    productionPerWorker: { patacas: 4, madeira: 3, comida: 0 },
    foodPerAnimal: 1.4,
  },
  {
    id: "lobo",
    name: "Lobo",
    stars: 4,
    productionPerWorker: { patacas: 4, madeira: 1, comida: 0 },
    foodPerAnimal: 1.3,
  },
  {
    id: "urso",
    name: "Urso",
    stars: 5,
    productionPerWorker: { patacas: 6, madeira: 3, comida: 0 },
    foodPerAnimal: 2.3,
  },
];

export const BUILDINGS: Array<{
  id: BuildingId;
  name: string;
  description: string;
  effect: string;
}> = [
  {
    id: "commandCenter",
    name: "Centro do Chefe",
    description: "O coração da vila: comanda o crescimento do assentamento.",
    effect: "Libera o próximo nível dos outros prédios",
  },
  {
    id: "barracks",
    name: "Quartel",
    description: "Onde bicho medroso entra e bárbaro medroso de elmo sai.",
    effect: "Libera treinos e classes dos heróis",
  },
  {
    id: "farm",
    name: "Fazenda",
    description: "Planta a comida que enche o cofre e a barriga.",
    effect: "+40 Comida por turno a cada nível",
  },
  {
    id: "sawmill",
    name: "Serraria",
    description: "Madeira para as obras e para a guarda dos heróis.",
    effect: "+30 Madeira por turno a cada nível",
  },
  {
    id: "mint",
    name: "Armazém da Pataca",
    description: "Guarda e multiplica a moeda carimbada com pata de pato.",
    effect: "+20 Patacas por turno a cada nível",
  },
  {
    id: "housing",
    name: "Alojamento",
    description: "Beliches para todos. O urso dorme embaixo, por segurança.",
    effect: "Chama ajudantes novos e, com o tempo, mais heróis por luta",
  },
];

export function createInitialGameState(now: Date = new Date()): GameState {
  return {
    villageName: null,
    resources: { patacas: 120, madeira: 60, comida: 80 },
    troops: {
      // Só os três primeiros: um poder novo por vez. Javali, Lobo e Urso vêm com o Quartel ou com a conquista.
      galinha: { count: 8, working: 4, standbyMode: "reserve" },
      ovelha: { count: 5, working: 2, standbyMode: "reserve" },
      coruja: { count: 3, working: 1, standbyMode: "reserve" },
      javali: { count: 0, working: 0, standbyMode: "reserve" },
      lobo: { count: 0, working: 0, standbyMode: "reserve" },
      urso: { count: 0, working: 0, standbyMode: "reserve" },
    },
    buildings: { commandCenter: 1, barracks: 1, farm: 1, sawmill: 1, mint: 1, housing: 1 },
    herois: heroisNovos(),
    lastTickAt: now.toISOString(),
    ritmo: "turnos",
    queues: emptyQueues(),
    tutorial: { passo: "trabalhar", revisao: false },
  };
}

export function heroisNovos(): Herois {
  return Object.fromEntries(SPECIES_IDS.map((id) => [id, { vida: 0, forca: 0, guarda: 0, classe: null }])) as unknown as Herois;
}

export function emptyQueues(): VillageQueues {
  return { nextId: 1, build: [], train: [] };
}

export function getQueues(state: GameState): VillageQueues {
  return state.queues ?? emptyQueues();
}

interface SplitRates {
  species: Resources;
  buildings: Resources;
  foodConsumption: number;
}

/** Quanto do bônus de uma terra chega à vila do jogador sem ninguém colhendo. */
export const TERRA_SOZINHA = 0.15;

/** Bônus por minuto dos territórios do jogador. Sem mapa no save, é zero. */
function territoryRates(state: GameState): Resources {
  const total: Resources = { ...zero };
  for (const territorio of state.world?.territorios ?? []) {
    if (territorio.dono !== "jogador") continue;
    total.patacas += territorio.bonus.patacas;
    total.madeira += territorio.bonus.madeira;
    total.comida += territorio.bonus.comida;
  }
  // Sozinha, a terra dá só uma parte. O resto vem de quem vai lá colher (ajudantes.ts).
  const parte = state.ajudantes ? TERRA_SOZINHA : 1;
  return { patacas: total.patacas * parte, madeira: total.madeira * parte, comida: total.comida * parte };
}

function splitRates(state: GameState): SplitRates {
  const species: Resources = { ...zero };
  const lands = territoryRates(state);
  let foodConsumption = 0;

  for (const item of SPECIES) {
    const group = state.troops[item.id];
    species.patacas += item.productionPerWorker.patacas * group.working;
    species.madeira += item.productionPerWorker.madeira * group.working;
    species.comida += item.productionPerWorker.comida * group.working;
    // Quem descansa come metade. "ready" só existe nas vilas dos chefes: é a tropa que espera a guerra, e come cheio.
    const resting = group.count - group.working;
    const fullRations = group.working + (group.standbyMode === "reserve" ? resting * 0.5 : resting);
    foodConsumption += item.foodPerAnimal * fullRations;
  }
  if (state.ajudantes) foodConsumption += comidaDaVila(state);

  return {
    species,
    buildings: {
      patacas: state.buildings.mint * 2 + lands.patacas,
      madeira: state.buildings.sawmill * 3 + lands.madeira,
      comida: state.buildings.farm * 4 + lands.comida,
    },
    foodConsumption,
  };
}

/** Comida por minuto da ilha que a vila do jogador gasta: os seis heróis, os ajudantes e um lanche para cada terra. */
export const COMILANCA = { herois: 4.8, folga: 0.4, trabalho: 0.8, terra: 0.5 } as const;
function comidaDaVila(state: GameState): number {
  const trabalham = AJUDANTE_IDS.filter((id) => state.ajudantes!.time[id].lugar !== null).length;
  const terras = (state.world?.territorios ?? []).filter((t) => t.dono === "jogador" && !t.capital).length;
  return COMILANCA.herois + trabalham * (COMILANCA.trabalho - COMILANCA.folga) + AJUDANTE_IDS.length * COMILANCA.folga + terras * COMILANCA.terra;
}

/** Prédios, terras e bocas para alimentar. O que os ajudantes trazem no fim do turno entra em `rendaDoTurno` (ajudantes.ts). */
export function calculateRates(state: GameState): Rates {
  const split = splitRates(state);
  const rates: Resources = {
    patacas: split.species.patacas + split.buildings.patacas,
    madeira: split.species.madeira + split.buildings.madeira,
    comida: split.species.comida + split.buildings.comida - split.foodConsumption,
  };
  return { ...rates, hunger: rates.comida < 0 && state.resources.comida <= 0 };
}

/** Obras e treinos que terminam até `now`, na ordem em que terminam. Útil para avisos na tela. */
export function dueJobs(state: GameState, now: Date): Array<BuildJob | TrainJob> {
  const { build, train } = getQueues(state);
  return [...build, ...train]
    .filter((job) => Date.parse(job.endsAt) <= now.getTime())
    .sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt) || a.id - b.id);
}

function finishJob(state: GameState, job: BuildJob | TrainJob): GameState {
  const queues = getQueues(state);
  if ("building" in job) {
    const level = Math.min(MAX_BUILDING_LEVEL, state.buildings[job.building] + 1);
    return {
      ...state,
      buildings: { ...state.buildings, [job.building]: level },
      queues: { ...queues, build: queues.build.filter((item) => item.id !== job.id) },
    };
  }
  const group = state.troops[job.species];
  return {
    ...state,
    troops: {
      ...state.troops,
      [job.species]: { ...group, count: Math.min(MAX_TROOP_COUNT, group.count + 1) },
    },
    queues: { ...queues, train: queues.train.filter((item) => item.id !== job.id) },
  };
}

/**
 * Leva a vila até `now`, na hora da ilha. O intervalo é cortado em cada obra ou treino que termina no meio:
 * o prédio novo só produz, e o bicho novo só come, a partir da hora em que fica pronto.
 * Produção e fome contam no máximo MAX_TICK_MINUTES; as filas andam pelo relógio, sem esse teto.
 */
export function applyProduction(state: GameState, now: Date): GameState {
  const last = Date.parse(state.lastTickAt);
  // Data estragada no save: recomeça a contar de agora, em vez de congelar a vila.
  if (!Number.isFinite(last)) return { ...state, lastTickAt: now.toISOString() };
  if (now.getTime() <= last) return state;

  const productionEnd = Math.min(now.getTime(), last + MAX_TICK_MINUTES * 60_000);
  let clock = last;
  let next = state;
  const produceUntil = (time: number) => {
    const until = Math.min(time, productionEnd);
    if (until <= clock) return;
    next = { ...next, resources: produce(next, (until - clock) / 60_000) };
    clock = until;
  };

  for (const job of dueJobs(state, now)) {
    produceUntil(Date.parse(job.endsAt));
    next = finishJob(next, job);
  }
  produceUntil(now.getTime());
  return { ...next, lastTickAt: now.toISOString() };
}

/** Recursos depois de `minutes` com a mesma tropa e os mesmos prédios. */
function produce(state: GameState, minutes: number): Resources {
  const split = splitRates(state);
  const netFood =
    split.species.comida + split.buildings.comida - split.foodConsumption;
  const clamp = (value: number) => Math.min(MAX_RESOURCE, Math.max(0, value));

  // A fome entra no meio do intervalo: produção cheia até a comida zerar,
  // depois a produção da tropa cai pela metade (prédios não param).
  const fullMinutes =
    netFood < 0 ? Math.min(minutes, state.resources.comida / -netFood) : minutes;
  const speciesMinutes = fullMinutes + (minutes - fullMinutes) * 0.5;

  return {
    patacas: clamp(
      state.resources.patacas +
        split.buildings.patacas * minutes + split.species.patacas * speciesMinutes,
    ),
    madeira: clamp(
      state.resources.madeira +
        split.buildings.madeira * minutes + split.species.madeira * speciesMinutes,
    ),
    comida: clamp(state.resources.comida + netFood * minutes),
  };
}

export function buildingCost(id: BuildingId, currentLevel: number): Resources {
  const step = Math.max(1, currentLevel);
  switch (id) {
    case "commandCenter":
      return { patacas: 90 * step, madeira: 70 * step, comida: 25 * step };
    case "barracks":
      return { patacas: 50 + 35 * (step - 1), madeira: 35 + 25 * (step - 1), comida: 0 };
    case "farm":
      return { patacas: 35 + 25 * (step - 1), madeira: 25 + 20 * (step - 1), comida: 0 };
    case "sawmill":
      return { patacas: 35 + 25 * (step - 1), madeira: 0, comida: 15 + 10 * (step - 1) };
    case "mint":
      return { patacas: 0, madeira: 30 + 25 * (step - 1), comida: 20 + 15 * (step - 1) };
    case "housing":
      return { patacas: 40 + 30 * (step - 1), madeira: 45 + 35 * (step - 1), comida: 0 };
  }
}

export function canAfford(resources: Resources, cost: Resources): boolean {
  return (
    resources.patacas >= cost.patacas &&
    resources.madeira >= cost.madeira &&
    resources.comida >= cost.comida
  );
}

/** Palavra inteira. Plural entra sozinho, letra repetida e número no lugar de letra também. */
const BLOCKED_TERMS = [
  "admin", "administrador", "moderador", "oficial", "suporte",
  "porra", "porrinha", "merda", "merdinha", "bosta", "bostinha", "cu", "cuzao", "cuzinho", "cuzoes",
  "puta", "putinha", "putao", "putaria", "puto", "puteiro", "foda", "fodao", "foder", "fodido", "fodida",
  "fdp", "pqp", "vsf", "vtnc", "tnc", "sexo", "sexy", "porno", "penis", "vagina", "tesao", "xoxota", "xereca",
  "boquete", "siririca", "arrombado", "arrombada", "viado", "viadinho", "bicha", "bichona", "traveco", "sapatao",
  "vadia", "vagabunda", "piranhuda", "corno", "nazi", "nazismo", "racista", "racismo", "pedofilo", "pedofilia",
  "suicidio", "cocaina", "maconha", "fuck", "fucker", "fucking", "shit", "bitch", "nigger", "nigga", "porn",
];
/** Pedaço proibido até no meio de outra palavra: nenhum nome inocente contém isto. */
const BLOCKED_PARTS = [
  "caralh", "buceta", "boceta", "piroca", "punhet", "estupr", "hitler", "nazist", "fodase", "filhodaputa", "arromb",
];

const LEET_DIGITS: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
};

/** "porraa" e "porra" viram a mesma coisa. */
const semRepetir = (value: string) => value.replace(/(.)\1+/g, "$1");
const TERMS = new Set(BLOCKED_TERMS.flatMap((term) => [semRepetir(term), semRepetir(`${term}s`)]));
const PARTS = BLOCKED_PARTS.map(semRepetir);

export function containsBlockedTerm(value: string): boolean {
  const tokens = value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  // "p o r r a": letras soltas seguidas formam uma palavra só.
  const soltas = tokens.map((token) => (token.length === 1 ? token : " ")).join("").split(" ").filter((t) => t.length > 1);
  const trocar = (token: string) => token.replace(/[0-9]/g, (digit) => LEET_DIGITS[digit] ?? "");

  // Palavra inteira, com variantes de número colado ou no lugar de letra:
  // "Computador" e "Disputa" passam; "PORRA123", "Merda2" e "P0rra" não.
  const palavra = [...tokens, ...soltas].some((token) =>
    [...(token.match(/[a-z]+/g) ?? []), token.replace(/[0-9]/g, ""), trocar(token)]
      .some((candidate) => TERMS.has(semRepetir(candidate))));
  const colado = semRepetir(trocar(tokens.join("")));
  return palavra || PARTS.some((part) => colado.includes(part));
}

export function validateVillageName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 24) return null;
  if (!/^[\p{L}\p{N}][\p{L}\p{N} '\-]*[\p{L}\p{N}]$/u.test(name)) return null;
  if (containsBlockedTerm(name)) return null;
  return name;
}

export function villageNameError(raw: string): string | null {
  if (validateVillageName(raw)) return null;
  const trimmed = raw.trim();
  if (trimmed.length < 3) return "O nome da vila precisa de pelo menos 3 letras.";
  if (trimmed.length > 24) return "O nome da vila pode ter no máximo 24 caracteres.";
  return "Use letras, números, espaços, hífen ou apóstrofo — e nada de palavrão, a vila é família 10+.";
}

export function parseTroopMap(raw: unknown): TroopMap | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const result = {} as TroopMap;

  for (const id of SPECIES_IDS) {
    const group = input[id] as Partial<TroopGroup> | undefined;
    if (!group || typeof group !== "object") return null;
    const { count, working, standbyMode } = group;
    if (typeof count !== "number" || typeof working !== "number") return null;
    if (!Number.isInteger(count) || !Number.isInteger(working)) return null;
    if (count < 0 || count > MAX_TROOP_COUNT || working < 0 || working > count) return null;
    if (standbyMode !== "ready" && standbyMode !== "reserve") return null;
    result[id] = { count, working, standbyMode };
  }
  return result;
}

/**
 * Alocação enviada pelo cliente: só `working` tem valor. Quem não trabalha descansa.
 * `count` sempre vem do estado salvo no servidor — o cliente nunca inventa tropa.
 */
export function parseTroopAllocation(raw: unknown, current: TroopMap): TroopMap | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const result = {} as TroopMap;

  for (const id of SPECIES_IDS) {
    const group = input[id] as Partial<TroopGroup> | undefined;
    if (!group || typeof group !== "object") return null;
    const { working } = group;
    const count = current[id].count;
    if (typeof working !== "number" || !Number.isInteger(working)) return null;
    if (working < 0 || working > count) return null;
    result[id] = { count, working, standbyMode: "reserve" };
  }
  return result;
}

/** Lê uma fila salva. Item estragado ou repetido é descartado; o resto da fila continua. */
function parseJobs<T extends string>(raw: unknown, key: string, options: readonly T[], once: boolean) {
  const jobs: Array<{ id: number; what: T; startsAt: string; endsAt: string }> = [];
  for (const item of Array.isArray(raw) ? raw.slice(0, 50) : []) {
    if (!item || typeof item !== "object") continue;
    const { id, startsAt, endsAt } = item as Record<string, unknown>;
    const what = (item as Record<string, unknown>)[key] as T;
    if (!Number.isSafeInteger(id) || (id as number) < 1 || !options.includes(what)) continue;
    if (typeof startsAt !== "string" || typeof endsAt !== "string") continue;
    if (!(Date.parse(startsAt) <= Date.parse(endsAt))) continue;
    if (jobs.some((job) => job.id === id || (once && job.what === what))) continue;
    jobs.push({ id: id as number, what, startsAt, endsAt });
  }
  return jobs;
}

/** Save antigo não tem filas: entra com elas vazias. */
export function parseQueues(raw: unknown): VillageQueues {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return emptyQueues();
  const input = raw as Record<string, unknown>;
  const build = parseJobs(input.build, "building", BUILDING_IDS, true).map(
    ({ what, ...job }): BuildJob => ({ ...job, building: what }),
  );
  const used = new Set(build.map((job) => job.id));
  const train = parseJobs(input.train, "species", SPECIES_IDS, false)
    .filter((job) => !used.has(job.id))
    .map(({ what, ...job }): TrainJob => ({ ...job, species: what }));
  const saved = Number.isSafeInteger(input.nextId) ? (input.nextId as number) : 1;
  return { nextId: Math.max(saved, 1, ...[...build, ...train].map((job) => job.id + 1)), build, train };
}

/** null = ausente ou estragado: comHerois refaz a partir da tropa. */
function parseHerois(raw: unknown): Herois | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const lidos = heroisNovos();
  for (const id of SPECIES_IDS) {
    const heroi = (raw as Record<string, unknown>)[id] as Partial<TreinoDoHeroi> | undefined;
    if (!heroi || typeof heroi !== "object") return null;
    for (const atributo of ATRIBUTOS) {
      const nivel = heroi[atributo];
      if (!Number.isInteger(nivel) || nivel! < 0 || nivel! > MAX_TREINO) return null;
      lidos[id][atributo] = nivel!;
    }
    const classes: readonly unknown[] = CLASSES_DO_HEROI[id];
    lidos[id].classe = classes.includes(heroi.classe) ? heroi.classe! : null;
  }
  return lidos;
}

/** Sonhos e duplas. Um número estragado volta a zero, e o resto fica. */
function parseFeitos(raw: unknown): Feitos | null {
  if (!raw || typeof raw !== "object") return null;
  const { sonhos, duplas } = raw as Partial<Record<keyof Feitos, unknown>>;
  const contas = <K extends string>(de: unknown, ids: readonly K[]) => Object.fromEntries(ids.map((id) => {
    const n = de && typeof de === "object" ? (de as Record<string, unknown>)[id] : 0;
    return [id, Number.isInteger(n) ? Math.min(99_999, Math.max(0, n as number)) : 0];
  })) as Record<K, number>;
  return { sonhos: contas(sonhos, SPECIES_IDS), duplas: contas(duplas, DUPLA_IDS) };
}

const LUGAR = /^(colher|cercar):[a-z0-9-]{1,24}$/;
const lerLugar = (raw: unknown): LugarDeTrabalho | null =>
  typeof raw === "string" && ((BUILDING_IDS as readonly string[]).includes(raw) || LUGAR.test(raw)) ? (raw as LugarDeTrabalho) : null;
/** Número inteiro do save dentro dos limites. Estragado = o mínimo. */
const contaAte = (raw: unknown, minimo: number, maximo: number) => (Number.isInteger(raw) ? Math.min(maximo, Math.max(minimo, raw as number)) : minimo);

/** null = ausente ou estragado: comAjudantes refaz. Um pedaço estragado volta ao começo, e o resto fica. */
function parseAjudantes(raw: unknown): Ajudantes | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { time, montes, cercas, preparo } = raw as Partial<Record<keyof Ajudantes, unknown>>;
  if (!time || typeof time !== "object") return null;
  const usados = new Set<string>();
  const lidos = Object.fromEntries(AJUDANTE_IDS.map((id) => {
    const a = ((time as Record<string, unknown>)[id] ?? {}) as Partial<AjudanteNaVila>;
    const lugar = lerLugar(a.lugar);
    const vale = lugar !== null && !usados.has(lugar); // cada lugar só cabe um
    if (vale) usados.add(lugar);
    return [id, { turnos: contaAte(a.turnos, 0, 9_999), lugar: vale ? lugar : null, extra: vale && a.extra === true, cansado: a.cansado === true, seguidos: contaAte(a.seguidos, 0, 99) }];
  })) as Ajudantes["time"];
  const contas = (de: unknown, serve: (k: string) => boolean, maximo: number) =>
    Object.fromEntries(Object.entries(de && typeof de === "object" ? de : {}).slice(0, 120).filter(([k]) => serve(k)).map(([k, n]) => [k, contaAte(n, 0, maximo)]));
  const p = (preparo ?? {}) as Partial<Ajudantes["preparo"]>;
  const parte = (n: unknown) => (typeof n === "number" && n > 0 && n < 1 ? n : 0);
  return {
    time: lidos, montes: contas(montes, (k) => lerLugar(k) !== null, 3),
    cercas: contas(cercas, (k) => /^[a-z0-9-]{1,24}$/.test(k), 9), preparo: { forca: parte(p.forca), vida: parte(p.vida) },
  };
}

function parseTutorial(raw: unknown): Tutorial | null {
  if (!raw || typeof raw !== "object") return null;
  const { passo, revisao } = raw as Partial<Tutorial>;
  if (!PASSOS_TUTORIAL.includes(passo as PassoTutorial)) return null;
  return { passo: passo as PassoTutorial, revisao: revisao === true };
}

export function parseGameState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const state = raw as Partial<GameState>;
  const troops = parseTroopMap(state.troops);
  if (!troops) return null;
  if (!state.resources || !state.buildings || typeof state.lastTickAt !== "string") return null;

  const resources = state.resources as Partial<Resources>;
  const buildings = state.buildings as Partial<Buildings>;
  const finiteResource = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(MAX_RESOURCE, Math.max(0, value))
      : null;
  const patacas = finiteResource(resources.patacas);
  const madeira = finiteResource(resources.madeira);
  const comida = finiteResource(resources.comida);
  const level = (value: unknown) =>
    Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_BUILDING_LEVEL
      ? (value as number)
      : null;
  // Prédios da Thread 4: save antigo não tem, então entram com nível 1.
  const barracks = buildings.barracks === undefined ? 1 : level(buildings.barracks);
  const housing = buildings.housing === undefined ? 1 : level(buildings.housing);
  const commandCenter = level(buildings.commandCenter);
  const farm = level(buildings.farm);
  const sawmill = level(buildings.sawmill);
  const mint = level(buildings.mint);
  if (
    patacas === null ||
    madeira === null ||
    comida === null ||
    commandCenter === null ||
    barracks === null ||
    housing === null ||
    farm === null ||
    sawmill === null ||
    mint === null
  ) {
    return null;
  }

  // Mapa ausente ou estragado não derruba a vila: o campo some e ensureWorld gera outro.
  const world = state.world === undefined ? null : parseWorld(state.world);
  const battle = world && state.battle ? parseBatalha(state.battle, world) : null;
  const tutorial = parseTutorial(state.tutorial);
  const herois = parseHerois(state.herois);
  const feitos = parseFeitos(state.feitos);
  const ajudantes = parseAjudantes(state.ajudantes);
  const ultimoDesfecho = world && state.ultimoDesfecho ? parseDesfecho(state.ultimoDesfecho, world) : null;
  const { ultimaJogada, presenteEm } = state;

  return {
    villageName:
      state.villageName === null || validateVillageName(state.villageName)
        ? (state.villageName as string | null)
        : null,
    resources: { patacas, madeira, comida },
    troops,
    buildings: { commandCenter, barracks, farm, sawmill, mint, housing },
    ...(herois ? { herois } : {}),
    ...(feitos ? { feitos } : {}),
    ...(ajudantes ? { ajudantes } : {}),
    lastTickAt: state.lastTickAt,
    ...(state.ritmo === "turnos" ? { ritmo: "turnos" as const } : {}),
    ...(typeof presenteEm === "string" && Number.isFinite(Date.parse(presenteEm)) ? { presenteEm } : {}),
    queues: parseQueues(state.queues),
    ...(world ? { world } : {}),
    ...(battle ? { battle } : {}),
    ...(tutorial ? { tutorial } : {}),
    ...(ultimoDesfecho ? { ultimoDesfecho } : {}),
    ...(typeof ultimaJogada === "string" && ultimaJogada.length <= 64 ? { ultimaJogada } : {}),
  };
}
