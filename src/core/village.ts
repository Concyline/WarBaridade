/**
 * Aldeia: filas de obra e de treino, vagas do Alojamento, custos e tempos. TypeScript puro.
 *
 * Quem faz o quê:
 * - game.ts guarda as filas no save e, em applyProduction, entrega o que ficou pronto na hora certa;
 * - este arquivo decide o que pode ENTRAR na fila, quanto custa, quanto demora e o que volta ao cancelar.
 *
 * Todas as ações já chamam applyProduction(state, now), não alteram o state recebido e recebem os
 * pedidos do cliente sem confiar neles. Mesmo com ok = false, o state devolvido está em dia com `now`.
 *
 * Ordem de imports: game < balance < battle < village.
 */
import { BALANCE } from "./balance";
import { troopSlots } from "./battle";
import {
  applyProduction, BUILDING_IDS, buildingCost, BUILDINGS, canAfford, getQueues, MAX_BUILDING_LEVEL,
  MAX_RESOURCE, MAX_TROOP_COUNT, SPECIES, SPECIES_IDS,
  type BuildingId, type BuildJob, type GameState, type Resources, type SpeciesId, type TrainJob,
} from "./game";

export interface VillageResult {
  state: GameState;
  ok: boolean;
  mensagem: string;
}

const MIN = 60_000;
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

// ───────────────────────────── Custos e tempos ─────────────────────────────

/** Minutos da obra que tira o prédio de `level` e leva ao nível seguinte. */
export function buildMinutes(id: BuildingId, level: number): number {
  return A.obraMin[id] * A.obraCresce ** (Math.max(1, level) - 1);
}

/** Minutos para treinar um bicho com o Quartel no nível dado. */
export function trainMinutes(id: SpeciesId, barracksLevel: number): number {
  return BALANCE.especies[id].treinoMin * (1 - A.quartelRapidez * (Math.max(1, barracksLevel) - 1));
}

export function trainCost(id: SpeciesId, quantity = 1): Resources {
  const { patacas, madeira, comida } = BALANCE.especies[id].custo;
  return { patacas: patacas * quantity, madeira: madeira * quantity, comida: comida * quantity };
}

export function trainQueueLimit(state: GameState): number {
  return A.filaDeTreino + state.buildings.barracks;
}

function addResources(base: Resources, extra: Resources, sign: 1 | -1): Resources {
  const add = (a: number, b: number) => Math.min(MAX_RESOURCE, Math.max(0, a + sign * b));
  return {
    patacas: add(base.patacas, extra.patacas),
    madeira: add(base.madeira, extra.madeira),
    comida: add(base.comida, extra.comida),
  };
}

function missingText(resources: Resources, cost: Resources): string {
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
  const limit = trainQueueLimit(state);
  if (train.length + quantity > limit) return `A fila do Quartel só aguenta ${limit}. Um de cada vez, sem empurrar!`;
  const queued = train.filter((job) => job.species === id).length;
  if (state.troops[id].count + queued + quantity > MAX_TROOP_COUNT) return "Já tem bicho demais dessa espécie.";
  if (BALANCE.especies[id].vagas * quantity > housing(state).free) return "Sem cama livre! Evolua o Alojamento.";
  const cost = trainCost(id, quantity);
  return canAfford(state.resources, cost) ? null : missingText(state.resources, cost);
}

// ───────────────────────────── Ações ─────────────────────────────

/** A fila anda em série: o próximo começa agora ou quando o último da fila acabar. */
function nextSlot(jobs: Array<BuildJob | TrainJob>, now: Date, minutes: number) {
  const last = jobs[jobs.length - 1];
  const start = Math.max(now.getTime(), last ? Date.parse(last.endsAt) : 0);
  return { startsAt: new Date(start).toISOString(), endsAt: new Date(start + Math.round(minutes * MIN)).toISOString() };
}

export function startBuilding(state: GameState, id: unknown, now: Date = new Date()): VillageResult {
  const next = applyProduction(state, now);
  if (!isBuildingId(id)) return { state: next, ok: false, mensagem: "Esse prédio não existe nem em sonho de urso." };
  const reason = buildStatus(next, id);
  if (reason) return { state: next, ok: false, mensagem: reason };

  const level = next.buildings[id];
  const queues = getQueues(next);
  const job: BuildJob = { id: queues.nextId, building: id, ...nextSlot(queues.build, now, buildMinutes(id, level)) };
  return {
    state: {
      ...next,
      resources: addResources(next.resources, buildingCost(id, level), -1),
      queues: { ...queues, nextId: queues.nextId + 1, build: [...queues.build, job] },
    },
    ok: true,
    mensagem: `${buildingName(id)}: obra para o nível ${level + 1} na fila. Martelo neles!`,
  };
}

export function startTraining(
  state: GameState, id: unknown, quantity: unknown = 1, now: Date = new Date(),
): VillageResult {
  const next = applyProduction(state, now);
  if (!isSpeciesId(id)) return { state: next, ok: false, mensagem: "Esse bicho não se alistou." };
  const amount = typeof quantity === "number" ? quantity : Number.NaN;
  const reason = trainStatus(next, id, amount);
  if (reason) return { state: next, ok: false, mensagem: reason };

  const queues = getQueues(next);
  const train = [...queues.train];
  const minutes = trainMinutes(id, next.buildings.barracks);
  for (let i = 0; i < amount; i++) {
    train.push({ id: queues.nextId + i, species: id, ...nextSlot(train, now, minutes) });
  }
  return {
    state: {
      ...next,
      resources: addResources(next.resources, trainCost(id, amount), -1),
      queues: { ...queues, nextId: queues.nextId + amount, train },
    },
    ok: true,
    mensagem: `${speciesName(id)} x${amount} no Quartel. Já estão procurando o elmo.`,
  };
}

/** Tira um item e adianta quem vem depois. A duração de cada um não muda. */
function removeJob<T extends BuildJob | TrainJob>(jobs: T[], id: number, now: Date): T[] {
  const index = jobs.findIndex((job) => job.id === id);
  const kept = jobs.slice(0, index);
  for (const job of jobs.slice(index + 1)) {
    kept.push({ ...job, ...nextSlot(kept, now, (Date.parse(job.endsAt) - Date.parse(job.startsAt)) / MIN) });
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
export function cancelJob(state: GameState, jobId: unknown, now: Date = new Date()): VillageResult {
  const next = applyProduction(state, now);
  const queues = getQueues(next);
  const obra = queues.build.find((job) => job.id === jobId);
  const treino = queues.train.find((job) => job.id === jobId);
  if (obra) {
    const cost = buildingCost(obra.building, next.buildings[obra.building]);
    return {
      state: {
        ...next,
        resources: addResources(next.resources, refund(obra, cost, now), 1),
        queues: { ...queues, build: removeJob(queues.build, obra.id, now) },
      },
      ok: true,
      mensagem: `Obra cancelada: ${buildingName(obra.building)}. Os pedreiros foram tirar uma soneca.`,
    };
  }
  if (treino) {
    return {
      state: {
        ...next,
        resources: addResources(next.resources, refund(treino, trainCost(treino.species), now), 1),
        queues: { ...queues, train: removeJob(queues.train, treino.id, now) },
      },
      ok: true,
      mensagem: `Treino cancelado: ${speciesName(treino.species)} devolveu o elmo.`,
    };
  }
  return { state: next, ok: false, mensagem: "Isso já ficou pronto ou não está na fila." };
}

// ───────────────────────────── Para a tela ─────────────────────────────

/** Andamento de um item: `progress` vai de 0 a 1 e fica em 0 enquanto ele espera a vez. */
export function jobProgress(job: BuildJob | TrainJob, now: Date) {
  const start = Date.parse(job.startsAt);
  const end = Date.parse(job.endsAt);
  const time = now.getTime();
  return {
    waiting: time < start,
    remainingMs: Math.max(0, end - time),
    progress: end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 1,
  };
}

/** Tudo que a tela da aldeia precisa. Chame depois de applyProduction. */
export function villageOverview(state: GameState) {
  const queues = getQueues(state);
  return {
    housing: housing(state),
    buildQueue: { jobs: queues.build, limit: A.filaDeObras },
    trainQueue: { jobs: queues.train, limit: trainQueueLimit(state) },
    buildings: BUILDING_IDS.map((id) => {
      const level = state.buildings[id];
      const max = level >= MAX_BUILDING_LEVEL;
      return {
        id, level,
        cost: max ? null : buildingCost(id, level),
        minutes: max ? null : buildMinutes(id, level),
        blocked: buildStatus(state, id),
      };
    }),
    species: SPECIES_IDS.map((id) => ({
      id,
      cost: trainCost(id),
      minutes: trainMinutes(id, state.buildings.barracks),
      slots: BALANCE.especies[id].vagas,
      blocked: trainStatus(state, id),
    })),
  };
}
