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
    golpeMs: 380, poderMs: 900, quedaMs: 1_500,
    /** Clarão branco e tranco de quem levou; achatadinha na troca de pose. */
    claraoMs: 80, trancoMs: 220, trocaMs: 90,
    /** Quanto o desenho pode afastar os bichos amontoados, em unidades do campo. A luta não muda. */
    afastaMax: 40, afastaVeloz: 130,
    /** Entrada em campo: começam esta distância atrás e correm até o lugar. */
    entrada: 170,
    /** Campo escurece e o poder ganha luz. */
    holofoteMs: 750, barraMs: 2_600,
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
  /**
   * Jeito de cada corpo. pulo e inclina em alturas do bicho; ginga em radianos; mole = quanto achata ao pisar;
   * passada = alturas andadas por ciclo de dois passos; forca = exagero do golpe.
   */
  corpo: {
    galinha: { pulo: 0.15, inclina: 0.05, ginga: 0.1, mole: 0.13, passada: 1.0, folegoMs: 260, forca: 1.1 },
    ovelha: { pulo: 0.13, inclina: 0.02, ginga: 0.07, mole: 0.16, passada: 1.1, folegoMs: 380, forca: 0.9 },
    coruja: { pulo: 0.12, inclina: 0.03, ginga: 0.06, mole: 0.08, passada: 1.2, folegoMs: 420, forca: 0.6 },
    javali: { pulo: 0.06, inclina: 0.07, ginga: 0.035, mole: 0.07, passada: 1.3, folegoMs: 430, forca: 1 },
    lobo: { pulo: 0.1, inclina: 0.08, ginga: 0.04, mole: 0.09, passada: 1.6, folegoMs: 360, forca: 1.2 },
    urso: { pulo: 0.045, inclina: 0.04, ginga: 0.055, mole: 0.06, passada: 1.1, folegoMs: 560, forca: 1.2 },
  },
  mapa: { zoomMax: 3.2, /** No celular, o mapa já abre mais perto se ficar menor que isto. */ escalaLegivel: 0.62 },
} as const;

/** Cor de cada espécie: halo do poder, onda e botão. Reconhecível junto do ícone e do som. */
export const COR_ESPECIE: Record<SpeciesId, string> = {
  galinha: "#f0a92e", ovelha: "#f3e3c3", coruja: "#6d9a4b", javali: "#b5643a", lobo: "#7fb2de", urso: "#a4652f",
};
