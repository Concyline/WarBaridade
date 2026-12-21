/**
 * Players de IA do WarBaridade (GDD §6.5). TypeScript puro: sem DOM, Canvas ou React.
 *
 *   let estado = ensureWorld(save);                       // cria o mundo em saves antigos
 *   estado = applyProduction(estado, agora);              // game.ts: produção da vila + bônus das terras
 *   const r = advanceWorld(estado, agora);                // turnos do mundo: rivais jogam
 *   estado = r.state;  r.eventos.forEach(mostrarAviso);
 *
 * Atacar:   attackStatus -> prepareAttack -> createBattle(...) -> applyPlayerAttack
 * Defender: world.marchas -> prepareDefense -> createBattle(...) -> applyPlayerDefense
 *           (sem resposta, a tropa pronta se defende sozinha quando a marcha chega)
 * Acordos:  world.propostas -> answerProposal
 *
 * As funções que recebem GameState não alteram o original: devolvem um estado novo.
 * Nenhuma decisão usa Math.random nem o relógio: mesmo save + mesmo `now` = mesmo mundo.
 */
import { BALANCE } from "./balance";
import {
  applyResult, createBattle, readyTroops, result, step, TICK_MS, troopSlots, troopStrength,
  type OpcoesBatalha, type RelatorioBatalha, type Terreno, type Tropa,
} from "./battle";
import {
  applyProduction, buildingCost, calculateRates, canAfford, createInitialGameState, MAX_BUILDING_LEVEL, MAX_RESOURCE,
  SPECIES_IDS, type BuildingId, type GameState, type Resources, type SpeciesId, type TroopMap,
} from "./game";
import {
  addNews, alliesOf, betray, canReach, changeOpinion, changeReputation, dayOrNight, garrisonStrength, generateMap,
  getAi, getTerritory, isAshamed, JOGADOR, maiuscula, pactBetween, playerName, relation, roll, rollInt,
  setPact, shuffle, territoriesOf, territoryBonus,
  type Marcha, type Noticia, type Personalidade, type PlayerIA, type PlayerId, type Proposta, type Territorio,
  type WorldState,
} from "./world";

export type GameWithWorld = GameState & { world: WorldState };

// ───────────────────────────── Personagens ─────────────────────────────

export interface PerfilIA {
  id: PlayerId;
  vila: string;
  chefe: string;
  personalidade: Personalidade;
  especieFavorita: SpeciesId;
  terreno: Terreno;
  cor: string;
}

/** Os mesmos vizinhos do protótipo, um de cada personalidade. */
export const AI_PROFILES: readonly PerfilIA[] = [
  { id: "cafune", vila: "Vila Cafuné", chefe: "Dona Lãzinha", personalidade: "amistoso", especieFavorita: "ovelha", terreno: "campo", cor: "#d9829a" },
  { id: "jeitinho", vila: "Toca do Jeitinho", chefe: "Corujão Migué", personalidade: "oportunista", especieFavorita: "coruja", terreno: "floresta", cor: "#4f8f7a" },
  { id: "pataquinha", vila: "Porto Pataquinha", chefe: "Barão Melado", personalidade: "comerciante", especieFavorita: "urso", terreno: "mel", cor: "#d99a2b" },
  { id: "encrenca", vila: "Forte Encrenca", chefe: "Capitão Rosnado", personalidade: "agressivo", especieFavorita: "lobo", terreno: "forte", cor: "#a8322a" },
];

type Momento = "ola" | "alianca" | "recusado" | "guerra" | "traido" | "traindo" | "paz" | "troca" | "cobranca" | "presente" | "fimAlianca";

const FALAS: Record<Personalidade, Record<Momento, string>> = {
  amistoso: {
    ola: "Oi, vizinho! Aceita um chazinho?",
    alianca: "Vamos ser aliados? Já tricotei dois cachecóis iguais!",
    recusado: "Tudo bem... Vou guardar o cachecol para outro dia.",
    guerra: "Guerra? Mas eu fiz bolo...",
    traido: "Eu te dei um CACHECOL! Devolve!",
    traindo: "Desculpa! Desculpa! Desculpa!",
    paz: "Vamos fazer as pazes? Eu nem sabia brigar direito.",
    troca: "Sobrou aqui em casa. Quer trocar?",
    cobranca: "Me empresta um troquinho?",
    presente: "Fiz sopa demais, mandei um panelão para você!",
    fimAlianca: "Você nem me visita mais. Acabou a aliança!",
  },
  oportunista: {
    ola: "Opa, amigo! Amigo mesmo ou só hoje?",
    alianca: "Você está por cima, eu estou do seu lado. Fechado?",
    recusado: "Anotado. Eu nunca esqueço. Quase nunca.",
    guerra: "Vi a porta aberta e fui entrando.",
    traido: "Trair a MIM? Esse era o meu plano!",
    traindo: "Nada pessoal. Você estava distraído demais.",
    paz: "Que tal esquecer tudo? Eu já esqueci a parte em que errei.",
    troca: "Fiz um precinho de amigo. Amigo meu.",
    cobranca: "Uma ajudinha para o cofre?",
    presente: "Pega aí. Depois eu cobro.",
    fimAlianca: "Nossa aliança venceu, igual iogurte.",
  },
  agressivo: {
    ola: "GRRR! Digo... oi.",
    alianca: "Você luta bem. Vamos morder os outros juntos?",
    recusado: "NÃO? Ninguém diz não para mim! Só a minha mãe.",
    guerra: "Seu território parece gostoso. Estou indo!",
    traido: "Até que respeito. Agora CORRE.",
    traindo: "Cansei de ser legal. Durou bastante, vai!",
    paz: "Tá, chega. Eu precisava dormir mesmo.",
    troca: "Toma. E some.",
    cobranca: "Passa umas Patacas e eu mordo outro. Que tal?",
    presente: "Hmpf. Achei no chão.",
    fimAlianca: "Aliança acabou. Vou rosnar sozinho.",
  },
  comerciante: {
    ola: "Bem-vindo! Tudo aqui tem preço, até o bom dia.",
    alianca: "Assine aqui, aqui e aqui: vamos ser sócios?",
    recusado: "Uma pena. A oferta era imperdível, segundo eu mesmo.",
    guerra: "Vim fazer a cobrança. Com juros e ursos.",
    traido: "Isso NÃO estava no contrato!",
    traindo: "Letra miúda, página 47: eu podia fazer isso.",
    paz: "Guerra dá prejuízo. Vamos parar?",
    troca: "Promoção só hoje! Amanhã tem outra.",
    cobranca: "Chegou o seu boleto.",
    presente: "Amostra grátis! A próxima é paga.",
    fimAlianca: "Contrato encerrado. Foi um prazer lucrar com você.",
  },
};

// ───────────────────────────── Criação e migração ─────────────────────────────

/** Cria um mundo novo. Mesma seed e mesmo `now` = mesmo mundo. */
export function createWorld(seed: number, now: Date = new Date()): WorldState {
  const s = seed >>> 0;
  const sorteio = { rng: s };
  // O encrenqueiro nunca começa nos cantos perto do jogador.
  const [agressivos, calmos] = [true, false].map((sim) =>
    shuffle(sorteio, AI_PROFILES.filter((p) => (p.personalidade === "agressivo") === sim))) as [PerfilIA[], PerfilIA[]];
  const perto = calmos.slice(0, 2);
  const longe = shuffle(sorteio, [...calmos.slice(2), ...agressivos]);
  const ordem = [...perto, ...longe];
  const territorios = generateMap(sorteio, ordem.map((p) => ({
    id: p.id, nomeDaVila: p.vila, especieFavorita: p.especieFavorita, terreno: p.terreno,
  })));

  const players = [JOGADOR, ...AI_PROFILES.map((p) => p.id)];
  const ias = AI_PROFILES.map((p): PlayerIA => {
    const vila = createInitialGameState(now); // começa igualzinho ao jogador
    const jeito = BALANCE.ia.personalidades[p.personalidade];
    const opiniao: Record<PlayerId, number> = {};
    for (const outro of players) if (outro !== p.id) opiniao[outro] = jeito.opiniaoBase;
    return {
      id: p.id, vila: p.vila, chefe: p.chefe, cor: p.cor, personalidade: p.personalidade,
      especieFavorita: p.especieFavorita, recursos: vila.resources, tropa: vila.troops, predios: vila.buildings,
      opiniao, agirNoTurno: rollInt(sorteio, 2, jeito.agir[1]), obraAteTurno: 0, vinganca: null, fala: FALAS[p.personalidade].ola,
    };
  });

  return {
    versao: 1, seed: s, rng: sorteio.rng, turno: 0, ultimoTurnoEm: now.toISOString(),
    territorios, ias, pactos: [],
    reputacao: Object.fromEntries(players.map((id) => [id, BALANCE.mundo.reputacaoInicial])),
    marchas: [], propostas: [], noticias: [], vergonhaAte: {},
    sossegoAteTurno: BALANCE.ia.contraJogador.primeiroAtaque, proximoId: 1,
  };
}

export const hasWorld = (state: GameState): state is GameWithWorld => state.world !== undefined;

/**
 * Migração: save sem mundo (antigo ou estragado) ganha um; save com mundo volta sem mudança.
 * Sem `seed`, ela sai do próprio save, então abrir duas vezes o mesmo save antigo dá o mesmo mapa.
 */
export function ensureWorld(state: GameState, opcoes: { seed?: number; now?: Date } = {}): GameWithWorld {
  if (hasWorld(state)) return state;
  const seed = opcoes.seed ?? hash(`${state.villageName ?? ""}|${state.lastTickAt}`);
  return { ...state, world: createWorld(seed, opcoes.now ?? new Date()) };
}

/** FNV-1a de 32 bits. */
function hash(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

function copiar(state: GameState): GameWithWorld {
  if (!hasWorld(state)) throw new Error("Este save ainda não tem mundo. Chame ensureWorld antes.");
  return structuredClone(state);
}

// ───────────────────────────── Relógio do mundo ─────────────────────────────

export interface AvancoDoMundo {
  state: GameWithWorld;
  /** Notícias destes turnos, da mais antiga para a mais nova. */
  eventos: Noticia[];
  turnos: number;
}

/**
 * Processa os turnos que venceram até `now`. Pode ser chamada a cada quadro: sem turno vencido,
 * devolve o mesmo estado. Pause durante a batalha; os turnos atrasados rodam depois.
 *
 * Quem ficou longe não é punido: numa ausência maior que o aviso de ataque, nenhuma marcha chega
 * antes de o jogador ter o aviso inteiro para responder.
 */
export function advanceWorld(state: GameState, now: Date = new Date()): AvancoDoMundo {
  if (!hasWorld(state)) throw new Error("Este save ainda não tem mundo. Chame ensureWorld antes.");
  const passo = BALANCE.mundo.turnoMin * 60_000;
  const ultimo = new Date(state.world.ultimoTurnoEm).getTime();
  const vencidos = Math.floor((now.getTime() - ultimo) / passo);
  if (!(vencidos > 0)) return { state, eventos: [], turnos: 0 };

  const novo = copiar(state);
  const w = novo.world;
  const turnos = Math.min(vencidos, BALANCE.mundo.maxTurnosDeUmaVez);
  const aviso = BALANCE.ia.contraJogador.aviso;
  const ausente = turnos > aviso;
  if (ausente) for (const m of w.marchas) m.chegaNoTurno = Math.max(m.chegaNoTurno, w.turno + turnos + aviso);

  const eventos: Noticia[] = [];
  for (let i = 1; i <= turnos; i++) eventos.push(...rodarTurno(novo, !ausente || i === turnos));
  w.ultimoTurnoEm = new Date(ultimo + vencidos * passo).toISOString();
  return { state: novo, eventos, turnos };
}

/** Roda exatamente um turno, sem olhar o relógio. Útil para testes, tutorial e "passar o tempo". */
export function runWorldTurn(state: GameState): AvancoDoMundo {
  const novo = copiar(state);
  return { state: novo, eventos: rodarTurno(novo, true), turnos: 1 };
}

/** `presente` = o jogador está por perto: só assim as IAs marcham contra ele ou fazem propostas. */
function rodarTurno(g: GameWithWorld, presente: boolean): Noticia[] {
  const w = g.world;
  const guardadas = w.noticias;
  w.noticias = [];
  w.turno++;

  vencerPrazos(w);
  for (const m of w.marchas.filter((item) => item.chegaNoTurno <= w.turno)) chegarMarcha(g, m);
  crescerGuarnicoes(w);
  // Quem joga primeiro muda a cada turno, para ninguém ter vantagem fixa.
  const n = w.ias.length;
  for (let i = 0; i < n; i++) {
    const ia = w.ias[(w.turno + i) % n]!;
    cuidarDaVila(w, ia);
    if (w.turno >= ia.agirNoTurno) {
      const [min, max] = BALANCE.ia.personalidades[ia.personalidade].agir;
      ia.agirNoTurno = w.turno + rollInt(w, min, max);
      agir(g, ia, presente);
    }
  }

  const novas = w.noticias;
  w.noticias = [...novas, ...guardadas].slice(0, BALANCE.mundo.noticiasGuardadas);
  return novas.map((item) => ({ ...item })).reverse();
}

function vencerPrazos(w: WorldState): void {
  const I = BALANCE.ia;
  for (const p of w.pactos.filter((item) => item.ateTurno !== null && item.ateTurno <= w.turno)) {
    setPact(w, p.a, p.b, null);
  }
  // Guerra entre IAs cansa sozinha. A do jogador só acaba com acordo.
  for (const p of w.pactos.filter((item) => item.tipo === "guerra" && w.turno - item.desdeTurno >= I.guerraDura)) {
    if (p.a !== JOGADOR && p.b !== JOGADOR) fazerPaz(w, p.a, p.b);
  }
  for (const p of w.propostas.filter((item) => item.expiraNoTurno <= w.turno)) devolverProposta(w, p);

  for (const ia of w.ias) {
    if (ia.vinganca && ia.vinganca.ateTurno <= w.turno) ia.vinganca = null;
    if (w.turno % I.opiniaoVoltaCada === 0) {
      const base = I.personalidades[ia.personalidade].opiniaoBase;
      for (const [id, valor] of Object.entries(ia.opiniao)) ia.opiniao[id] = valor + Math.sign(base - valor) * Math.min(1, Math.abs(base - valor));
    }
    for (const outro of alliesOf(w, ia.id)) {
      if ((ia.opiniao[outro] ?? 0) >= I.aliancaAcabaAbaixoDe) continue;
      setPact(w, ia.id, outro, null);
      if (outro === JOGADOR) falar(ia, "fimAlianca");
      addNews(w, "fimAlianca", `${ia.vila} acabou a aliança com ${playerName(w, outro)}.`, ia.id, outro);
    }
  }
  if (w.turno % BALANCE.mundo.reputacaoVoltaCada === 0) {
    for (const [id, valor] of Object.entries(w.reputacao)) {
      if (valor < BALANCE.mundo.reputacaoInicial) changeReputation(w, id, 1);
    }
  }
}

function crescerGuarnicoes(w: WorldState): void {
  if (w.turno % BALANCE.mundo.guarnicaoCresceCada !== 0) return;
  for (const t of w.territorios) {
    if (t.capital || t.dono !== null) continue;
    if (troopStrength(t.guarnicao, "dia") >= BALANCE.mundo.forcaPorNivel[t.nivel]! * 0.9) continue;
    const id = SPECIES_IDS[rollInt(w, 0, Math.min(2, t.nivel))]!;
    t.guarnicao[id] = (t.guarnicao[id] ?? 0) + 1;
  }
}

// ───────────────────────────── Vila da IA: trabalhar, construir, treinar ─────────────────────────────

const falar = (ia: PlayerIA, momento: Momento) => { ia.fala = FALAS[ia.personalidade][momento]; };

function somar(r: Resources, mais: Resources, vezes = 1): Resources {
  const limite = (v: number) => Math.min(MAX_RESOURCE, Math.max(0, v));
  return {
    patacas: limite(r.patacas + mais.patacas * vezes),
    madeira: limite(r.madeira + mais.madeira * vezes),
    comida: limite(r.comida + mais.comida * vezes),
  };
}

const comoVila = (ia: PlayerIA): GameState => ({
  villageName: ia.vila, resources: ia.recursos, troops: ia.tropa, buildings: ia.predios,
  lastTickAt: new Date(0).toISOString(),
});

const contar = (tropas: TroopMap): Tropa =>
  Object.fromEntries(SPECIES_IDS.map((id) => [id, tropas[id].count])) as Tropa;

function juntar(tropas: TroopMap, tropa: Tropa, sinal: 1 | -1 = 1): void {
  for (const id of SPECIES_IDS) {
    const g = tropas[id];
    g.count = Math.min(999, Math.max(0, g.count + sinal * (tropa[id] ?? 0)));
    g.working = Math.min(g.working, g.count);
  }
}

/** Economia simplificada, com as mesmas regras de produção, fome e custo do jogador. */
function cuidarDaVila(w: WorldState, ia: PlayerIA): void {
  const I = BALANCE.ia;
  const jeito = I.personalidades[ia.personalidade];
  const minutos = BALANCE.mundo.turnoMin;

  // 1. Trabalhar
  const bonus = territoryBonus(w, ia.id);
  ia.recursos = somar(ia.recursos, bonus, minutos);
  ia.recursos = applyProduction(comoVila(ia), new Date(minutos * 60_000)).resources;
  const saldoDeComida = () => calculateRates(comoVila(ia)).comida + bonus.comida;
  const faltaComida = saldoDeComida() < 0;

  // 2. Construir: o prédio mais atrasado para o gosto desta IA (com fome, Fazenda primeiro)
  const niveis = ia.predios;
  const gosto = (id: BuildingId) => niveis[id] / (jeito.predios[id] * (id === "farm" && faltaComida ? 3 : 1));
  const obra = (Object.keys(jeito.predios) as BuildingId[])
    .filter((id) => niveis[id] < MAX_BUILDING_LEVEL && (id === "commandCenter" || niveis[id] <= niveis.commandCenter))
    .sort((a, b) => gosto(a) - gosto(b))[0];
  if (obra && w.turno >= ia.obraAteTurno) {
    const custo = buildingCost(obra, niveis[obra]);
    if (canAfford(ia.recursos, custo)) {
      ia.recursos = somar(ia.recursos, custo, -1);
      ia.obraAteTurno = w.turno + niveis[obra] * I.obraTurnosPorNivel;
      niveis[obra]++;
    }
  }

  // 3. Treinar, se houver cama e comida para mais uma boca
  const camas = I.camasBase + I.camasPorCentro * niveis.commandCenter;
  for (let i = 0; i < I.treinosPorTurno; i++) {
    const sobra = saldoDeComida();
    const podem = SPECIES_IDS.filter((id) => {
      const e = BALANCE.especies[id];
      return (id === ia.especieFavorita || niveis.commandCenter >= I.centroMinimo[id]) &&
        canAfford(ia.recursos, e.custo) && troopSlots(contar(ia.tropa)) + e.vagas <= camas && sobra >= e.comidaPorMin;
    });
    if (podem.length === 0) break;
    const id = podem.includes(ia.especieFavorita) && roll(w) < 0.45 ? ia.especieFavorita : podem[rollInt(w, 0, podem.length - 1)]!;
    ia.recursos = somar(ia.recursos, BALANCE.especies[id].custo, -1);
    ia.tropa[id].count++;
  }

  // 4. Dividir a tropa entre trabalho e guerra
  const fracao = Math.min(1, jeito.trabalha + (faltaComida ? I.fomeTrabalhaMais : 0));
  for (const id of SPECIES_IDS) {
    const g = ia.tropa[id];
    g.working = Math.round(g.count * fracao);
    g.standbyMode = "ready";
  }

  // 5. Reforçar a terra mais desfalcada com bichos prontos
  const cheia = (t: Territorio) =>
    troopStrength(t.guarnicao, "dia") / (BALANCE.mundo.forcaPorNivel[t.nivel]! * (1 + I.guardaPorCentro * (niveis.commandCenter - 1)));
  for (let i = 0; i < I.reforcosPorTurno; i++) {
    const fraca = territoriesOf(w, ia.id).filter((t) => cheia(t) < 1).sort((a, b) => cheia(a) - cheia(b))[0];
    const guardas = SPECIES_IDS.filter((id) => ia.tropa[id].count - ia.tropa[id].working > 1);
    if (!fraca || guardas.length === 0) break;
    const guarda = guardas[rollInt(w, 0, guardas.length - 1)]!;
    juntar(ia.tropa, { [guarda]: 1 }, -1);
    fraca.guarnicao[guarda] = (fraca.guarnicao[guarda] ?? 0) + 1;
  }
}

// ───────────────────────────── Decisões ─────────────────────────────

/** Força que o player consegue pôr em campo agora. */
export function readyStrength(state: GameWithWorld, quem: PlayerId): number {
  const w = state.world;
  const tropas = quem === JOGADOR ? state.troops : getAi(w, quem).tropa;
  return troopStrength(montarMarcha(readyTroops(tropas), Infinity), dayOrNight(w));
}

/** Escolhe um pouco de cada espécie até chegar na força pedida ou encher as vagas da marcha. */
function montarMarcha(prontos: Tropa, forca: number): Tropa {
  const marcha: Tropa = {};
  let vagas: number = BALANCE.batalha.vagasDaMarcha;
  let total = 0;
  for (let entrou = true; entrou && total < forca;) {
    entrou = false;
    for (const id of [...SPECIES_IDS].reverse()) {
      const e = BALANCE.especies[id];
      if (total >= forca || (marcha[id] ?? 0) >= (prontos[id] ?? 0) || e.vagas > vagas) continue;
      marcha[id] = (marcha[id] ?? 0) + 1;
      vagas -= e.vagas;
      total += e.forca;
      entrou = true;
    }
  }
  return marcha;
}

/**
 * Regra única de alvo das IAs. Capital nunca entra, de ninguém: a capital segura do GDD §6.1.
 * Terra sem dono colada na vila do jogador também fica livre para ele.
 */
export function canAiAttack(w: WorldState, iaId: PlayerId, t: Territorio): boolean {
  if (t.capital || t.dono === iaId || !canReach(w, iaId, t)) return false;
  if (t.dono === null) return !t.vizinhos.some((v) => { const o = getTerritory(w, v); return o.capital && o.dono === JOGADOR; });
  const pacto = pactBetween(w, iaId, t.dono)?.tipo;
  if (pacto === "alianca" || pacto === "tregua") return false;
  // Rival de IA nunca perde a última terra para outra IA: o mundo continua com quatro vizinhos.
  return t.dono === JOGADOR || territoriesOf(w, t.dono).length > 1;
}

/** Esta IA toparia uma aliança? Serve para IA com IA e para o jogador propor (tela de diplomacia). */
export function wouldAlly(state: GameWithWorld, iaId: PlayerId, com: PlayerId): boolean {
  const w = state.world;
  const I = BALANCE.ia;
  const ia = getAi(w, iaId);
  const jeito = I.personalidades[ia.personalidade];
  const pacto = pactBetween(w, iaId, com)?.tipo;
  return iaId !== com && pacto !== "alianca" && pacto !== "guerra" && ia.vinganca?.contra !== com &&
    alliesOf(w, iaId).length < I.maxAliancas &&
    (ia.opiniao[com] ?? 0) >= jeito.aliancaOpiniao && (w.reputacao[com] ?? 0) >= I.reputacaoParaAlianca &&
    (!jeito.exigeForca || readyStrength(state, com) >= readyStrength(state, iaId) * 0.8);
}

interface Ideia {
  nota: number;
  fazer: () => void;
}

/** Junta as ideias possíveis, dá nota conforme a personalidade e faz a melhor. */
function agir(g: GameWithWorld, ia: PlayerIA, presente: boolean): void {
  const w = g.world;
  const I = BALANCE.ia;
  const jeito = I.personalidades[ia.personalidade];
  const minha = readyStrength(g, ia.id);
  const cautela = I.cautelaPorTerra * Math.max(0, territoriesOf(w, ia.id).length - I.terrasTranquilas);
  const ideias: Ideia[] = [];
  const ideia = (nota: number, fazer: () => void) => {
    if (nota > 0) ideias.push({ nota: nota * (0.6 + 0.8 * roll(w)), fazer });
  };

  // Atacar
  for (const t of w.territorios) {
    if (!canAiAttack(w, ia.id, t)) continue;
    const contraJogador = t.dono === JOGADOR;
    const vinganca = t.dono !== null && ia.vinganca?.contra === t.dono;
    if (contraJogador && (!presente || w.marchas.length > 0 || (!vinganca && w.turno < w.sossegoAteTurno))) continue;
    const defesa = contraJogador
      ? Math.max(I.contraJogador.forcaMinima, readyStrength(g, JOGADOR))
      : garrisonStrength(w, t) * (t.terreno === "forte" ? BALANCE.mundo.forteVale : 1);
    const precisa = (jeito.risco + (contraJogador ? 0 : cautela)) * (vinganca ? I.vingancaRisco : 1);
    const razao = minha / defesa;
    if (razao < precisa) continue;
    const rel = t.dono === null ? null : relation(w, ia.id, t.dono);
    const vontade = rel === null ? jeito.atacarLivre
      : vinganca ? Math.max(1.5, jeito.emGuerra)
        : rel === "guerra" ? jeito.emGuerra
          : jeito.atacarDono * (rel === "hostil" ? 1.3 : rel === "amizade" ? 0.2 : 1);
    ideia(vontade * (0.6 + 0.1 * t.nivel) * Math.min(1.5, razao / precisa), () => {
      if (contraJogador) marcharContraJogador(g, ia, t, vinganca ? "vinganca" : "ambicao");
      else atacarNoMapa(w, ia, t, defesa);
    });
  }

  // Trair um aliado que ficou fraco
  for (const aliado of alliesOf(w, ia.id)) {
    const terras = w.territorios.filter((t) => t.dono === aliado && !t.capital && canReach(w, ia.id, t));
    const doJogador = aliado === JOGADOR;
    if (terras.length === 0 || (doJogador && (!presente || w.marchas.length > 0 || w.turno < w.sossegoAteTurno))) continue;
    const alvo = terras[rollInt(w, 0, terras.length - 1)]!;
    if (readyStrength(g, aliado) >= minha * jeito.traiSeRazao) continue;
    ideia(jeito.trair, () => {
      betray(w, ia.id, aliado);
      falar(ia, "traindo");
      if (doJogador) marcharContraJogador(g, ia, alvo, "traicao");
    });
  }

  // Conversar com os outros players
  for (const outro of [JOGADOR, ...w.ias.map((o) => o.id)]) {
    if (outro === ia.id) continue;
    const rel = relation(w, ia.id, outro);
    const pacto = pactBetween(w, ia.id, outro)?.tipo;
    const comJogador = outro === JOGADOR;
    if (comJogador && (!presente || w.propostas.length >= I.maxPropostas || w.propostas.some((p) => p.ia === ia.id))) continue;

    if (wouldAlly(g, ia.id, outro)) {
      ideia(jeito.alianca, () => {
        if (comJogador) propor(w, ia, "alianca");
        else if (wouldAlly(g, outro, ia.id)) aliar(w, ia.id, outro);
        else changeOpinion(w, ia.id, outro, I.opiniaoRecusa);
      });
    }
    if (rel === "guerra" && comJogador && ia.vinganca?.contra !== JOGADOR) ideia(jeito.paz, () => propor(w, ia, "paz"));
    if (rel === "guerra" || rel === "hostil") {
      if (comJogador && pacto === undefined) ideia(jeito.cobrar, () => propor(w, ia, "cobranca"));
      continue;
    }
    if (comJogador) {
      ideia(jeito.troca, () => propor(w, ia, "troca"));
      if (pacto === undefined && rel !== "amizade") ideia(jeito.cobrar * 0.7, () => propor(w, ia, "cobranca"));
      ideia(jeito.presente * (rel === "alianca" ? 1.5 : 1), () => presentear(g, ia));
    }
  }

  const melhor = ideias.reduce<Ideia | null>((a, b) => (a && a.nota >= b.nota ? a : b), null);
  melhor?.fazer();
}

// ───────────────────────────── Ataques ─────────────────────────────

function declararGuerra(w: WorldState, quem: PlayerId, contra: PlayerId): void {
  if (pactBetween(w, quem, contra)?.tipo !== "guerra") {
    setPact(w, quem, contra, "guerra");
    addNews(w, "guerra", `${maiuscula(playerName(w, quem))} entrou em guerra com ${playerName(w, contra)}.`, quem, contra);
  }
  changeOpinion(w, contra, quem, BALANCE.ia.opiniaoAtacado);
}

const temBicho = (tropa: Tropa) => SPECIES_IDS.some((id) => (tropa[id] ?? 0) > 0);

function dividir(tropa: Tropa): { fica: Tropa; volta: Tropa } {
  const fica: Tropa = {};
  const volta: Tropa = {};
  for (const id of SPECIES_IDS) {
    const n = tropa[id] ?? 0;
    const guarda = Math.ceil(n * BALANCE.ia.ficaDeGuarda);
    if (guarda > 0) fica[id] = guarda;
    if (n > guarda) volta[id] = n - guarda;
  }
  return { fica, volta };
}

/** Perdas de uma briga fora da tela. */
function apanhar(tropa: Tropa, fracao: number): Tropa {
  const sobra: Tropa = {};
  for (const id of SPECIES_IDS) {
    const n = tropa[id] ?? 0;
    const vivos = n - Math.round(n * fracao);
    if (vivos > 0) sobra[id] = vivos;
  }
  return temBicho(sobra) ? sobra : { galinha: 1 }; // sempre sobra uma galinha para contar a história
}

/** Briga entre IAs ou contra terra sem dono: conta rápida por força, com as mesmas taxas de perda. */
function atacarNoMapa(w: WorldState, ia: PlayerIA, t: Territorio, defesa: number): void {
  const R = BALANCE.resultado;
  const dono = t.dono;
  const marcha = montarMarcha(readyTroops(ia.tropa), defesa * BALANCE.ia.margemDaMarcha);
  if (!temBicho(marcha)) return;
  if (dono !== null) declararGuerra(w, ia.id, dono);
  const vergonha = (quem: PlayerId | null) => (quem !== null && isAshamed(w, quem) ? R.vergonhaForca : 1);
  const ataque = troopStrength(marcha, dayOrNight(w)) * vergonha(ia.id) * (0.8 + 0.4 * roll(w));
  const resistencia = defesa * vergonha(dono);
  const venceu = ataque > resistencia;
  const aperto = Math.min(ataque, resistencia) / Math.max(1, ataque, resistencia); // 1 = foi por pouco
  const doAtaque = apanhar(marcha, venceu ? R.perdaVencedor * aperto : R.perdaPerdedor);
  const daDefesa = apanhar(t.guarnicao, venceu ? R.perdaPerdedor : R.perdaVencedor * aperto);
  const contra = dono === null ? "os bichos da região" : playerName(w, dono);

  juntar(ia.tropa, marcha, -1);
  if (venceu) {
    const { fica, volta } = dividir(doAtaque);
    t.dono = ia.id;
    t.guarnicao = fica;
    juntar(ia.tropa, volta);
    juntar(ia.tropa, daDefesa); // GDD §6.3: sobreviventes do vencido mudam de lado
    ia.recursos = somar(ia.recursos, t.saque);
    if (dono !== null) getAi(w, dono).vinganca = { contra: ia.id, ateTurno: w.turno + BALANCE.ia.vingancaDura };
    addNews(w, "conquista", `${ia.vila} tomou ${t.nome} e espantou ${contra}!`, ia.id, dono, t.id);
  } else {
    t.guarnicao = daDefesa;
    juntar(ia.tropa, doAtaque);
    addNews(w, "ataqueFalhou", `${ia.vila} atacou ${t.nome} e voltou correndo, de capacete ao contrário.`, ia.id, dono, t.id);
  }
  envergonhar(w, venceu ? dono : ia.id, R.vergonhaMin);
}

function envergonhar(w: WorldState, quem: PlayerId | null, minutos: number): void {
  if (quem !== null) w.vergonhaAte[quem] = w.turno + Math.ceil(minutos / BALANCE.mundo.turnoMin);
}

function marcharContraJogador(g: GameWithWorld, ia: PlayerIA, t: Territorio, motivo: Marcha["motivo"]): void {
  const w = g.world;
  const C = BALANCE.ia.contraJogador;
  // Última trava da capital segura: mesmo que uma decisão nova erre o alvo, a marcha não sai.
  if (t.capital || t.dono !== JOGADOR) return;
  const fator = motivo === "vinganca" ? C.forcaVinganca : BALANCE.ia.personalidades[ia.personalidade].forcaJogador;
  const forca = Math.max(C.forcaMinima, readyStrength(g, JOGADOR) * fator);
  const tropa = montarMarcha(readyTroops(ia.tropa), forca);
  if (!temBicho(tropa)) return;
  juntar(ia.tropa, tropa, -1);
  declararGuerra(w, ia.id, JOGADOR);
  w.marchas.push({ id: w.proximoId++, ia: ia.id, alvo: t.id, tropa, chegaNoTurno: w.turno + C.aviso, motivo });
  w.sossegoAteTurno = w.turno + C.aviso + C.intervalo;
  if (motivo !== "traicao") falar(ia, motivo === "vinganca" ? "traido" : "guerra");
  addNews(w, "marcha", `${ia.vila} está marchando contra ${t.nome}! Prepare a tropa.`, ia.id, JOGADOR, t.id);
}

/** A marcha chegou e o jogador não assumiu a defesa: a tropa pronta se vira sozinha. */
function chegarMarcha(g: GameWithWorld, m: Marcha): void {
  const w = g.world;
  const t = getTerritory(w, m.alvo);
  const pacto = pactBetween(w, m.ia, JOGADOR)?.tipo;
  if (t.dono !== JOGADOR || t.capital || pacto !== "guerra") {
    mandarParaCasa(w, m);
    return;
  }
  const { ataque, defesa, opcoes } = montarDefesa(g, m);
  if (!temBicho(defesa)) {
    tomarDoJogador(w, m, m.tropa);
    return;
  }
  const luta = createBattle(ataque, defesa, { ...opcoes, ia: ["ataque", "defesa"] });
  step(luta, BALANCE.batalha.limiteMs + TICK_MS);
  aplicarDefesa(g, m, result(luta)!);
}

function mandarParaCasa(w: WorldState, m: Marcha): void {
  juntar(getAi(w, m.ia).tropa, m.tropa);
  w.marchas = w.marchas.filter((item) => item.id !== m.id);
}

function tomarDoJogador(w: WorldState, m: Marcha, sobreviventes: Tropa): void {
  const ia = getAi(w, m.ia);
  const t = getTerritory(w, m.alvo);
  const { fica, volta } = dividir(sobreviventes);
  t.dono = ia.id;
  t.guarnicao = fica;
  juntar(ia.tropa, volta);
  w.marchas = w.marchas.filter((item) => item.id !== m.id);
  addNews(w, "perda", `${ia.vila} tomou ${t.nome}. Sua tropa jura que foi sem querer.`, ia.id, JOGADOR, t.id);
}

// ───────────────────────────── Batalhas do jogador ─────────────────────────────

/** Por que não dá para atacar este território? null = pode atacar. */
export function attackStatus(state: GameWithWorld, territorioId: string): string | null {
  const w = state.world;
  const t = getTerritory(w, territorioId);
  if (t.capital) return t.dono === JOGADOR ? "É a sua vila. Guarde essa espada!" : "Capital não se ataca. É a regra da vizinhança.";
  if (t.dono === JOGADOR) return "Já é seu!";
  if (!canReach(w, JOGADOR, t)) return "Longe demais. Conquiste um vizinho antes.";
  if (t.dono !== null) {
    const pacto = pactBetween(w, JOGADOR, t.dono);
    if (pacto?.tipo === "alianca") return "É do seu aliado. Só traindo.";
    if (pacto?.tipo === "tregua") return "Vocês estão em trégua. Respire fundo.";
  }
  return null;
}

export interface BatalhaPreparada {
  ataque: Tropa;
  defesa: Tropa;
  /** Passe direto para createBattle. */
  opcoes: OpcoesBatalha;
}

const nomeDoJogador = (g: GameState) => g.villageName ?? "Sua vila";

/** Seed da luta: muda a cada turno e a cada alvo, sem gastar o sorteio do mundo. */
const seedDaLuta = (w: WorldState, alvo: string, extra = 0) => hash(`${w.seed}|${w.turno}|${alvo}|${extra}`);

/** Monta os dados do createBattle para o jogador atacar um território. */
export function prepareAttack(state: GameWithWorld, territorioId: string, enviados: Tropa): BatalhaPreparada {
  const motivo = attackStatus(state, territorioId);
  if (motivo) throw new RangeError(motivo);
  const w = state.world;
  const t = getTerritory(w, territorioId);
  return {
    ataque: { ...enviados }, defesa: { ...t.guarnicao },
    opcoes: {
      diaOuNoite: dayOrNight(w), terreno: t.terreno, saque: { ...t.saque }, ia: ["defesa"], captura: true,
      seed: seedDaLuta(w, t.id),
      nomes: { ataque: nomeDoJogador(state), defesa: t.dono === null ? `Bichos de ${t.nome}` : getAi(w, t.dono).vila },
      envergonhados: [
        ...(isAshamed(w, JOGADOR) ? ["ataque" as const] : []),
        ...(t.dono !== null && isAshamed(w, t.dono) ? ["defesa" as const] : []),
      ],
    },
  };
}

/** Leva o relatório da batalha para o mundo, a tropa e o cofre. Atacar um player começa uma guerra. */
export function applyPlayerAttack(state: GameWithWorld, territorioId: string, relatorio: RelatorioBatalha): GameWithWorld {
  const motivo = attackStatus(state, territorioId);
  if (motivo) throw new RangeError(motivo);
  const g = copiar(state);
  const w = g.world;
  const t = getTerritory(w, territorioId);
  const dono = t.dono;
  if (dono !== null) declararGuerra(w, JOGADOR, dono);
  g.troops = applyResult(g.troops, relatorio, "ataque");
  if (relatorio.conquista) {
    t.dono = JOGADOR;
    t.guarnicao = {};
    g.resources = somar(g.resources, relatorio.saque);
    impressionar(w, dono);
    addNews(w, "conquista", `${t.nome} agora é seu!`, JOGADOR, dono, t.id);
  } else {
    t.guarnicao = { ...relatorio.defesa.sobreviventes };
    if (!temBicho(t.guarnicao)) t.guarnicao = { galinha: 1 };
    if (dono !== null) {
      const ia = getAi(w, dono);
      ia.recursos = somar(ia.recursos, relatorio.saque);
    }
    addNews(w, "ataqueFalhou", `Vexame em ${t.nome}. Melhor não comentar.`, JOGADOR, dono, t.id);
  }
  envergonhar(w, relatorio.conquista ? dono : JOGADOR, relatorio.vergonha.duracaoMin);
  return g;
}

/** Vencer muda o que os outros pensam: valentão respeita, amigo da paz fica triste. */
function impressionar(w: WorldState, vencido: PlayerId | null): void {
  const efeito: Record<Personalidade, number> = { agressivo: 4, oportunista: 4, comerciante: 0, amistoso: vencido === null ? 0 : -4 };
  for (const ia of w.ias) if (ia.id !== vencido) changeOpinion(w, ia.id, JOGADOR, efeito[ia.personalidade]);
}

function acharMarcha(w: WorldState, id: number): Marcha {
  const m = w.marchas.find((item) => item.id === id);
  if (!m) throw new RangeError("Esta marcha já foi embora.");
  return m;
}

function montarDefesa(g: GameWithWorld, m: Marcha, enviados?: Tropa): BatalhaPreparada {
  const w = g.world;
  const t = getTerritory(w, m.alvo);
  return {
    ataque: { ...m.tropa },
    defesa: enviados ? { ...enviados } : montarMarcha(readyTroops(g.troops), Infinity),
    opcoes: {
      diaOuNoite: dayOrNight(w), terreno: t.terreno, saque: { ...t.saque }, ia: ["ataque"],
      captura: false, // derrota leve: o jogador perde a terra, não a tropa
      seed: seedDaLuta(w, t.id, m.id),
      nomes: { ataque: getAi(w, m.ia).vila, defesa: nomeDoJogador(g) },
      envergonhados: [
        ...(isAshamed(w, m.ia) ? ["ataque" as const] : []),
        ...(isAshamed(w, JOGADOR) ? ["defesa" as const] : []),
      ],
    },
  };
}

/** Defender ao vivo, antes de a marcha chegar. Sem `enviados`, vai toda a tropa pronta que couber. */
export function prepareDefense(state: GameWithWorld, marchaId: number, enviados?: Tropa): BatalhaPreparada {
  return montarDefesa(state, acharMarcha(state.world, marchaId), enviados);
}

export function applyPlayerDefense(state: GameWithWorld, marchaId: number, relatorio: RelatorioBatalha): GameWithWorld {
  const g = copiar(state);
  aplicarDefesa(g, acharMarcha(g.world, marchaId), relatorio);
  return g;
}

function aplicarDefesa(g: GameWithWorld, m: Marcha, relatorio: RelatorioBatalha): void {
  const w = g.world;
  const t = getTerritory(w, m.alvo);
  g.troops = applyResult(g.troops, relatorio, "defesa");
  const sobreviventes = temBicho(relatorio.ataque.sobreviventes) ? relatorio.ataque.sobreviventes : { galinha: 1 };
  if (relatorio.conquista) {
    const ia = getAi(w, m.ia);
    ia.recursos = somar(ia.recursos, relatorio.saque);
    tomarDoJogador(w, m, sobreviventes);
    envergonhar(w, JOGADOR, relatorio.vergonha.duracaoMin);
  } else {
    g.resources = somar(g.resources, relatorio.saque);
    mandarParaCasa(w, { ...m, tropa: relatorio.ataque.sobreviventes });
    impressionar(w, m.ia);
    envergonhar(w, m.ia, relatorio.vergonha.duracaoMin);
    addNews(w, "defesa", `Você defendeu ${t.nome}! ${getAi(w, m.ia).vila} fugiu tropeçando.`, JOGADOR, m.ia, t.id);
  }
}

// ───────────────────────────── Acordos ─────────────────────────────

const nada = (): Resources => ({ patacas: 0, madeira: 0, comida: 0 });
const NOME_RECURSO: Record<keyof Resources, string> = { patacas: "Patacas", madeira: "Madeira", comida: "Comida" };
const RECURSOS = Object.keys(NOME_RECURSO) as Array<keyof Resources>;

function aliar(w: WorldState, a: PlayerId, b: PlayerId): void {
  setPact(w, a, b, "alianca");
  changeOpinion(w, a, b, BALANCE.ia.opiniaoAlianca);
  changeOpinion(w, b, a, BALANCE.ia.opiniaoAlianca);
  addNews(w, "alianca", `${maiuscula(playerName(w, a))} e ${playerName(w, b)} agora são aliados!`, a, b);
}

function fazerPaz(w: WorldState, a: PlayerId, b: PlayerId): void {
  setPact(w, a, b, "tregua", BALANCE.ia.treguaDura);
  for (const [quem, sobre] of [[a, b], [b, a]] as const) {
    const ia = w.ias.find((item) => item.id === quem);
    if (!ia) continue;
    if (ia.vinganca?.contra === sobre) ia.vinganca = null;
    ia.opiniao[sobre] = Math.max(ia.opiniao[sobre] ?? 0, -20);
  }
  for (const m of w.marchas.filter((item) => [a, b].includes(item.ia) && [a, b].includes(JOGADOR))) mandarParaCasa(w, m);
  addNews(w, "paz", `${maiuscula(playerName(w, a))} e ${playerName(w, b)} fizeram as pazes. Ufa.`, a, b);
}

function propor(w: WorldState, ia: PlayerIA, tipo: Proposta["tipo"]): void {
  const I = BALANCE.ia;
  const oferece = nada();
  const pede = nada();
  if (tipo === "cobranca") pede.patacas = I.cobranca.patacas;
  if (tipo === "troca") {
    const da = RECURSOS.reduce((a, b) => (ia.recursos[b] > ia.recursos[a] ? b : a)); // oferece o que mais sobra
    const outros = RECURSOS.filter((r) => r !== da);
    const quer = outros[rollInt(w, 0, outros.length - 1)]!;
    const quanto = I.troca.minimo + I.troca.passo * rollInt(w, 0, I.troca.passos);
    // Amigo ganha desconto; oportunista cobra mais caro.
    const taxa = (ia.personalidade === "oportunista" ? 0.75 : 1) + (ia.opiniao[JOGADOR] ?? 0) / 200 + roll(w) * 0.3;
    oferece[da] = Math.min(Math.round((quanto * taxa) / 5) * 5, Math.floor(ia.recursos[da] / 2));
    pede[quer] = quanto;
    if (oferece[da] <= 0) return;
  }
  ia.recursos = somar(ia.recursos, oferece, -1);
  falar(ia, tipo);
  w.propostas.push({ id: w.proximoId++, ia: ia.id, tipo, oferece, pede, expiraNoTurno: w.turno + I.propostaVale, texto: ia.fala });
  addNews(w, "proposta", `${ia.chefe}, de ${ia.vila}, mandou uma proposta.`, ia.id, JOGADOR);
}

function devolverProposta(w: WorldState, p: Proposta): void {
  const ia = getAi(w, p.ia);
  ia.recursos = somar(ia.recursos, p.oferece);
  w.propostas = w.propostas.filter((item) => item.id !== p.id);
}

export interface RespostaDaProposta {
  state: GameWithWorld;
  ok: boolean;
  /** Frase pronta para a tela. */
  mensagem: string;
}

/** O jogador aceita ou recusa um acordo de world.propostas. */
export function answerProposal(state: GameWithWorld, propostaId: number, aceita: boolean): RespostaDaProposta {
  const original = state.world.propostas.find((p) => p.id === propostaId);
  if (!original) return { state, ok: false, mensagem: "Essa proposta já foi embora." };
  if (aceita && !canAfford(state.resources, original.pede)) {
    const falta = RECURSOS.find((r) => state.resources[r] < original.pede[r])!;
    return { state, ok: false, mensagem: `Falta ${NOME_RECURSO[falta]}.` };
  }

  const g = copiar(state);
  const w = g.world;
  const I = BALANCE.ia;
  const ia = getAi(w, original.ia);
  const pacto = pactBetween(w, ia.id, JOGADOR)?.tipo;
  // O mundo pode ter mudado desde a proposta (guerra declarada, paz já feita...).
  const caducou = original.tipo === "paz" ? pacto !== "guerra" : pacto === "guerra" || (original.tipo === "alianca" && pacto === "alianca");
  if (!aceita || caducou) {
    devolverProposta(w, original);
    if (caducou) return { state: g, ok: false, mensagem: "As coisas mudaram e essa proposta não vale mais." };
    changeOpinion(w, ia.id, JOGADOR, original.tipo === "cobranca" ? I.cobranca.opiniaoRecusa : I.opiniaoRecusa);
    falar(ia, "recusado");
    return { state: g, ok: true, mensagem: ia.fala };
  }

  w.propostas = w.propostas.filter((p) => p.id !== original.id);
  g.resources = somar(somar(g.resources, original.pede, -1), original.oferece);
  ia.recursos = somar(ia.recursos, original.pede);
  switch (original.tipo) {
    case "alianca":
      aliar(w, ia.id, JOGADOR);
      return { state: g, ok: true, mensagem: `Aliança com ${ia.vila} fechada!` };
    case "paz":
      fazerPaz(w, ia.id, JOGADOR);
      return { state: g, ok: true, mensagem: `Paz com ${ia.vila}. Ufa.` };
    case "troca":
      changeOpinion(w, ia.id, JOGADOR, I.opiniaoTroca);
      addNews(w, "troca", `Negócio fechado com ${ia.vila}.`, JOGADOR, ia.id);
      return { state: g, ok: true, mensagem: "Negócio fechado!" };
    case "cobranca":
      changeOpinion(w, ia.id, JOGADOR, I.cobranca.opiniaoPaga);
      if (!pacto) setPact(w, ia.id, JOGADOR, "tregua", I.treguaDura);
      return { state: g, ok: true, mensagem: `${ia.chefe} contou as Patacas e prometeu não morder. Por enquanto.` };
  }
}

function presentear(g: GameWithWorld, ia: PlayerIA): void {
  const P = BALANCE.ia.presente;
  const qual = RECURSOS.reduce((a, b) => (ia.recursos[b] > ia.recursos[a] ? b : a));
  const quanto = Math.min(P.maximo, Math.floor(ia.recursos[qual] * P.fracao));
  if (quanto <= 0) return;
  const pacote = { ...nada(), [qual]: quanto };
  ia.recursos = somar(ia.recursos, pacote, -1);
  g.resources = somar(g.resources, pacote);
  changeOpinion(g.world, ia.id, JOGADOR, BALANCE.ia.opiniaoPresente);
  falar(ia, "presente");
  addNews(g.world, "presente", `${ia.chefe} mandou ${quanto} de ${NOME_RECURSO[qual]} para você.`, ia.id, JOGADOR);
}
