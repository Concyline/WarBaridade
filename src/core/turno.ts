/**
 * O relógio da ilha. O tempo do jogo só anda quando o jogador passa o turno (jogada.ts).
 *
 * `lastTickAt` guarda a hora da ilha, e cada turno soma BALANCE.mundo.turnoMin a ela. Com isso a produção, as
 * filas seguem as mesmas contas em minutos, mas ninguém espera minuto nenhum de verdade.
 *
 * Ordem de imports: game < balance < turno < village.
 */
import { BALANCE } from "./balance.ts";
import { applyProduction, getQueues, type GameState } from "./game.ts";

export const TURNO_MS = BALANCE.mundo.turnoMin * 60_000;

/** Dia da ilha, de 1 a `BALANCE.temporada.dias`. */
export const diaDaIlha = (w: { turno: number }): number =>
  Math.min(BALANCE.temporada.dias, Math.floor(w.turno / BALANCE.mundo.turnosPorDia) + 1);

/** Que horas são na ilha. Data estragada no save vira a hora zero, e o jogo segue dali. */
export function relogio(state: GameState): Date {
  const hora = Date.parse(state.lastTickAt);
  return new Date(Number.isFinite(hora) ? hora : 0);
}

/** Quantos turnos faltam até a data. 0 = já passou. */
export function turnosAte(state: GameState, iso: string): number {
  return Math.max(0, Math.ceil((Date.parse(iso) - relogio(state).getTime()) / TURNO_MS));
}

/**
 * Migração: save do tempo em que o relógio andava sozinho. A vila recebe o que produziu até `agora`, e o que
 * ainda estava em obra ou em treino termina no primeiro turno. Save por turnos volta sem mudança.
 */
export function aTurnos(state: GameState, agora: Date): GameState {
  if (state.ritmo === "turnos") return state;
  const g = applyProduction(state, agora);
  const inicio = relogio(g);
  const fim = new Date(inicio.getTime() + TURNO_MS).toISOString();
  const noProximo = <T extends { startsAt: string; endsAt: string }>(fila: T[]): T[] =>
    fila.map((job) => ({ ...job, startsAt: inicio.toISOString(), endsAt: fim }));
  const filas = getQueues(g);
  return {
    ...g,
    ritmo: "turnos",
    queues: { ...filas, build: noProximo(filas.build), train: noProximo(filas.train) },
  };
}
