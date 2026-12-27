/**
 * O poder secreto: um número por herói, que cresce com o treino, a classe, o sonho e as obras da vila. TypeScript puro.
 *
 * Ele NUNCA aparece na tela. A pessoa só percebe que treinar e construir deixa as lutas mais leves, e que ficar parada deixa
 * tudo mais duro: a cada turno a ilha espera um pouco mais do bando (`poderEsperado`), e quem passa disso pega os inimigos
 * mais fracos.
 *
 * Ordem de imports: game < balance < sonhos < poder < base. Os números ficam em BALANCE.poder.
 */
import { BALANCE } from "./balance.ts";
import { ATRIBUTOS, BUILDING_IDS, heroisNovos, SPECIES_IDS, type GameState, type SpeciesId } from "./game.ts";
import { duplaDe } from "./herois.ts";
import { amizadeDe, sonhoDe } from "./sonhos.ts";
import type { WorldState } from "./world.ts";

const P = BALANCE.poder;

/** O que as obras somam em todos os heróis: cada nível de prédio acima do primeiro conta. */
export const poderDasObras = (state: Pick<GameState, "buildings">): number =>
  BUILDING_IDS.reduce((n, id) => n + (state.buildings[id] - 1) * P.porObra, 0);

export function poderDoHeroi(state: GameState, id: SpeciesId): number {
  const h = (state.herois ?? heroisNovos())[id];
  return P.base[id]
    + ATRIBUTOS.reduce((n, a) => n + h[a], 0) * P.porTreino
    + (h.classe ? P.classe : 0) + (sonhoDe(state, id).realizado ? P.sonho : 0)
    + (amizadeDe(state, duplaDe(id).id).nivel - 1) * P.porAmizade
    + poderDasObras(state);
}

/** A média dos mais fortes: ter um herói esquecido na vila não atrapalha. */
export function poderDoBando(state: GameState): number {
  const fortes = SPECIES_IDS.map((id) => poderDoHeroi(state, id)).sort((a, b) => b - a).slice(0, P.contam);
  return fortes.reduce((n, x) => n + x, 0) / fortes.length;
}

/** Quanto a ilha espera do bando a esta altura. Save de antes dos heróis começa a contar quando eles chegaram. */
export function poderEsperado(w: WorldState): number {
  const { inicio, porTurno, porTemporada, maximo } = P.esperado;
  const desde = w.heroisDesde ?? { temporada: 1, turno: 0 };
  const temporadas = Math.max(0, (w.temporada?.numero ?? 1) - desde.temporada);
  const turnos = temporadas > 0 ? w.turno : w.turno - desde.turno;
  return Math.min(maximo, inicio + Math.max(0, turnos) * porTurno + temporadas * porTemporada);
}

/** Quanto multiplica a vida e a força dos inimigos: abaixo de 1 quando o bando está à frente da ilha. */
export function pesoDoPoder(state: GameState & { world: WorldState }): number {
  const [minimo, maximo] = P.limites;
  return Math.min(maximo, Math.max(minimo, (poderEsperado(state.world) / poderDoBando(state)) ** P.pesa));
}
