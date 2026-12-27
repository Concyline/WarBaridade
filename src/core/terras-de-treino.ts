/**
 * As três terras da demonstração aprovada: fácil, média e difícil. Servem de régua para medir a dificuldade
 * e de exemplo para o gerador de terras. TypeScript puro.
 */
import { casaEm, type TerraDeLuta } from "./tabuleiro.ts";

export const TERRAS_DE_TREINO: Record<"facil" | "media" | "dificil", TerraDeLuta> = {
  facil: {
    nome: "Toca da Meia Perdida", dica: "O capitão é uma ovelha. O javali bate mais forte nela, e o urso também.",
    morro: [casaEm(2, 4), casaEm(5, 5)], mata: [casaEm(4, 6), casaEm(0, 7), casaEm(6, 3), casaEm(1, 2)],
    lama: [], pedra: [casaEm(3, 5), casaEm(0, 4)], mel: [], peso: { vida: 0.75, forca: 0.78 },
    inimigos: [
      { especie: "galinha", nome: "Galinha", casa: casaEm(1, 7), plano: "avancar" },
      { especie: "galinha", nome: "Galinha", casa: casaEm(5, 7), plano: "avancar" },
      { especie: "galinha", nome: "Galinha", casa: casaEm(3, 7), plano: "avancar" },
      { especie: "coruja", nome: "Coruja", casa: casaEm(2, 9), plano: "avancar" },
      { especie: "ovelha", nome: "Capitã Novelo", casa: casaEm(3, 9), plano: "proteger", capitao: true, peso: { vida: 1.4 } },
    ],
  },
  media: {
    nome: "Lajedo do Escorregão", dica: "O lobo deles vem por trás, atrás da sua coruja. Deixe alguém tomando conta dela.",
    morro: [casaEm(1, 4), casaEm(6, 6), casaEm(3, 8)], mata: [casaEm(2, 7), casaEm(5, 3), casaEm(6, 2)],
    lama: [casaEm(2, 5), casaEm(3, 5), casaEm(4, 5), casaEm(3, 6), casaEm(4, 4)],
    pedra: [casaEm(0, 5), casaEm(6, 4), casaEm(1, 7)], mel: [], peso: { vida: 0.82, forca: 0.84 },
    inimigos: [
      { especie: "lobo", nome: "Lobo", casa: casaEm(6, 9), plano: "flanquear" },
      { especie: "ovelha", nome: "Ovelha", casa: casaEm(3, 7), plano: "avancar" },
      { especie: "coruja", nome: "Coruja", casa: casaEm(1, 9), plano: "avancar" },
      { especie: "galinha", nome: "Galinha", casa: casaEm(5, 7), plano: "avancar" },
      { especie: "javali", nome: "Capitão Lamaçal", casa: casaEm(3, 9), plano: "avancar", capitao: true, peso: { vida: 1.3 } },
    ],
  },
  dificil: {
    nome: "Ladeira do Tombo", dica: "Urso não resiste a mel. A galinha adora bater em urso.",
    morro: [casaEm(2, 7), casaEm(4, 5), casaEm(1, 3)], mata: [casaEm(0, 2), casaEm(6, 3), casaEm(5, 8), casaEm(0, 8)],
    lama: [casaEm(3, 3), casaEm(4, 3)], pedra: [casaEm(0, 5), casaEm(6, 6), casaEm(3, 5)], mel: [casaEm(3, 7)],
    peso: { vida: 0.82, forca: 0.84 },
    inimigos: [
      { especie: "javali", nome: "Javali", casa: casaEm(2, 7), plano: "avancar", peso: { vida: 0.9 } },
      { especie: "coruja", nome: "Coruja", casa: casaEm(5, 9), plano: "avancar" },
      { especie: "coruja", nome: "Coruja", casa: casaEm(1, 9), plano: "avancar" },
      { especie: "ovelha", nome: "Ovelha", casa: casaEm(4, 7), plano: "avancar" },
      { especie: "lobo", nome: "Lobo", casa: casaEm(6, 8), plano: "flanquear", peso: { vida: 0.9 } },
      { especie: "urso", nome: "Capitão Ronco", casa: casaEm(3, 9), plano: "avancar", capitao: true, peso: { vida: 1.15, forca: 0.95 } },
    ],
  },
};
