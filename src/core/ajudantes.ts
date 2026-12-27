/**
 * O mutirão: seis ajudantes únicos, cada um num lugar por turno. TypeScript puro.
 *
 * A pessoa manda um ajudante para um prédio e, quando o turno passa, ele traz o que rendeu (`colher`). Os seis prédios
 * aceitam ajuda, e cada terra conquistada abre mais dois lugares: colher o que ela dá e levantar a cerca. Lugar sem
 * ninguém junta montes e rende mais depois, então vale a pena trocar todo mundo de lugar.
 *
 *   mandar(estado, "castor", "sawmill")            // ação do jogador
 *   previsao(estado, "castor", "sawmill")          // o que ele traria, e por quê: é o que a tela mostra
 *   colher(antes, depois)                          // no fim do turno: entrega tudo e conta o que aconteceu
 *
 * Nada aqui é sorteado de novo ao recarregar: o risco da hora extra sai da seed do mundo, do turno e do lugar.
 * Ordem de imports: game < balance < turno < ajudantes < base. Os números ficam em BALANCE.ajudantes.
 */
import { BALANCE } from "./balance.ts";
import {
  AJUDANTE_IDS, BUILDING_IDS, calculateRates, emptyQueues, getQueues, MAX_RESOURCE, SPECIES_IDS,
  type AjudanteId, type AjudanteNaVila, type Ajudantes, type BuildingId, type GameState, type LugarDeTrabalho, type Resources,
} from "./game.ts";
import { diaDaIlha } from "./turno.ts";

const A = BALANCE.ajudantes;
const RECURSOS = ["patacas", "madeira", "comida"] as const;
const nada = (): Resources => ({ patacas: 0, madeira: 0, comida: 0 });

// ───────────────────────────── Quem são ─────────────────────────────

export interface PerfilDoAjudante {
  nome: string;
  bicho: string;
  /** Onde rende mais. "terra" = colher ou cercar em qualquer terra. null = não tem ofício. */
  oficio: BuildingId | "terra" | null;
  jeito: { nome: string; faz: string };
  frase: string;
}

export const AJUDANTES: Record<AjudanteId, PerfilDoAjudante> = {
  capivara: {
    nome: "Capi", bicho: "Capivara", oficio: "farm", frase: "Calma. O milho não vai fugir.",
    jeito: { nome: "Sossego", faz: "nunca se enrola na hora extra" },
  },
  castor: {
    nome: "Toco", bicho: "Castor", oficio: "sawmill", frase: "Madeira boa é madeira roída.",
    jeito: { nome: "Dente afiado", faz: "rende 25% a mais onde já tem 2 ou 3 montes" },
  },
  esquilo: {
    nome: "Noz", bicho: "Esquilo", oficio: "mint", frase: "Contei três vezes. Falta uma. Conto de novo?",
    jeito: { nome: "Bochecha cheia", faz: "traz patacas a mais por terra que você tem" },
  },
  jumento: {
    nome: "Jerico", bicho: "Jumento", oficio: "terra", frase: "Vou. Mas vou reclamando.",
    jeito: { nome: "Lombo forte", faz: "levanta dois degraus de cerca de uma vez" },
  },
  macaco: {
    nome: "Mico", bicho: "Macaco", oficio: null, frase: "Deixa comigo! O que era mesmo?",
    jeito: { nome: "Quebra-galho", faz: "rende 30% a mais em qualquer lugar" },
  },
  preguica: {
    nome: "Devagar", bicho: "Preguiça", oficio: null, frase: "Já… vou… quase… lá…",
    jeito: { nome: "Pega no tranco", faz: "rende 20% a mais por turno seguido no mesmo lugar, até o dobro" },
  },
};

export const isAjudanteId = (raw: unknown): raw is AjudanteId => AJUDANTE_IDS.includes(raw as AjudanteId);

/** Já mora na vila? O Alojamento chama os outros. */
export const moraNaVila = (state: Pick<GameState, "buildings">, id: AjudanteId): boolean => state.buildings.housing >= A.chegaNoAlojamento[id];
export const moradoresDaVila = (state: Pick<GameState, "buildings">): AjudanteId[] => AJUDANTE_IDS.filter((id) => moraNaVila(state, id));

const novato = (turnos = 0): AjudanteNaVila => ({ turnos, lugar: null, extra: false, cansado: false, seguidos: 0 });
export const ajudantesNovos = (turnos = 0): Ajudantes => ({
  time: Object.fromEntries(AJUDANTE_IDS.map((id) => [id, novato(turnos)])) as Ajudantes["time"],
  montes: {}, cercas: {},
});

/** Leitura que serve para qualquer save. */
export const ajudantesDe = (state: GameState): Ajudantes => state.ajudantes ?? ajudantesNovos();

/**
 * Save de quando a tropa trabalhava na vila: a tropa se aposenta, e a experiência dela passa para os ajudantes. Quem estava
 * em treino no Quartel volta em Patacas, Madeira e Comida. Quem já tem ajudantes volta sem mudança.
 */
export function comAjudantes<T extends GameState>(state: T): T & { ajudantes: Ajudantes } {
  if (state.ajudantes) return state as T & { ajudantes: Ajudantes };
  const camas = SPECIES_IDS.reduce((n, id) => n + state.troops[id].count * BALANCE.especies[id].vagas, 0);
  // As 16 camas ocupadas da vila nova não contam como experiência.
  const turnos = Math.min(A.veterano.maximo, Math.floor(Math.max(0, camas - 16) / A.veterano.camasPorTurno));
  const filas = getQueues(state);
  const resources = { ...state.resources };
  for (const job of filas.train) for (const r of RECURSOS) resources[r] = Math.min(MAX_RESOURCE, resources[r] + BALANCE.especies[job.species].custo[r]);
  return {
    ...state, resources, ajudantes: ajudantesNovos(turnos),
    troops: Object.fromEntries(SPECIES_IDS.map((id) => [id, { count: 0, working: 0, standbyMode: "reserve" }])) as T["troops"],
    queues: { ...emptyQueues(), ...filas, train: [] },
  };
}

// ───────────────────────────── Lugares ─────────────────────────────

/** A terra de um lugar no mapa, ou null se é um prédio. */
export const terraDoLugar = (lugar: LugarDeTrabalho): string | null => (lugar.includes(":") ? lugar.slice(lugar.indexOf(":") + 1) : null);
const daTerra = (state: GameState, id: string) => state.world?.territorios.find((t) => t.id === id && t.dono === "jogador" && !t.capital);
const minhasTerras = (state: GameState) => (state.world?.territorios ?? []).filter((t) => t.dono === "jogador" && !t.capital);

/** Degraus de cerca numa terra. */
export const cercaDe = (state: GameState, terra: string): number => ajudantesDe(state).cercas[terra] ?? 0;
/** Quantas vezes a força e a vida de quem ataca esta terra: 1 sem cerca, menos com ela. */
export const pesoDaCerca = (state: GameState, terra: string): number => 1 - A.cerca.vale * cercaDe(state, terra);

/** Lugares que existem agora: os seis prédios e, em cada terra, a colheita e a cerca que falta. */
export function lugares(state: GameState): LugarDeTrabalho[] {
  return [...BUILDING_IDS, ...minhasTerras(state).flatMap((t): LugarDeTrabalho[] =>
    cercaDe(state, t.id) < A.cerca.degraus ? [`colher:${t.id}`, `cercar:${t.id}`] : [`colher:${t.id}`])];
}
export const lugarExiste = (state: GameState, lugar: unknown): lugar is LugarDeTrabalho => (lugares(state) as unknown[]).includes(lugar);

export const quemEstaEm = (state: GameState, lugar: LugarDeTrabalho): AjudanteId | null =>
  AJUDANTE_IDS.find((id) => ajudantesDe(state).time[id].lugar === lugar) ?? null;
/** De 1 a 3. A cerca não junta montes. */
export const montesEm = (state: GameState, lugar: LugarDeTrabalho): number => (juntaMontes(lugar) ? ajudantesDe(state).montes[lugar] ?? 1 : 1);
const juntaMontes = (lugar: LugarDeTrabalho) => lugar.startsWith("colher:") || lugar in A.base;

/** Quem mora aqui e está sem fazer nada neste turno. */
export const deFolga = (state: GameState): AjudanteId[] => moradoresDaVila(state).filter((id) => ajudantesDe(state).time[id].lugar === null);
export const trabalhando = (state: GameState): number => moradoresDaVila(state).length - deFolga(state).length;

// ───────────────────────────── Quanto rende ─────────────────────────────

const diaDe = (state: GameState): number => (state.world ? diaDaIlha(state.world) : 1);
/** Quanto a ilha inteira rende hoje: 1 no primeiro dia, e cresce até o fim da temporada. */
export const vezesDoDia = (state: GameState): number => 1 + A.porDia * (diaDe(state) - 1);

export const nivelDoAjudante = (a: Pick<AjudanteNaVila, "turnos">): number => Math.min(A.experiencia.maximo, 1 + Math.floor(a.turnos / A.experiencia.turnos));

const noOficio = (id: AjudanteId, lugar: LugarDeTrabalho): boolean => {
  const { oficio } = AJUDANTES[id];
  return oficio === "terra" ? terraDoLugar(lugar) !== null : oficio === lugar;
};

export interface Fator {
  nome: string;
  vezes: number;
}

export interface Previsao {
  /** O que ele traz se tudo der certo. */
  recursos: Resources;
  /** Por que rende isso, para a tela explicar. Só entra o que muda a conta. */
  fatores: Fator[];
  /** Degraus de cerca que sobem, e a madeira que custam. */
  cerca: number;
  /** Chance de se enrolar na hora extra, de 0 a 1. */
  risco: number;
}

function baseDoLugar(state: GameState, lugar: LugarDeTrabalho): Resources {
  if (lugar in A.base) {
    const id = lugar as keyof typeof A.base;
    const vezes = 1 + A.porNivel * (state.buildings[id] - 1);
    return porVezes(A.base[id], vezes);
  }
  const t = lugar.startsWith("colher:") ? daTerra(state, terraDoLugar(lugar)!) : undefined;
  return t ? porVezes(BALANCE.mundo.bonusPorTerreno[t.terreno], A.terra[t.nivel] ?? A.terra[1]) : nada();
}
const porVezes = (r: Resources, n: number): Resources => ({ patacas: r.patacas * n, madeira: r.madeira * n, comida: r.comida * n });

/** O que este ajudante traria deste lugar se o turno passasse agora. */
export function previsao(state: GameState, id: AjudanteId, lugar: LugarDeTrabalho, extra = false): Previsao {
  const a = ajudantesDe(state).time[id];
  const fatores: Fator[] = [];
  const conta = (nome: string, vezes: number) => { if (Math.abs(vezes - 1) > 0.001) fatores.push({ nome, vezes }); };
  const montes = montesEm(state, lugar);
  const J = A.jeitos;
  const seguidos = a.lugar === lugar ? a.seguidos : 0;
  const pegaExtra = extra && podeHoraExtra(lugar);
  if (juntaMontes(lugar)) {
    conta(`dia ${diaDe(state)} da ilha`, vezesDoDia(state));
    conta(`${montes} montes`, A.montes[montes - 1]!);
  }
  conta(`nível ${nivelDoAjudante(a)}`, 1 + A.experiencia.porNivel * (nivelDoAjudante(a) - 1));
  if (noOficio(id, lugar)) conta("é o ofício", A.oficio);
  if (id === "castor" && juntaMontes(lugar) && montes > 1) conta(AJUDANTES.castor.jeito.nome, J.castor);
  if (id === "macaco") conta(AJUDANTES.macaco.jeito.nome, J.macaco);
  if (id === "preguica") conta(AJUDANTES.preguica.jeito.nome, 1 + Math.min(J.preguica.maximo, J.preguica.porTurno * seguidos));
  if (pegaExtra) conta("hora extra", A.extra.ganho);
  const vezes = fatores.reduce((n, f) => n * f.vezes, 1);

  const recursos = porVezes(baseDoLugar(state, lugar), vezes);
  if (id === "esquilo" && juntaMontes(lugar)) recursos.patacas += J.esquilo * minhasTerras(state).length * vezesDoDia(state);
  for (const r of RECURSOS) recursos[r] = Math.round(recursos[r]);
  return {
    recursos, fatores,
    cerca: lugar.startsWith("cercar:") ? Math.min(A.cerca.degraus - cercaDe(state, terraDoLugar(lugar)!), id === "jumento" ? A.cerca.doJumento : 1) : 0,
    risco: pegaExtra && id !== "capivara" ? A.extra.risco : 0,
  };
}

/** Só onde se colhe: a cerca já sai inteira. */
export const podeHoraExtra = (lugar: LugarDeTrabalho): boolean => juntaMontes(lugar);

/** Tudo o que os ajudantes trazem neste turno, se ninguém se enrolar. */
export function colheitaPrevista(state: GameState): Resources {
  const total = nada();
  const { time } = ajudantesDe(state);
  for (const id of AJUDANTE_IDS) {
    const { lugar, extra } = time[id];
    if (lugar === null || !lugarExiste(state, lugar)) continue;
    const { recursos, cerca } = previsao(state, id, lugar, extra);
    for (const r of RECURSOS) total[r] += recursos[r];
    total.madeira -= cerca * A.cerca.madeira;
  }
  return total;
}

/** Quanto o cofre muda quando o turno passar: prédios, terras, ajudantes e a comida da vila. */
export function rendaDoTurno(state: GameState): Resources {
  const rates = calculateRates(state);
  const total = state.ajudantes ? colheitaPrevista(state) : nada();
  for (const r of RECURSOS) total[r] += rates[r] * BALANCE.mundo.turnoMin;
  return total;
}

/** Panela vazia e gastando mais do que entra: os ajudantes rendem metade, e o bando bate mais fraco. */
export const comFome = (state: GameState): boolean => state.resources.comida <= 0 && rendaDoTurno(state).comida < 0;

// ───────────────────────────── Ordens do jogador ─────────────────────────────

export interface RespostaDaOrdem {
  state: GameState;
  ok: boolean;
  mensagem: string;
}
const nao = (state: GameState, mensagem: string): RespostaDaOrdem => ({ state, ok: false, mensagem });

/** Quantos turnos ele ainda passa escondido, depois de uma invasão. */
export const assustado = (state: GameState, id: AjudanteId): number => ajudantesDe(state).time[id].susto ?? 0;
const emTurnos = (n: number) => `${n} ${n === 1 ? "turno" : "turnos"}`;

/** Quem está trabalhando nesta terra: colhendo ou fazendo cerca. */
export const ajudantesNaTerra = (state: GameState, terra: string): AjudanteId[] =>
  AJUDANTE_IDS.filter((id) => { const { lugar } = ajudantesDe(state).time[id]; return lugar !== null && terraDoLugar(lugar) === terra; });

/**
 * Invadiram a terra: quem trabalhava nela larga tudo e se esconde por alguns turnos, ganhe ou perca o bando. O que estava
 * juntado para colher também se perde. A cerca que já estava de pé fica. Altera `state`: passe uma cópia.
 */
export function fugirDaInvasao(state: GameState, terra: string): AjudanteId[] {
  const fugiram = ajudantesNaTerra(state, terra);
  if (!fugiram.length || !state.ajudantes) return [];
  const aj = state.ajudantes;
  const { [`colher:${terra}` as LugarDeTrabalho]: _, ...montes } = aj.montes;
  state.ajudantes = {
    ...aj, montes,
    time: { ...aj.time, ...Object.fromEntries(fugiram.map((id) => [id, { ...aj.time[id], lugar: null, extra: false, seguidos: 0, susto: A.susto }])) },
  };
  return fugiram;
}

/** null = pode ir; texto = o motivo, para o botão apagado. */
export function problemaDaOrdem(state: GameState, id: AjudanteId, lugar: LugarDeTrabalho): string | null {
  if (!moraNaVila(state, id)) return `Chega com o Alojamento no nível ${A.chegaNoAlojamento[id]}.`;
  if (ajudantesDe(state).time[id].cansado) return `${AJUDANTES[id].nome} se enrolou na hora extra e descansa neste turno.`;
  if (assustado(state, id)) return `${AJUDANTES[id].nome} fugiu da invasão e só volta em ${emTurnos(assustado(state, id))}.`;
  if (!lugarExiste(state, lugar)) return "Esse lugar não precisa de ajuda agora.";
  return null;
}

/** Manda um ajudante para um lugar, ou para a folga (null). Se já havia alguém lá, os dois trocam. A ordem vale até mudar. */
export function mandar(state: GameState, id: unknown, lugar: unknown): RespostaDaOrdem {
  if (!isAjudanteId(id)) return nao(state, "Esse ajudante não mora aqui.");
  const { nome } = AJUDANTES[id];
  const aj = ajudantesDe(state);
  const eu = aj.time[id];
  if (lugar === null) {
    if (eu.lugar === null) return nao(state, `${nome} já está de folga.`);
    return { state: comTime(state, { [id]: { ...eu, lugar: null, extra: false, seguidos: 0 } }), ok: true, mensagem: "" };
  }
  const motivo = problemaDaOrdem(state, id, lugar as LugarDeTrabalho);
  if (motivo) return nao(state, motivo);
  const destino = lugar as LugarDeTrabalho;
  if (eu.lugar === destino) return { state, ok: true, mensagem: "" };
  const outro = quemEstaEm(state, destino);
  return {
    state: comTime(state, {
      ...(outro ? { [outro]: { ...aj.time[outro], lugar: eu.lugar, extra: false, seguidos: 0 } } : {}),
      [id]: { ...eu, lugar: destino, extra: false, seguidos: 0 },
    }),
    ok: true, mensagem: "",
  };
}

/** Liga ou desliga a hora extra de quem já está num lugar. */
export function horaExtra(state: GameState, id: unknown, ligada: unknown): RespostaDaOrdem {
  if (!isAjudanteId(id)) return nao(state, "Esse ajudante não mora aqui.");
  const eu = ajudantesDe(state).time[id];
  if (eu.lugar === null || !podeHoraExtra(eu.lugar)) return nao(state, "Hora extra só onde se colhe alguma coisa.");
  return { state: comTime(state, { [id]: { ...eu, extra: ligada === true } }), ok: true, mensagem: "" };
}

const comTime = (state: GameState, muda: Partial<Ajudantes["time"]>): GameState => {
  const aj = ajudantesDe(state);
  return { ...state, ajudantes: { ...aj, time: { ...aj.time, ...muda } } };
};

// ───────────────────────────── Fim do turno ─────────────────────────────

export interface Colheita {
  total: Resources;
  /** Quem se enrolou na hora extra. */
  enrolados: AjudanteId[];
  /** Quem subiu de nível. */
  subiram: AjudanteId[];
}

/** Sorteio fixo: mesmo turno, mesmo lugar e mesma ilha dão sempre o mesmo resultado. */
function sorte(state: GameState, lugar: string): number {
  let h = 2166136261;
  for (const c of `${state.world?.seed ?? 0}|${state.world?.turno ?? 0}|${lugar}|extra`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/**
 * Entrega o trabalho do turno. `antes` é a vila como a pessoa a deixou (é dela que sai a conta que a tela mostrou);
 * `depois` é a vila com a produção dos prédios já somada. `invadidas` são as terras em que uma marcha chega neste turno: dali
 * ninguém traz nada, e o ajudante foge logo depois, quando a luta acontece (fugirDaInvasao).
 */
export function colher<T extends GameState>(antes: GameState, depois: T, invadidas: readonly string[] = []): { state: T; colheita: Colheita } {
  const aj = ajudantesDe(antes);
  const fome = comFome(antes);
  const colheita: Colheita = { total: nada(), enrolados: [], subiram: [] };
  const time = { ...aj.time };
  const montes: Ajudantes["montes"] = {};
  const cercas = { ...aj.cercas };
  let madeira = depois.resources.madeira;

  for (const lugar of lugares(antes)) {
    const id = quemEstaEm(antes, lugar);
    if (juntaMontes(lugar) && id === null) montes[lugar] = Math.min(A.montes.length, montesEm(antes, lugar) + 1);
    if (id === null || invadidas.includes(terraDoLugar(lugar) ?? "")) continue;
    const eu = aj.time[id];
    const p = previsao(antes, id, lugar, eu.extra);
    const enrolou = p.risco > 0 && sorte(antes, lugar) < p.risco;
    if (enrolou) colheita.enrolados.push(id);
    const parte = (fome ? 0.5 : 1) * (enrolou ? A.extra.enrolado / A.extra.ganho : 1);
    for (const r of RECURSOS) colheita.total[r] += Math.round(p.recursos[r] * parte);
    // Sem madeira, a cerca espera. Cada degrau é pago na hora em que sobe.
    const terra = terraDoLugar(lugar);
    for (let i = 0; i < p.cerca && terra && madeira >= A.cerca.madeira; i++) {
      madeira -= A.cerca.madeira;
      cercas[terra] = (cercas[terra] ?? 0) + 1;
    }
    const novo = { ...eu, turnos: eu.turnos + 1, seguidos: eu.seguidos + 1 };
    if (nivelDoAjudante(novo) > nivelDoAjudante(eu)) colheita.subiram.push(id);
    time[id] = enrolou ? { ...novo, lugar: null, extra: false, cansado: true, seguidos: 0 } : novo;
  }
  for (const id of AJUDANTE_IDS) if (aj.time[id].cansado) time[id] = { ...time[id], cansado: false };
  for (const id of AJUDANTE_IDS) {
    const { susto, ...resto } = time[id];
    if (susto) time[id] = susto > 1 ? { ...resto, susto: susto - 1 } : resto;
  }

  const soma = (r: keyof Resources, base: number) => Math.min(MAX_RESOURCE, Math.max(0, base + colheita.total[r]));
  const state = {
    ...depois,
    resources: { patacas: soma("patacas", depois.resources.patacas), madeira: soma("madeira", madeira), comida: soma("comida", depois.resources.comida) },
    ajudantes: { time, montes, cercas },
  };
  return { state, colheita };
}

/**
 * Tira da lista o que ficou para trás: terra perdida, cerca pronta ou mapa novo. Quem trabalhava lá volta para a folga.
 * Devolve o mesmo objeto se nada mudou.
 */
export function voltarDeOndeNaoExiste<T extends GameState>(state: T): T {
  const aj = state.ajudantes;
  if (!aj) return state;
  const valem = new Set<string>(lugares(state));
  const terras = new Set(minhasTerras(state).map((t) => t.id));
  const perdidos = AJUDANTE_IDS.filter((id) => aj.time[id].lugar !== null && (!valem.has(aj.time[id].lugar!) || !moraNaVila(state, id)));
  const cercasVelhas = Object.keys(aj.cercas).some((id) => !terras.has(id));
  const montesVelhos = Object.keys(aj.montes).some((l) => !valem.has(l));
  if (!perdidos.length && !cercasVelhas && !montesVelhos) return state;
  return {
    ...state,
    ajudantes: {
      ...aj,
      time: { ...aj.time, ...Object.fromEntries(perdidos.map((id) => [id, { ...aj.time[id], lugar: null, extra: false, seguidos: 0 }])) },
      cercas: Object.fromEntries(Object.entries(aj.cercas).filter(([id]) => terras.has(id))),
      montes: Object.fromEntries(Object.entries(aj.montes).filter(([l]) => valem.has(l))),
    },
  };
}
