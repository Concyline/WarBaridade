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
  quadros: Record<QuadroId, Quadro>;
}

export const SPRITES_DATA: Record<SpeciesId, FolhaDados> = {
  galinha: {
    altura: 210,
    quadros: {
      parado: [0, 0, 221, 223, 116, 214],
      correndo: [223, 0, 235, 216, 141, 208],
      golpe: [460, 0, 238, 210, 122, 202],
      golpe2: [700, 0, 236, 204, 122, 196],
      defesa: [0, 225, 204, 190, 114, 178],
      poder: [206, 225, 234, 233, 112, 220],
      tonto: [442, 225, 222, 221, 112, 208],
      festa: [666, 225, 223, 239, 111, 226],
    },
  },
  ovelha: {
    altura: 205,
    quadros: {
      parado: [0, 0, 216, 218, 81, 210],
      correndo: [218, 0, 246, 210, 122, 204],
      golpe: [466, 0, 224, 199, 118, 193],
      golpe2: [692, 0, 252, 210, 112, 204],
      defesa: [0, 220, 192, 180, 85, 172],
      poder: [194, 220, 234, 222, 122, 214],
      tonto: [430, 220, 240, 222, 98, 196],
      festa: [672, 220, 203, 240, 93, 232],
    },
  },
  coruja: {
    altura: 195,
    quadros: {
      parado: [0, 0, 198, 205, 95, 196],
      correndo: [200, 0, 222, 216, 115, 208],
      golpe: [424, 0, 240, 204, 95, 190],
      golpe2: [666, 0, 210, 210, 110, 202],
      defesa: [0, 218, 191, 196, 94, 184],
      poder: [193, 218, 256, 161, 118, 196],
      tonto: [451, 218, 230, 198, 97, 172],
      festa: [683, 218, 224, 216, 110, 208],
    },
  },
  javali: {
    altura: 212,
    quadros: {
      parado: [0, 0, 186, 228, 87, 218],
      correndo: [188, 0, 221, 180, 109, 170],
      golpe: [411, 0, 252, 222, 127, 212],
      golpe2: [665, 0, 258, 198, 118, 188],
      defesa: [0, 230, 207, 198, 99, 189],
      poder: [209, 230, 240, 216, 142, 207],
      tonto: [451, 230, 209, 210, 107, 195],
      festa: [662, 230, 210, 233, 122, 219],
    },
  },
  lobo: {
    altura: 224,
    quadros: {
      parado: [0, 0, 192, 234, 102, 228],
      correndo: [194, 0, 285, 180, 136, 174],
      golpe: [481, 0, 288, 186, 116, 180],
      golpe2: [771, 0, 246, 192, 130, 186],
      defesa: [0, 236, 233, 196, 100, 188],
      poder: [235, 236, 228, 256, 101, 248],
      tonto: [465, 236, 234, 186, 110, 176],
      festa: [701, 236, 216, 264, 104, 254],
    },
  },
  urso: {
    altura: 208,
    quadros: {
      parado: [0, 0, 186, 220, 85, 212],
      correndo: [188, 0, 241, 213, 140, 198],
      golpe: [431, 0, 220, 260, 108, 234],
      golpe2: [653, 0, 222, 236, 115, 204],
      defesa: [0, 262, 185, 232, 100, 218],
      poder: [187, 262, 206, 220, 97, 212],
      tonto: [395, 262, 272, 269, 121, 249],
      festa: [669, 262, 186, 272, 95, 249],
    },
  },
};
