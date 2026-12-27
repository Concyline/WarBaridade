/**
 * Aldeia: filas de obra e de treino, vagas do Alojamento, custos e tempos. TypeScript puro.
 *
 * Quem faz o quê:
 * - game.ts guarda as filas no save e, em applyProduction, entrega o que ficou pronto na hora certa;
 * - este arquivo decide o que pode ENTRAR na fila, quanto custa, quantos turnos demora e o que volta ao cancelar.
 *
 * O tempo é o da ilha (turno.ts): nada aqui fica pronto antes de o turno passar. As ações não alteram o state
 * recebido e recebem os pedidos do cliente sem confiar neles.
 *
 * Ordem de imports: game < balance < (tropa, turno) < village.
 */
import { BALANCE } from "./balance.ts";
import { troopSlots } from "./tropa.ts";
import {
  BUILDING_IDS, buildingCost, BUILDINGS, canAfford, getQueues, MAX_BUILDING_LEVEL,
  MAX_RESOURCE, MAX_TROOP_COUNT, SPECIES, SPECIES_IDS,
  type BuildingId, type BuildJob, type GameState, type Resources, type SpeciesId, type TrainJob,
} from "./game.ts";
import { relogio, TURNO_MS } from "./turno.ts";

export interface VillageResult {
  state: GameState;
  ok: boolean;
  mensagem: string;
}

const A = BALANCE.aldeia;

const buildingName = (id: BuildingId) => BUILDINGS.find((item) => item.id === id)!.name;
const speciesName = (id: SpeciesId) => SPECIES.find((item) => item.id === id)!.name;

export const isBuildingId = (value: unknown): value is BuildingId => BUILDING_IDS.includes(value as BuildingId);
export const isSpeciesId = (value: unknown): value is SpeciesId => SPECIES_IDS.includes(value as SpeciesId);

// ───────────────────────────── Vagas do Alojamento ─────────────────────────────

export interface Housing {
  /** Vagas da tropa que já mora na vila. */
  used: number;
  /** Vagas guardadas para quem está em treino. */
  reserved: number;
  total: number;
  /** Nunca negativo. Vila superlotada (captura ou save antigo) não perde ninguém, só não treina. */
  free: number;
}

export function housingCapacity(level: number): number {
  return A.vagasBase + A.vagasPorNivel * level;
}

export function housing(state: GameState): Housing {
  const used = troopSlots(Object.fromEntries(SPECIES_IDS.map((id) => [id, state.troops[id].count])));
  const reserved = getQueues(state).train.reduce((sum, job) => sum + BALANCE.especies[job.species].vagas, 0);
  const total = housingCapacity(state.buildings.housing);
  return { used, reserved, total, free: Math.max(0, total - used - reserved) };
}

/** Na vila do jogador só há dois estados: trabalhando ou descansando. Save antigo podia ter bicho parado, comendo inteiro. */
export function ninguemParado<T extends GameState>(state: T): T {
  if (SPECIES_IDS.every((id) => state.troops[id].standbyMode === "reserve")) return state;
  const troops = Object.fromEntries(SPECIES_IDS.map((id) => [id, { ...state.troops[id], standbyMode: "reserve" }])) as T["troops"];
  return { ...state, troops };
}

// ───────────────────────────── Custos e tempos ─────────────────────────────

/** Turnos da obra que tira o prédio de `level` e leva ao nível seguinte. */
export function buildTurns(level: number): number {
  return A.obraTurnos[Math.min(Math.max(1, level), A.obraTurnos.length) - 1]!;
}

export function trainCost(id: SpeciesId, quantity = 1): Resources {
  const { patacas, madeira, comida } = BALANCE.especies[id].custo;
  return { patacas: patacas * quantity, madeira: madeira * quantity, comida: comida * quantity };
}

export interface TrainingRoom {
  used: number;
  total: number;
}

/** Lugares do Quartel neste turno. Todo treino fica pronto no turno seguinte; o Quartel limita quantos cabem. */
export function trainingRoom(state: GameState): TrainingRoom {
  return {
    used: getQueues(state).train.reduce((sum, job) => sum + BALANCE.especies[job.species].treinoLugares, 0),
    total: A.treinoBase + A.treinoPorNivel * state.buildings.barracks,
  };
}

export function addResources(base: Resources, extra: Resources, sign: 1 | -1): Resources {
  const add = (a: number, b: number) => Math.min(MAX_RESOURCE, Math.max(0, a + sign * b));
  return {
    patacas: add(base.patacas, extra.patacas),
    madeira: add(base.madeira, extra.madeira),
    comida: add(base.comida, extra.comida),
  };
}

export function missingText(resources: Resources, cost: Resources): string {
  const names = { patacas: "Patacas", madeira: "Madeira", comida: "Comida" } as const;
  const missing = (Object.keys(names) as Array<keyof Resources>)
    .filter((key) => resources[key] < cost[key])
    .map((key) => `${Math.ceil(cost[key] - resources[key])} de ${names[key]}`);
  return `O cofre chorou: falta ${missing.join(" e ")}.`;
}

// ───────────────────────────── O que pode entrar na fila ─────────────────────────────

/** null = pode construir; texto = motivo para mostrar no botão apagado. */
export function buildStatus(state: GameState, id: BuildingId): string | null {
  const level = state.buildings[id];
  const { build } = getQueues(state);
  if (level >= MAX_BUILDING_LEVEL) return "Nível máximo! Nem o urso alcança o telhado.";
  if (build.some((job) => job.building === id)) return "Já está na fila de obras.";
  if (id !== "commandCenter" && level > state.buildings.commandCenter) {
    return `Evolua antes o Centro do Chefe para o nível ${level}.`;
  }
  if (build.length >= A.filaDeObras) return "Fila de obras cheia. Os pedreiros são poucos e têm sono.";
  const cost = buildingCost(id, level);
  return canAfford(state.resources, cost) ? null : missingText(state.resources, cost);
}

/** null = pode treinar `quantity` de uma vez; texto = motivo. O pedido é tudo ou nada. */
export function trainStatus(state: GameState, id: SpeciesId, quantity = 1): string | null {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return "Escolha pelo menos 1 bicho para treinar.";
  const { train } = getQueues(state);
  const needed = A.quartelMinimo[id];
  if (state.buildings.barracks < needed) return `Precisa do Quartel nível ${needed}.`;
  const room = trainingRoom(state);
  if (room.used + BALANCE.especies[id].treinoLugares * quantity > room.total) {
    return "Não cabe mais treino neste turno. Passe o turno ou evolua o Quartel.";
  }
  const queued = train.filter((job) => job.species === id).length;
  if (state.troops[id].count + queued + quantity > MAX_TROOP_COUNT) return "Já tem bicho demais dessa espécie.";
  if (BALANCE.especies[id].vagas * quantity > housing(state).free) return "Sem cama livre! Evolua o Alojamento.";
  const cost = trainCost(id, quantity);
  return canAfford(state.resources, cost) ? null : missingText(state.resources, cost);
}

// ───────────────────────────── Ações ─────────────────────────────

/** As obras andam em série: a próxima começa agora ou quando a última da fila acabar. */
function nextSlot(jobs: BuildJob[], now: Date, durationMs: number) {
  const last = jobs[jobs.length - 1];
  const start = Math.max(now.getTime(), last ? Date.parse(last.endsAt) : 0);
  return { startsAt: new Date(start).toISOString(), endsAt: new Date(start + durationMs).toISOString() };
}

export function startBuilding(state: GameState, id: unknown): VillageResult {
  if (!isBuildingId(id)) return { state, ok: false, mensagem: "Esse prédio não existe nem em sonho de urso." };
  const reason = buildStatus(state, id);
  if (reason) return { state, ok: false, mensagem: reason };

  const level = state.buildings[id];
  const queues = getQueues(state);
  const job: BuildJob = { id: queues.nextId, building: id, ...nextSlot(queues.build, relogio(state), buildTurns(level) * TURNO_MS) };
  return {
    state: {
      ...state,
      resources: addResources(state.resources, buildingCost(id, level), -1),
      queues: { ...queues, nextId: queues.nextId + 1, build: [...queues.build, job] },
    },
    ok: true,
    mensagem: `${buildingName(id)}: obra para o nível ${level + 1} na fila. Martelo neles!`,
  };
}

export function startTraining(state: GameState, id: unknown, quantity: unknown = 1): VillageResult {
  if (!isSpeciesId(id)) return { state, ok: false, mensagem: "Esse bicho não se alistou." };
  const amount = typeof quantity === "number" ? quantity : Number.NaN;
  const reason = trainStatus(state, id, amount);
  if (reason) return { state, ok: false, mensagem: reason };

  const queues = getQueues(state);
  const now = relogio(state);
  const slot = { startsAt: now.toISOString(), endsAt: new Date(now.getTime() + TURNO_MS).toISOString() };
  const train = [...queues.train];
  for (let i = 0; i < amount; i++) train.push({ id: queues.nextId + i, species: id, ...slot });
  return {
    state: {
      ...state,
      resources: addResources(state.resources, trainCost(id, amount), -1),
      queues: { ...queues, nextId: queues.nextId + amount, train },
    },
    ok: true,
    mensagem: `${speciesName(id)} x${amount} no Quartel. Já estão procurando o elmo.`,
  };
}

/** Tira uma obra e adianta quem vem depois. A duração de cada uma não muda. */
function removeBuild(jobs: BuildJob[], id: number, now: Date): BuildJob[] {
  const index = jobs.findIndex((job) => job.id === id);
  const kept = jobs.slice(0, index);
  for (const job of jobs.slice(index + 1)) {
    kept.push({ ...job, ...nextSlot(kept, now, Date.parse(job.endsAt) - Date.parse(job.startsAt)) });
  }
  return kept;
}

/** Volta a parte do custo que ainda não foi usada: 100% na espera, 50% na metade, quase nada no fim. */
function refund(job: BuildJob | TrainJob, cost: Resources, now: Date): Resources {
  const start = Date.parse(job.startsAt);
  const end = Date.parse(job.endsAt);
  const left = end > start ? Math.min(1, Math.max(0, (end - now.getTime()) / (end - start))) : 0;
  return {
    patacas: Math.floor(cost.patacas * left),
    madeira: Math.floor(cost.madeira * left),
    comida: Math.floor(cost.comida * left),
  };
}

/** Cancela uma obra ou um treino pelo id. As duas filas dividem a mesma contagem de ids. */
export function cancelJob(state: GameState, jobId: unknown): VillageResult {
  const now = relogio(state);
  const queues = getQueues(state);
  const obra = queues.build.find((job) => job.id === jobId);
  const treino = queues.train.find((job) => job.id === jobId);
  if (obra) {
    const cost = buildingCost(obra.building, state.buildings[obra.building]);
    return {
      state: {
        ...state,
        resources: addResources(state.resources, refund(obra, cost, now), 1),
        queues: { ...queues, build: removeBuild(queues.build, obra.id, now) },
      },
      ok: true,
      mensagem: `Obra cancelada: ${buildingName(obra.building)}. Os pedreiros foram tirar uma soneca.`,
    };
  }
  if (treino) {
    return {
      state: {
        ...state,
        resources: addResources(state.resources, refund(treino, trainCost(treino.species), now), 1),
        queues: { ...queues, train: queues.train.filter((job) => job.id !== treino.id) },
      },
      ok: true,
      mensagem: `Treino cancelado: ${speciesName(treino.species)} devolveu o elmo.`,
    };
  }
  return { state, ok: false, mensagem: "Isso já ficou pronto ou não está na fila." };
}

// ───────────────────────────── Para a tela ─────────────────────────────

/** Andamento de um item: `progress` vai de 0 a 1 e fica em 0 enquanto ele espera a vez. */
export function jobProgress(job: BuildJob | TrainJob, now: Date) {
  const start = Date.parse(job.startsAt);
  const end = Date.parse(job.endsAt);
  const time = now.getTime();
  return {
    waiting: time < start,
    progress: end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 1,
  };
}

/** Tudo que a tela da aldeia precisa. */
export function villageOverview(state: GameState) {
  const queues = getQueues(state);
  return {
    housing: housing(state),
    buildQueue: { jobs: queues.build, limit: A.filaDeObras },
    trainQueue: { jobs: queues.train, ...trainingRoom(state) },
    buildings: BUILDING_IDS.map((id) => {
      const level = state.buildings[id];
      const max = level >= MAX_BUILDING_LEVEL;
      return {
        id, level,
        cost: max ? null : buildingCost(id, level),
        turns: max ? null : buildTurns(level),
        blocked: buildStatus(state, id),
      };
    }),
    species: SPECIES_IDS.map((id) => ({
      id,
      cost: trainCost(id),
      room: BALANCE.especies[id].treinoLugares,
      slots: BALANCE.especies[id].vagas,
      blocked: trainStatus(state, id),
    })),
  };
}
