/** GERADO por tools/recortar-sprites.py. Para ajustes manuais, use SPRITES em sprites.ts. */
import type { SpeciesId } from "../core/game";

export type QuadroId =
  | "parado" | "correndo" | "golpe" | "golpe2"
  | "defesa" | "poder" | "tonto" | "festa";

/** [x, y, largura, altura, apoioX, apoioY] em pixels da folha. O apoio é o pé do bicho no chão. */
export type Quadro = readonly [number, number, number, number, number, number];

export interface FolhaDados {
  /** Altura do bicho parado, do pé ao topo do elmo. Serve para acertar o tamanho na tela. */
  altura: number;
  /** Tamanho da imagem inteira. */
  folha: { w: number; h: number };
  quadros: Record<QuadroId, Quadro>;
}

export const SPRITES_DATA: Record<SpeciesId, FolhaDados> = {
  galinha: {
    altura: 280,
    folha: { w: 1196, h: 594 },
    quadros: {
      parado: [0, 0, 289, 291, 152, 282],
      correndo: [291, 0, 297, 276, 172, 278],
      golpe: [590, 0, 304, 272, 162, 264],
      golpe2: [896, 0, 297, 262, 152, 257],
      defesa: [0, 293, 263, 247, 150, 237],
      poder: [265, 293, 302, 301, 145, 291],
      tonto: [569, 293, 285, 284, 144, 274],
      festa: [856, 293, 295, 289, 146, 299],
    },
  },
  ovelha: {
    altura: 273,
    folha: { w: 1140, h: 575 },
    quadros: {
      parado: [0, 0, 255, 280, 105, 274],
      correndo: [257, 0, 280, 272, 120, 272],
      golpe: [539, 0, 272, 257, 137, 255],
      golpe2: [813, 0, 326, 276, 144, 271],
      defesa: [0, 282, 248, 234, 108, 227],
      poder: [250, 282, 302, 289, 157, 283],
      tonto: [554, 282, 313, 293, 125, 259],
      festa: [869, 282, 261, 293, 117, 309],
    },
  },
  coruja: {
    altura: 260,
    folha: { w: 1136, h: 532 },
    quadros: {
      parado: [0, 0, 260, 273, 125, 262],
      correndo: [262, 0, 283, 252, 141, 278],
      golpe: [547, 0, 311, 256, 121, 247],
      golpe2: [860, 0, 274, 240, 142, 270],
      defesa: [0, 275, 205, 254, 103, 245],
      poder: [207, 275, 325, 215, 141, 261],
      tonto: [534, 275, 291, 257, 126, 227],
      festa: [827, 275, 283, 254, 139, 275],
    },
  },
  javali: {
    altura: 282,
    folha: { w: 1156, h: 590 },
    quadros: {
      parado: [0, 0, 226, 289, 109, 282],
      correndo: [228, 0, 288, 230, 142, 226],
      golpe: [518, 0, 318, 279, 153, 269],
      golpe2: [838, 0, 318, 254, 144, 250],
      defesa: [0, 291, 261, 255, 128, 250],
      poder: [263, 291, 309, 264, 183, 271],
      tonto: [574, 291, 254, 269, 143, 255],
      festa: [830, 291, 261, 299, 144, 289],
    },
  },
  lobo: {
    altura: 298,
    folha: { w: 1292, h: 651 },
    quadros: {
      parado: [0, 0, 252, 306, 132, 299],
      correndo: [254, 0, 345, 219, 150, 230],
      golpe: [601, 0, 373, 239, 151, 234],
      golpe2: [976, 0, 313, 247, 172, 243],
      defesa: [0, 308, 305, 252, 130, 245],
      poder: [307, 308, 304, 337, 135, 330],
      tonto: [613, 308, 306, 243, 147, 232],
      festa: [921, 308, 280, 343, 133, 335],
    },
  },
  urso: {
    altura: 278,
    folha: { w: 1080, h: 687 },
    quadros: {
      parado: [0, 0, 230, 288, 100, 279],
      correndo: [232, 0, 318, 278, 186, 262],
      golpe: [552, 0, 250, 336, 121, 310],
      golpe2: [804, 0, 271, 294, 136, 260],
      defesa: [0, 338, 239, 305, 129, 287],
      poder: [241, 338, 252, 293, 111, 281],
      tonto: [495, 338, 341, 259, 141, 237],
      festa: [838, 338, 242, 349, 126, 332],
    },
  },
};
