/** Montagem da marcha: quem está pronto, quantos cabem e a sugestão da casa. */
import { BALANCE } from "../core/balance";
import { troopSlots, type Lado, type Tropa } from "../core/battle";
import { prontosPara } from "../core/descanso";
import { montarMarcha } from "../core/diplomacy";
import { SPECIES_IDS, type GameState, type SpeciesId } from "../core/game";

export const VAGAS: number = BALANCE.batalha.vagasDaMarcha;

/** A tropa pronta que cabe na marcha, com um pouco de cada espécie. */
export const marchaSugerida = (game: GameState, luta: Lado = "ataque"): Tropa => montarMarcha(prontosPara(game, luta), Infinity);

/** Quantos desta espécie ainda dá para levar, contando os que já vão. */
export function maximoNaMarcha(game: GameState, marcha: Tropa, id: SpeciesId, luta: Lado = "ataque"): number {
  const livres = VAGAS - troopSlots({ ...marcha, [id]: 0 });
  return Math.max(0, Math.min(prontosPara(game, luta)[id], Math.floor(livres / BALANCE.especies[id].vagas)));
}

/** Tira da marcha quem saiu de prontidão desde a escolha. */
export function ajustarMarcha(game: GameState, marcha: Tropa, luta: Lado = "ataque"): Tropa {
  const prontos = prontosPara(game, luta);
  const certa: Tropa = {};
  for (const id of SPECIES_IDS) {
    const n = Math.min(marcha[id] ?? 0, prontos[id]);
    if (n > 0) certa[id] = n;
  }
  return certa;
}
