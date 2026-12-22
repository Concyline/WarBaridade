/**
 * Temporada: 7 dias da ilha, 6 turnos por dia. No fim, festa, prêmio e um mapa novo.
 * A vila, a tropa, o nome e os vizinhos continuam os mesmos (GDD §6.6: o mundo não termina).
 *
 * `world.turno` conta os turnos da temporada. O número dela e a conta das lutas moram em `world.temporada`;
 * ausente (save antigo) = primeira temporada, sem luta contada.
 *
 * Ordem de imports: ai < temporada < jogada.
 */
import { callGuard, createWorld, devolverProposta } from "./ai";
import { BALANCE } from "./balance";
import { copiar, fullStrength, hash, mandarParaCasa, somar, type GameWithWorld } from "./diplomacy";
import type { Resources } from "./game";
import { relogio } from "./turno";
import { JOGADOR, territoriesOf, type PlayerId, type Temporada, type WorldState } from "./world";

export const TURNOS_DA_TEMPORADA = BALANCE.temporada.dias * BALANCE.mundo.turnosPorDia;

export const temporadaDe = (w: WorldState): Temporada => w.temporada ?? { numero: 1, vitorias: 0, derrotas: 0 };

/** Dia da ilha, de 1 a `BALANCE.temporada.dias`. */
export const diaDaIlha = (w: WorldState): number =>
  Math.min(BALANCE.temporada.dias, Math.floor(w.turno / BALANCE.mundo.turnosPorDia) + 1);

export const turnosQueFaltam = (w: WorldState): number => Math.max(0, TURNOS_DA_TEMPORADA - w.turno);

/** Hora da festa: só vale a próxima temporada. Uma luta em aberto termina antes. */
export const temporadaAcabou = (state: GameWithWorld): boolean => turnosQueFaltam(state.world) === 0 && !state.battle;

export interface LinhaDoPlacar {
  id: PlayerId;
  terras: number;
  /** Desempate: a força da tropa inteira. */
  forca: number;
}

/** Quem domina a ilha, do primeiro ao último. */
export function placar(g: GameWithWorld): LinhaDoPlacar[] {
  return [JOGADOR, ...g.world.ias.map((ia) => ia.id)]
    .map((id) => ({ id, terras: territoriesOf(g.world, id).length, forca: fullStrength(g, id) }))
    .sort((a, b) => b.terras - a.terras || b.forca - a.forca);
}

/** 1 = quem mais domina. */
export const posicaoDoJogador = (g: GameWithWorld): number => placar(g).findIndex((l) => l.id === JOGADOR) + 1;

/** Todo mundo leva alguma coisa da festa; quem domina mais leva mais. */
export function premioDaFesta(g: GameWithWorld): Resources {
  const { porPosicao, porTerra, madeira, comida } = BALANCE.temporada.premio;
  const base = porPosicao[posicaoDoJogador(g) - 1]! + porTerra * territoriesOf(g.world, JOGADOR).length;
  return { patacas: base, madeira: Math.round(base * madeira), comida: Math.round(base * comida) };
}

/** Soma lutas na conta da temporada. */
export function contarLutas<T extends GameWithWorld>(g: T, vitorias: number, derrotas: number): T {
  if (vitorias + derrotas === 0) return g;
  const t = temporadaDe(g.world);
  return { ...g, world: { ...g.world, temporada: { ...t, vitorias: t.vitorias + vitorias, derrotas: t.derrotas + derrotas } } };
}

/**
 * Entrega o prêmio e começa a temporada seguinte: mapa novo, acordos e guerras zerados. A vila do jogador e as dos
 * rivais ficam como estão. A guarda das terras volta até encher as camas. Chame só depois de temporadaAcabou.
 */
export function proximaTemporada(state: GameWithWorld): GameWithWorld {
  const premio = premioDaFesta(state);
  let g = copiar(state);
  for (const m of [...g.world.marchas]) mandarParaCasa(g.world, m.id, m.tropa);
  for (const p of [...g.world.propostas]) devolverProposta(g.world, p);
  for (const t of territoriesOf(g.world, JOGADOR)) g = callGuard(g, t.id).state;

  const velho = g.world;
  const numero = temporadaDe(velho).numero + 1;
  const { mapaNovo, memoria } = BALANCE.temporada;
  const world = createWorld(mapaNovo ? hash(`${velho.seed}|temporada ${numero}`) : velho.seed, relogio(g), numero);
  const lembrar = (base: number, antes: number | undefined) => Math.round(base + ((antes ?? base) - base) * memoria);
  if (velho.heroisDesde) world.heroisDesde = velho.heroisDesde;
  for (const ia of world.ias) {
    const antes = velho.ias.find((v) => v.id === ia.id);
    if (!antes) continue;
    ia.recursos = antes.recursos;
    ia.tropa = antes.tropa;
    ia.predios = antes.predios;
    for (const id of Object.keys(ia.opiniao)) ia.opiniao[id] = lembrar(ia.opiniao[id]!, antes.opiniao[id]);
  }
  for (const id of Object.keys(world.reputacao)) world.reputacao[id] = lembrar(world.reputacao[id]!, velho.reputacao[id]);

  // O relatório fala de uma terra que não existe mais, e na festa todo mundo descansou.
  const { ultimoDesfecho: _, folgas: __, ...vila } = g;
  return { ...vila, resources: somar(vila.resources, premio), world };
}
