/**
 * Jogadas: a porta única para mexer no save. O servidor (api/jogo.ts) e o modo local do navegador
 * chamam as mesmas duas funções:
 *
 *   emDia(state, agora)          // produção, filas e turnos do mundo até agora
 *   jogar(state, acao, agora)    // emDia + uma ação do jogador, validada do zero
 *
 * `acao` vem do cliente e não é confiável: ele manda só o pedido, nunca o estado.
 *
 * Batalha em duas etapas, para a luta ser ao vivo na tela e o resultado ser do servidor:
 *   1. "atacar" ou "defender" guarda em state.battle quem foi e contra quem. O mundo para e espera.
 *   2. a tela luta com lutaEmAndamento(state) e manda "luta" a cada poder e a cada poucos segundos. O save guarda os
 *      poderes e até onde a pessoa já viu: recarregar a página continua dali, não dá para ensaiar;
 *   3. "fecharBatalha" manda a lista completa. A luta é repetida aqui, com a mesma seed, e vale este resultado.
 *      Com `auto`, ou se a pessoa sumiu, a tropa usa os poderes sozinha do ponto em que parou.
 *
 * Ordem de imports: game < balance < battle < descanso < (village, world < diplomacy < ai) < jogada.
 */
import {
  advanceWorld, answerProposal, applyPlayerAttack, applyPlayerDefense, attackStatus, callGuard, comGuarda, ensureWorld, prepareAttack,
  prepareDefense, type BatalhaPreparada,
} from "./ai";
import { BALANCE } from "./balance";
import {
  createBattle, drainEvents, forcaDoAbatimento, isOver, result, step, TICK_MS, triggerPower, troopSlots, troopStrength,
  type BattleState, type Lado, type RelatorioBatalha, type Tropa,
} from "./battle";
import { cansar, prontosPara, realocar } from "./descanso";
import {
  askAllies, betrayAlly, declareWar, giveGift, hasWorld, leaveAlliance, proposeAlliance, proposePeace, proposeTrade,
  RECURSOS, splitReport, type GameWithWorld, type OfertaDeTroca, type Recurso, type Reforco,
} from "./diplomacy";
import {
  applyProduction, buildingCost, calculateRates, dueJobs, getQueues, parseTroopAllocation, PASSOS_TUTORIAL, SPECIES_IDS,
  validateVillageName, villageNameError,
  type BuildJob, type GameState, type PassoTutorial, type Resources, type SpeciesId, type TrainJob, type TroopMap,
} from "./game";
import { cancelJob, startBuilding, startTraining, trainCost } from "./village";
import { getTerritory, type PlayerId, type Territorio } from "./world";

// ───────────────────────────── Tipos públicos ─────────────────────────────

export interface BatalhaPendente {
  /** Onde é a luta. */
  territorio: string;
  /** null = o jogador ataca; número = ele defende contra esta marcha. */
  marcha: number | null;
  enviados: Tropa;
  reforcos: Reforco[];
  /** Quando começou (ISO). */
  desde: string;
  /** Poderes que o jogador já usou. */
  comandos?: ComandoDeBatalha[];
  /** Até onde a pessoa já viu a luta (BattleState.tempoMs). */
  visto?: number;
  /** A tropa entrou na luta com a comida zerada. */
  fome?: boolean;
}

export interface ComandoDeBatalha {
  /** Relógio da luta (BattleState.tempoMs) na hora do toque. */
  em: number;
  especie: SpeciesId;
}

export type Acao =
  | { tipo: "renomear"; nome: string }
  | { tipo: "alocar"; tropa: TroopMap }
  | { tipo: "construir"; predio: string }
  | { tipo: "treinar"; especie: SpeciesId; quantidade: number }
  | { tipo: "cancelar"; id: number }
  | { tipo: "atacar"; territorio: string; tropa: Tropa }
  | { tipo: "defender"; marcha: number; tropa: Tropa }
  /** Marca o ponto da luta: a lista completa de poderes até `em`. */
  | { tipo: "luta"; desde: string; comandos: ComandoDeBatalha[]; em: number }
  /** `auto` = a tropa termina sozinha, usando os poderes, a partir de `em`. */
  | { tipo: "fecharBatalha"; comandos: ComandoDeBatalha[]; em?: number; auto?: boolean }
  | { tipo: "lerRelatorio" }
  | { tipo: "chamarGuarda"; territorio: string }
  | { tipo: "responder"; proposta: number; aceita: boolean }
  | { tipo: "presentear"; ia: PlayerId; recursos: Resources }
  | { tipo: "trocar"; ia: PlayerId; oferta: OfertaDeTroca }
  | { tipo: "alianca" | "romper" | "guerra" | "paz" | "trair"; ia: PlayerId }
  | { tipo: "tutorial"; ir: "proximo" | "pular" | "refazer" };

/** Como a batalha terminou, já separando a tropa do jogador da dos aliados. */
export interface Desfecho {
  lado: Lado;
  territorio: string;
  relatorio: RelatorioBatalha;
  /** Só a parte do jogador nas baixas. */
  meu: RelatorioBatalha;
  /** Aliados na luta. Com ia = "jogador", é a guarda que mora na terra defendida. */
  aliados: Array<Reforco & { perdas: Tropa }>;
  /** Capturados que ficaram de guarda na terra tomada, por falta de cama. */
  guarda?: Tropa;
  /** Quando terminou (ISO). */
  quando: string;
}

export interface Resultado {
  /** Grave sempre que `mudou`, mesmo com ok = false: um "não" do chefe também fica na memória dele. */
  state: GameState;
  ok: boolean;
  /** Frase pronta para a tela. */
  mensagem: string;
  dica?: string;
  desfecho?: Desfecho;
}

// ───────────────────────────── Relógio ─────────────────────────────

/** Leva a vila e o mundo até `agora`. `mudou` = aconteceu algo que vale gravar, além da produção. */
export function emDia(state: GameState, agora: Date = new Date()): { state: GameState; mudou: boolean } {
  let mudou = dueJobs(state, agora).length > 0;
  let g = applyProduction(state, agora);
  if (!g.villageName) return { state: g, mudou }; // o mundo só nasce depois do nome
  if (!hasWorld(g)) {
    g = ensureWorld(g, { now: agora });
    mudou = true;
  }
  if (g.battle) {
    const limite = Date.parse(g.battle.desde) + BALANCE.batalhaEsperaMin * 60_000;
    if (agora.getTime() < limite) return { state: g, mudou };
    g = fecharBatalha(g as GameWithWorld, { auto: true }, agora).state;
    mudou = true;
  }
  const mundo = advanceWorld(g, agora);
  return { state: mundo.state, mudou: mudou || mundo.turnos > 0 };
}

// ───────────────────────────── Batalha ─────────────────────────────

export const ladoDoJogador = (b: BatalhaPendente): Lado => (b.marcha === null ? "ataque" : "defesa");

function prepararPendente(g: GameWithWorld, b: BatalhaPendente): BatalhaPreparada {
  const p = b.marcha === null
    ? prepareAttack(g, b.territorio, b.enviados, b.reforcos)
    : prepareDefense(g, b.marcha, b.enviados, b.reforcos);
  // Vale a fome de quando a luta começou: o cofre continua andando enquanto a pessoa luta.
  return { ...p, opcoes: { ...p.opcoes, famintos: b.fome ? [ladoDoJogador(b)] : [] } };
}

/** A luta que está esperando, do começo. A tela usa lutaEmAndamento. */
export function lutaPendente(state: GameState): BattleState | null {
  if (!state.battle || !hasWorld(state)) return null;
  const p = prepararPendente(state, state.battle);
  return createBattle(p.ataque, p.defesa, p.opcoes);
}

/** A luta no ponto em que a pessoa parou, com os poderes que ela já usou. */
export function lutaEmAndamento(state: GameState): BattleState | null {
  const luta = lutaPendente(state);
  if (!luta) return null;
  const b = state.battle!;
  avancar(luta, ladoDoJogador(b), b.comandos ?? [], b.visto ?? 0);
  drainEvents(luta); // o que já passou não estoura de novo na tela
  return luta;
}

/** Repete os poderes e leva a luta até `ate`. */
function avancar(luta: BattleState, lado: Lado, comandos: readonly ComandoDeBatalha[], ate: number): void {
  for (const c of comandos) {
    if (c.em > luta.tempoMs) step(luta, c.em - luta.tempoMs);
    if (isOver(luta)) return;
    triggerPower(luta, lado, c.especie);
  }
  if (ate > luta.tempoMs) step(luta, ate - luta.tempoMs);
}

/**
 * Repete a luta com os poderes que o jogador usou e vai até o fim. Altera a luta recebida.
 * Com `autoEm`, a tropa usa os poderes sozinha a partir desse ponto.
 */
export function repetirLuta(
  luta: BattleState, lado: Lado, comandos: readonly ComandoDeBatalha[], autoEm: number | null = null,
): RelatorioBatalha {
  avancar(luta, lado, comandos, autoEm ?? 0);
  if (autoEm !== null && !luta.ia.includes(lado)) luta.ia.push(lado);
  step(luta, BALANCE.batalha.limiteMs + TICK_MS);
  return result(luta)!;
}

function lerComandos(raw: unknown): ComandoDeBatalha[] | null {
  if (!Array.isArray(raw) || raw.length > 300) return null;
  const lidos: ComandoDeBatalha[] = [];
  let antes = 0;
  for (const item of raw) {
    const { em, especie } = (item ?? {}) as Partial<ComandoDeBatalha>;
    if (!Number.isInteger(em) || em! < antes || em! > BALANCE.batalha.limiteMs || em! % TICK_MS !== 0) return null;
    if (!SPECIES_IDS.includes(especie as SpeciesId)) return null;
    antes = em!;
    lidos.push({ em: em!, especie: especie! });
  }
  return lidos;
}

const lerInstante = (raw: unknown): number | null =>
  Number.isInteger(raw) && (raw as number) >= 0 && (raw as number) <= BALANCE.batalha.limiteMs + TICK_MS && (raw as number) % TICK_MS === 0
    ? (raw as number) : null;

/**
 * A lista da tela continua a que está guardada? Precisa repetir os poderes já gravados, não pode mexer no que a
 * pessoa já viu e não pode estar adiantada em relação ao relógio.
 */
function continua(b: BatalhaPendente, comandos: readonly ComandoDeBatalha[], em: number, agora: Date): boolean {
  const antes = b.comandos ?? [];
  const { velocidadeMaxima, folgaMs } = BALANCE.relogioDaLuta;
  const novos = comandos.slice(antes.length);
  return comandos.length >= antes.length
    && antes.every((c, i) => c.em === comandos[i]!.em && c.especie === comandos[i]!.especie)
    && (novos.length === 0 || novos[0]!.em >= (b.visto ?? 0))
    && Math.max(em, novos[novos.length - 1]?.em ?? 0) <= (agora.getTime() - Date.parse(b.desde)) * velocidadeMaxima + folgaMs;
}

/** Guarda o ponto da luta. Pedido velho ou fora de ordem não muda nada. */
function marcarLuta(g: GameWithWorld, a: Pedido, agora: Date): Resultado {
  const b = g.battle;
  const comandos = lerComandos(a.comandos);
  const em = lerInstante(a.em);
  if (!b || b.desde !== a.desde) return nao(g, "Essa batalha já acabou.");
  if (!comandos || em === null) return nao(g, "O juiz não entendeu essa batalha.");
  if (!continua(b, comandos, em, agora)) return nao(g, "A luta já passou desse ponto.");
  const visto = Math.max(b.visto ?? 0, em, comandos[comandos.length - 1]?.em ?? 0);
  return { state: { ...g, battle: { ...b, comandos, visto } }, ok: true, mensagem: "" };
}

interface Fecho {
  comandos?: readonly ComandoDeBatalha[];
  em?: number;
  auto?: boolean;
}

function fecharBatalha(g: GameWithWorld, pedido: Fecho, agora: Date): Resultado {
  const { battle: b, ...resto } = g;
  if (!b) return nao(g, "Essa batalha já acabou. A tropa se virou sozinha.");
  let luta: BattleState;
  try {
    luta = lutaPendente(g)!;
  } catch (erro) {
    // Save mexido por fora: melhor cancelar a luta do que travar a vila para sempre.
    if (!(erro instanceof RangeError)) throw erro;
    return { state: resto, ok: false, mensagem: "O campo de batalha sumiu do mapa. Todo mundo voltou para casa." };
  }
  const lado = ladoDoJogador(b);
  // Lista que não bate com a guardada: vale a guardada, e a tropa termina sozinha dali.
  const vale = pedido.comandos !== undefined && continua(b, pedido.comandos, pedido.em ?? 0, agora);
  const comandos = vale ? pedido.comandos! : (b.comandos ?? []);
  const autoEm = !vale || pedido.auto ? Math.max(b.visto ?? 0, vale ? (pedido.em ?? 0) : 0) : null;
  const relatorio = repetirLuta(luta, lado, comandos, autoEm);
  const reforcos = b.marcha === null ? b.reforcos : comGuarda(g, b.marcha, b.reforcos);
  const { meu, aliados } = splitReport(relatorio, lado, reforcos);
  let state: GameWithWorld = b.marcha === null
    ? applyPlayerAttack(resto, b.territorio, relatorio, b.reforcos)
    : applyPlayerDefense(resto, b.marcha, relatorio, b.reforcos);
  let guarda: Tropa | undefined;
  if (lado === "ataque") {
    const lutaram: Tropa = { ...meu.ataque.sobreviventes };
    if (relatorio.conquista) {
      guarda = { ...getTerritory(state.world, b.territorio).guarnicao };
      for (const id of SPECIES_IDS) lutaram[id] = (lutaram[id] ?? 0) + relatorio.capturados[id] - (guarda[id] ?? 0);
    }
    state = cansar(state, lutaram, agora);
  }
  if (relatorio.vencedor === lado) state = passarDe(state, "batalhar");
  const desfecho: Desfecho = {
    lado, territorio: b.territorio, relatorio, meu, aliados, quando: agora.toISOString(),
    ...(guarda && troopSlots(guarda) > 0 ? { guarda } : {}),
  };
  return { state: { ...state, ultimoDesfecho: desfecho }, ok: true, mensagem: relatorio.resumo, desfecho };
}

export type Risco = "facil" | "equilibrado" | "perigoso";

export interface Previsao {
  risco: Risco;
  minhaForca: number;
  forcaDeles: number;
}

/** Previsão para a tela de preparação. Conta vergonha, fome, paliçada, hora do dia e reforço dos aliados. */
export function preverRisco(p: BatalhaPreparada, lado: Lado): Previsao {
  const { diaOuNoite, terreno } = p.opcoes;
  const forca = (l: Lado) => Math.round(
    troopStrength(p[l], diaOuNoite) *
    forcaDoAbatimento(p.opcoes, l) *
    (l === "defesa" && terreno === "forte" ? BALANCE.mundo.forteVale : 1),
  );
  const minhaForca = forca(lado);
  const forcaDeles = forca(lado === "ataque" ? "defesa" : "ataque");
  const razao = minhaForca / Math.max(1, forcaDeles);
  const { apertado, facil } = BALANCE.previsao;
  return { risco: razao >= facil ? "facil" : razao >= apertado ? "equilibrado" : "perigoso", minhaForca, forcaDeles };
}

// ───────────────────────────── Tutorial ─────────────────────────────

export const passoAtual = (state: GameState): PassoTutorial => state.tutorial?.passo ?? "fim";

/** O alvo mais fácil para a primeira batalha. */
export function alvoDoTutorial(state: GameWithWorld): Territorio | null {
  const forca = (t: Territorio) => troopStrength(t.guarnicao, "dia");
  return state.world.territorios
    .filter((t) => t.dono === null && attackStatus(state, t.id) === null)
    .sort((a, b) => forca(a) - forca(b))[0] ?? null;
}

const trabalhando = (tropas: TroopMap) => SPECIES_IDS.reduce((soma, id) => soma + tropas[id].working, 0);

/** Se o tutorial está neste passo, vai para o seguinte. */
function passarDe<T extends GameState>(g: T, passo: PassoTutorial): T {
  if (!g.tutorial || g.tutorial.passo !== passo || passo === "fim") return g;
  const proximo = PASSOS_TUTORIAL[PASSOS_TUTORIAL.indexOf(passo) + 1]!;
  const novo = { ...g, tutorial: { ...g.tutorial, passo: proximo } };
  // Ninguém trava no tutorial por falta de Pataca: completa o que faltar para o passo seguinte.
  if (g.tutorial.revisao) return novo;
  if (proximo === "construir") novo.resources = noMinimo(g.resources, buildingCost("farm", g.buildings.farm));
  if (proximo === "treinar") novo.resources = noMinimo(g.resources, trainCost("galinha"));
  return novo;
}

const noMinimo = (r: Resources, custo: Resources): Resources => ({
  patacas: Math.max(r.patacas, custo.patacas), madeira: Math.max(r.madeira, custo.madeira), comida: Math.max(r.comida, custo.comida),
});

/** Primeira obra e primeiro treino do tutorial: o primeiro da fila sai logo e os outros adiantam junto. */
function apressar<T extends BuildJob | TrainJob>(fila: T[]): T[] {
  const primeiro = fila[0];
  if (!primeiro) return fila;
  const mover = (iso: string, ms: number) => new Date(Date.parse(iso) - ms).toISOString();
  const ganho = Math.max(0, Date.parse(primeiro.endsAt) - Date.parse(primeiro.startsAt) - BALANCE.tutorial.prontoEmSegundos * 1_000);
  return fila.map((job, i) => ({ ...job, startsAt: i === 0 ? job.startsAt : mover(job.startsAt, ganho), endsAt: mover(job.endsAt, ganho) }));
}

function depoisDe(g: GameState, passo: "construir" | "treinar"): GameState {
  if (passoAtual(g) !== passo) return g;
  const filas = getQueues(g);
  const rapida = g.tutorial!.revisao ? filas
    : passo === "construir" ? { ...filas, build: apressar(filas.build) } : { ...filas, train: apressar(filas.train) };
  return passarDe({ ...g, queues: rapida }, passo);
}

// ───────────────────────────── Ações ─────────────────────────────

type Pedido = Record<string, unknown>;
type NoMapa = (g: GameWithWorld, a: Pedido, agora: Date) => Resultado;

const nao = (state: GameState, mensagem: string): Resultado => ({ state, ok: false, mensagem });

function lerMarcha(g: GameState, raw: unknown, luta: Lado): Tropa | string {
  const pedido = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<SpeciesId, unknown>>;
  const prontos = prontosPara(g, luta);
  const marcha: Tropa = {};
  for (const id of SPECIES_IDS) {
    const n = pedido[id] ?? 0;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0) return "Não entendi quem vai para a luta.";
    if (n > prontos[id]) return "Tem bicho nessa marcha que está trabalhando, descansando ou procurando o elmo. Confira a tropa.";
    if (n > 0) marcha[id] = n;
  }
  const vagas = troopSlots(marcha);
  if (vagas === 0) return "Leve pelo menos um bicho pronto. Guerra sozinho é passeio.";
  if (vagas > BALANCE.batalha.vagasDaMarcha) return "Não cabe tanto bicho na marcha. O urso já está no colo da ovelha.";
  return marcha;
}

const lerRecursos = (raw: unknown): Resources => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<Recurso, unknown>>;
  return Object.fromEntries(RECURSOS.map((id) => [id, typeof r[id] === "number" ? r[id] : 0])) as unknown as Resources;
};

function lerOferta(raw: unknown): OfertaDeTroca {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<OfertaDeTroca>;
  return { da: o.da!, quer: o.quer!, quantoDa: Number(o.quantoDa), quantoQuer: Number(o.quantoQuer) }; // proposeTrade valida
}

const NA_VILA = {
  alocar(g: GameState, a: Pedido, agora: Date): Resultado {
    const troops = parseTroopAllocation(a.tropa, g.troops);
    if (!troops) return nao(g, "A tropa mudou. Confira quem trabalha e tente de novo.");
    const naLuta = g.battle?.enviados ?? {};
    if (SPECIES_IDS.some((id) => troops[id].working > g.troops[id].working && troops[id].working > troops[id].count - (naLuta[id] ?? 0))) {
      return nao(g, "Quem está na batalha não segura enxada. Espere a luta acabar.");
    }
    const novo = realocar(g, troops, agora);
    const aprendeu = trabalhando(troops) >= Math.min(BALANCE.tutorial.trabalhando, total(troops));
    return { state: aprendeu ? passarDe(novo, "trabalhar") : novo, ok: true, mensagem: "" };
  },
  construir(g: GameState, a: Pedido, agora: Date): Resultado {
    const r = startBuilding(g, a.predio, agora);
    return r.ok ? { ...r, state: depoisDe(r.state, "construir") } : r;
  },
  treinar(g: GameState, a: Pedido, agora: Date): Resultado {
    const r = startTraining(g, a.especie, a.quantidade ?? 1, agora);
    return r.ok ? { ...r, state: depoisDe(r.state, "treinar") } : r;
  },
  cancelar: (g: GameState, a: Pedido, agora: Date): Resultado => cancelJob(g, a.id, agora),
  tutorial(g: GameState, a: Pedido): Resultado {
    const ok = (state: GameState): Resultado => ({ state, ok: true, mensagem: "" });
    if (a.ir === "pular") return ok({ ...g, tutorial: { passo: "fim", revisao: true } });
    if (a.ir === "refazer") return ok({ ...g, tutorial: { passo: "trabalhar", revisao: true } });
    if (a.ir === "proximo") return ok(passarDe(g, passoAtual(g)));
    return nao(g, "Não entendi o pedido.");
  },
  lerRelatorio,
};

/** Só apaga o que já foi lido. */
function lerRelatorio(g: GameState): Resultado {
  const { ultimoDesfecho: _, ...state } = g;
  return { state, ok: true, mensagem: "" };
}

const total = (tropas: TroopMap) => SPECIES_IDS.reduce((soma, id) => soma + tropas[id].count, 0);

const comChefe = (fazer: (g: GameWithWorld, ia: PlayerId, a: Pedido) => Resultado): NoMapa =>
  (g, a) => fazer(g, String(a.ia), a);

/** Precisam do mundo parado: nenhuma vale no meio de uma batalha. */
const NO_MAPA: Record<string, NoMapa> = {
  atacar(g, a, agora) {
    const territorio = String(a.territorio);
    const motivo = attackStatus(g, territorio);
    if (motivo) return nao(g, motivo);
    const enviados = lerMarcha(g, a.tropa, "ataque");
    if (typeof enviados === "string") return nao(g, enviados);
    const reforcos = askAllies(g, { tipo: "ataque", territorioId: territorio, enviados }).flatMap((r) => r.reforco ?? []);
    return comecar(g, { territorio, marcha: null, enviados, reforcos, desde: agora.toISOString() });
  },
  defender(g, a, agora) {
    const m = g.world.marchas.find((item) => item.id === a.marcha);
    if (!m) return nao(g, "Essa marcha já foi embora.");
    const enviados = lerMarcha(g, a.tropa, "defesa");
    if (typeof enviados === "string") return nao(g, enviados);
    const reforcos = askAllies(g, { tipo: "defesa", marchaId: m.id }).flatMap((r) => r.reforco ?? []);
    return comecar(g, { territorio: m.alvo, marcha: m.id, enviados, reforcos, desde: agora.toISOString() });
  },
  chamarGuarda(g, a) {
    const { state, vieram } = callGuard(g, String(a.territorio));
    return troopSlots(vieram) > 0
      ? { state, ok: true, mensagem: "A guarda chegou na vila e já escolheu a cama de cima." }
      : nao(g, "Ninguém pôde vir: falta guarda nessa terra ou cama livre no Alojamento.");
  },
  responder: (g, a) => conversou(answerProposal(g, Number(a.proposta), a.aceita === true)),
  presentear: comChefe((g, ia, a) => conversou(giveGift(g, ia, lerRecursos(a.recursos)))),
  trocar: comChefe((g, ia, a) => conversou(proposeTrade(g, ia, lerOferta(a.oferta)))),
  alianca: comChefe((g, ia) => conversou(proposeAlliance(g, ia))),
  romper: comChefe((g, ia) => conversou(leaveAlliance(g, ia))),
  guerra: comChefe((g, ia) => conversou(declareWar(g, ia))),
  paz: comChefe((g, ia) => conversou(proposePeace(g, ia))),
  trair: comChefe((g, ia) => conversou(betrayAlly(g, ia))),
};

const comecar = (g: GameWithWorld, battle: BatalhaPendente): Resultado =>
  ({
    state: { ...g, battle: { ...battle, ...(calculateRates(g).hunger ? { fome: true } : {}) } }, ok: true, mensagem: `${getTerritory(g.world, battle.territorio).nome}: às armas!`,
  });

/** Qualquer conversa com um chefe, até levar um não, completa o último passo do tutorial. */
const conversou = ({ state, ok, mensagem, dica }: Resultado): Resultado =>
  ({ state: passarDe(state, "diplomacia"), ok, mensagem, ...(dica ? { dica } : {}) });

const tem = (tabela: object, tipo: string) => Object.prototype.hasOwnProperty.call(tabela, tipo);

/** Põe tudo em dia e faz uma jogada. Não altera o state recebido e nunca confia em `acao`. */
export function jogar(state: GameState, acao: unknown, agora: Date = new Date()): Resultado {
  const g = emDia(state, agora).state;
  const a = (acao && typeof acao === "object" ? acao : {}) as Pedido;
  const tipo = String(a.tipo);

  if (tipo === "renomear") {
    const nome = validateVillageName(a.nome);
    if (!nome) return nao(g, villageNameError(String(a.nome ?? "")) ?? "Esse nome não dá.");
    return { state: emDia({ ...g, villageName: nome }, agora).state, ok: true, mensagem: `Vida longa a ${nome}!` };
  }
  if (tem(NA_VILA, tipo)) return NA_VILA[tipo as keyof typeof NA_VILA](g, a, agora);
  if (!hasWorld(g)) return nao(g, "Primeiro dê um nome para a sua vila.");

  if (tipo === "fecharBatalha") {
    const comandos = lerComandos(a.comandos);
    if (!comandos) return nao(g, "O juiz não entendeu essa batalha.");
    return fecharBatalha(g, { comandos, em: lerInstante(a.em) ?? 0, auto: a.auto === true }, agora);
  }
  if (tipo === "luta") return marcarLuta(g, a, agora);
  if (!tem(NO_MAPA, tipo)) return nao(g, "Não entendi o pedido.");
  if (g.battle) return nao(g, "Tem uma batalha acontecendo! Termine a luta primeiro.");
  try {
    return NO_MAPA[tipo]!(g, a, agora);
  } catch (erro) {
    // Território ou chefe que não existe: o core avisa com RangeError.
    if (erro instanceof RangeError) return nao(g, erro.message);
    throw erro;
  }
}
