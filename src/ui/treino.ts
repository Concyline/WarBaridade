/**
 * Batalha de treino: luta de verdade contra a guarnição do mapa, mas sem gravar nada.
 * Quem grava é o servidor, e a rota de batalha ainda não existe. Quando existir, troque isto por
 * prepareAttack no cliente e applyPlayerAttack no servidor.
 */
import { createWorld, ensureWorld, prepareAttack, type GameWithWorld } from "../core/ai";
import { BALANCE } from "../core/balance";
import { createBattle, readyTroops, troopSlots, type BattleState, type Tropa } from "../core/battle";
import { montarMarcha } from "../core/diplomacy";
import { SPECIES_IDS, type GameState, type SpeciesId } from "../core/game";

export const VAGAS: number = BALANCE.batalha.vagasDaMarcha;

/** Usa o mapa do save. Enquanto a API não manda um, cria sempre o mesmo para a mesma conta. */
export function comMapa(game: GameState, contaId: number): GameWithWorld {
  if (game.world) return ensureWorld(game);
  return { ...game, world: createWorld(contaId, new Date(0)) };
}

/** A tropa pronta que cabe na marcha, com um pouco de cada espécie. */
export const marchaSugerida = (game: GameState): Tropa => montarMarcha(readyTroops(game.troops), Infinity);

/** Quantos desta espécie ainda dá para levar, contando os que já vão. */
export function maximoNaMarcha(game: GameState, marcha: Tropa, id: SpeciesId): number {
  const livres = VAGAS - troopSlots({ ...marcha, [id]: 0 });
  return Math.max(0, Math.min(readyTroops(game.troops)[id], Math.floor(livres / BALANCE.especies[id].vagas)));
}

/** Tira da marcha quem saiu de prontidão desde a escolha. */
export function ajustarMarcha(game: GameState, marcha: Tropa): Tropa {
  const prontos = readyTroops(game.troops);
  const certa: Tropa = {};
  for (const id of SPECIES_IDS) {
    const n = Math.min(marcha[id] ?? 0, prontos[id]);
    if (n > 0) certa[id] = n;
  }
  return certa;
}

/** Cada treino sorteia uma luta nova. Lança RangeError se o território não pode ser atacado. */
export function criarTreino(state: GameWithWorld, territorioId: string, marcha: Tropa, seed?: number): BattleState {
  const enviados = ajustarMarcha(state, marcha);
  const vagas = troopSlots(enviados);
  if (vagas === 0) throw new RangeError("Leve pelo menos um bicho pronto.");
  if (vagas > VAGAS) throw new RangeError("Não cabe tanto bicho na marcha.");
  const { ataque, defesa, opcoes } = prepareAttack(state, territorioId, enviados);
  return createBattle(ataque, defesa, { ...opcoes, seed });
}
