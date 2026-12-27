import { comHerois } from "./base.ts";
import { ATRIBUTOS, SPECIES_IDS, type GameState } from "./game.ts";
import { JOGADOR, territoriesOf } from "./world.ts";

/** Pontos de uma vila, por partes: o total é a soma dos pesos abaixo. */
export interface Pontuacao {
  total: number;
  /** Patacas + madeira + comida guardadas. */
  recursos: number;
  /** Soma dos níveis dos prédios (×100 no total). */
  predios: number;
  /** Bichos da tropa, todos os lugares (×10 no total). */
  tropas: number;
  /** Treino somado dos heróis, todos os atributos (×20 no total). */
  herois: number;
  /** Terras conquistadas no mundo (×250 no total). */
  terras: number;
  /** Fama pública de 0 a 100 (×5 no total). */
  reputacao: number;
}

export function pontosDoJogador(state: GameState): Pontuacao {
  const recursos = Math.max(
    0,
    Math.floor(state.resources.patacas + state.resources.madeira + state.resources.comida),
  );
  const predios = Object.values(state.buildings).reduce((sum, nivel) => sum + Math.max(0, nivel), 0);
  const tropas = SPECIES_IDS.reduce((sum, id) => sum + Math.max(0, state.troops[id].count), 0);

  const herois = comHerois(state).herois;
  let treino = 0;
  for (const id of SPECIES_IDS) {
    for (const atributo of ATRIBUTOS) treino += Math.max(0, herois[id][atributo] || 0);
  }

  const terras = state.world ? territoriesOf(state.world, JOGADOR).length : 0;
  const reputacao = state.world
    ? Math.min(100, Math.max(0, Math.round(state.world.reputacao[JOGADOR] ?? 0)))
    : 0;

  const total =
    recursos + predios * 100 + tropas * 10 + treino * 20 + terras * 250 + reputacao * 5;

  return { total, recursos, predios, tropas, herois: treino, terras, reputacao };
}
