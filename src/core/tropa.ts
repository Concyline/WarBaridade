/**
 * A tropa numerosa: quem mora nas vilas, guarda as terras e anda nas marchas. TypeScript puro.
 *
 * Quem luta pelo jogador são os heróis (tabuleiro.ts). Aqui ficam só as contas de quantidade: camas, vagas na marcha e a
 * força que os chefes usam para se comparar e para resolver as brigas entre eles.
 *
 * Ordem de imports: game < balance < tropa < (village, world).
 */
import { BALANCE } from "./balance.ts";
import { SPECIES_IDS, type SpeciesId, type TroopMap } from "./game.ts";

export type DiaOuNoite = "dia" | "noite";
/** O chão de cada um no tabuleiro fica em terras.ts. */
export type Terreno = "campo" | "floresta" | "forte" | "mel";
export type Tropa = Partial<Record<SpeciesId, number>>;
export type TropaCompleta = Record<SpeciesId, number>;

/** Força de uma tropa, sem luta. A Coruja vale mais à noite e menos de dia. */
export function troopStrength(tropa: Tropa, diaOuNoite: DiaOuNoite): number {
  const total = SPECIES_IDS.reduce((soma, id) =>
    soma + (tropa[id] ?? 0) * BALANCE.especies[id].forca * (id === "coruja" ? BALANCE.mundo.forcaDaCoruja[diaOuNoite] : 1), 0);
  return Math.round(total);
}

/** Camas que a tropa ocupa, que são também as vagas dela na marcha. */
export function troopSlots(tropa: Tropa): number {
  return SPECIES_IDS.reduce((soma, id) => soma + (tropa[id] ?? 0) * BALANCE.especies[id].vagas, 0);
}

/** Quem está de elmo: fora do trabalho e fora da reserva. */
export const readyTroops = (tropas: TroopMap): TropaCompleta =>
  Object.fromEntries(SPECIES_IDS.map((id) => {
    const g = tropas[id];
    return [id, g.standbyMode === "ready" ? g.count - g.working : 0];
  })) as TropaCompleta;
