/**
 * Cores, tamanhos e tempos do desenho. Tudo PROVISÓRIO até Áureo validar.
 * Nada aqui muda regra de jogo: números de regra ficam em src/core/balance.ts.
 */
import type { SpeciesId } from "../core/game";

export const VISUAL = {
  fonte: `"Alegreya Sans", "Trebuchet MS", system-ui, sans-serif`,
  fonteTitulo: `"Lilita One", "Alegreya Sans", "Trebuchet MS", system-ui, sans-serif`,
  tinta: "#2a180d",
  papel: "#fffdf3",
  cor: { jogador: "#3b7dd8", aliado: "#35b38a", rival: "#d8372a", neutro: "#cdbb8f" },

  /** Acima de 2, o celular gasta bateria e ninguém nota. */
  densidadeMax: 2,

  batalha: {
    /** Quanto dura cada pose rápida, em ms. */
    golpeMs: 260, poderMs: 800, quedaMs: 1_500, passoMs: 150,
    falaMs: 1_900, falasNaTela: 6, etiquetasPorFraqueza: 2,
    /** Altura do voo da coruja, em unidades do campo. */
    voo: 46,
    maxParticulas: 90,
    /** Acima de `apertoDesde` bichos, cada um a mais encolhe todos um pouco, até `apertoMin`. */
    apertoDesde: 14, apertoPorBicho: 0.009, apertoMin: 0.7,
  },
  aldeia: {
    /** Trabalhadores passeando, por espécie. O resto está "dentro dos prédios". */
    bichosPorEspecie: 4, guardasPorEspecie: 1,
  },
  mapa: { zoomMax: 3.2, /** No celular, o mapa já abre mais perto se ficar menor que isto. */ escalaLegivel: 0.62 },
} as const;

/** Cor de cada espécie: halo do poder, onda e botão. Reconhecível junto do ícone e do som. */
export const COR_ESPECIE: Record<SpeciesId, string> = {
  galinha: "#f0a92e", ovelha: "#f3e3c3", coruja: "#6d9a4b", javali: "#b5643a", lobo: "#7fb2de", urso: "#a4652f",
};
