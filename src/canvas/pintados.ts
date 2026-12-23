/**
 * Os bichos pintados: os quatro vilões, os oito servos e os seis ajudantes da vila.
 *
 * Cada um é uma pintura só, em img/pintados, olhando para a direita. O movimento vem de curvar, esticar e girar a pintura
 * (`gestos`), como boneco de papel. Quem desenha é `desenharBicho`, em sprites.ts.
 */
import type { AjudanteId } from "../core/game";
import type { CorpoId } from "../core/viloes";
import { andar, apanhar, PARADO, type Movimento } from "./animacao";
import type { Movendo } from "./movimentos-data";
import { MEDIDAS } from "./pintados-data";

export type PintadoId = CorpoId | AjudanteId;

// O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui, por isso não há laço.
const URLS: Record<PintadoId, string> = {
  ganso: new URL("../../img/pintados/ganso.webp", import.meta.url).href,
  tatu: new URL("../../img/pintados/tatu.webp", import.meta.url).href,
  urubu: new URL("../../img/pintados/urubu.webp", import.meta.url).href,
  tamandua: new URL("../../img/pintados/tamandua.webp", import.meta.url).href,
  marreco: new URL("../../img/pintados/marreco.webp", import.meta.url).href,
  pombo: new URL("../../img/pintados/pombo.webp", import.meta.url).href,
  rinoceronte: new URL("../../img/pintados/rinoceronte.webp", import.meta.url).href,
  toupeira: new URL("../../img/pintados/toupeira.webp", import.meta.url).href,
  morcego: new URL("../../img/pintados/morcego.webp", import.meta.url).href,
  gamba: new URL("../../img/pintados/gamba.webp", import.meta.url).href,
  formiga: new URL("../../img/pintados/formiga.webp", import.meta.url).href,
  cupim: new URL("../../img/pintados/cupim.webp", import.meta.url).href,
  capivara: new URL("../../img/pintados/capivara.webp", import.meta.url).href,
  castor: new URL("../../img/pintados/castor.webp", import.meta.url).href,
  esquilo: new URL("../../img/pintados/esquilo.webp", import.meta.url).href,
  jumento: new URL("../../img/pintados/jumento.webp", import.meta.url).href,
  macaco: new URL("../../img/pintados/macaco.webp", import.meta.url).href,
  preguica: new URL("../../img/pintados/preguica.webp", import.meta.url).href,
};

/** Altura de cada um parado no tabuleiro. Na vila e no mapa vale só a proporção entre eles. */
export const ALTURA_DO_PINTADO: Record<PintadoId, number> = {
  ganso: 116, tatu: 116, urubu: 114, tamandua: 128,
  marreco: 94, pombo: 84, rinoceronte: 98, toupeira: 88, morcego: 90, gamba: 92, formiga: 84, cupim: 88,
  capivara: 96, castor: 88, esquilo: 86, jumento: 112, macaco: 92, preguica: 94,
};

/** O desenho no formato das folhas de sprite: um quadro só, que serve para toda pose. */
export const PINTADOS = Object.fromEntries((Object.keys(URLS) as PintadoId[]).map((id) => {
  const { w, h, pe } = MEDIDAS[id];
  const quadro = [0, 0, w, h, pe, h] as const;
  const quadros = { parado: quadro, correndo: quadro, golpe: quadro, golpe2: quadro, defesa: quadro, poder: quadro, tonto: quadro, festa: quadro };
  return [id, { folha: { w, h }, altura: h, quadros, tamanho: ALTURA_DO_PINTADO[id] * 0.8, url: URLS[id] }];
})) as unknown as Record<PintadoId, { folha: { w: number; h: number }; altura: number; quadros: Record<string, readonly [number, number, number, number, number, number]>; tamanho: number; url: string }>;

export const ePintado = (id: string): id is PintadoId => id in URLS;

/** Do pé até a ponta da arma, em alturas do bicho. */
export const frenteDo = (id: PintadoId): number => MEDIDAS[id].frente;
/** Onde fica o alto da cabeça, para a frente ou para trás do pé, em alturas do bicho. */
export const cabecaDo = (id: PintadoId): number => (rostoDo(id).x - MEDIDAS[id].pe) / MEDIDAS[id].h;

/** Meio da cabeça e lado do recorte, em pixels da pintura. Medido no olho: chapéu e arma enganam a conta automática. */
const ROSTOS: Partial<Record<PintadoId, readonly [number, number, number]>> = {
  tatu: [262, 135, 205],
  tamandua: [290, 90, 210],
  marreco: [158, 140, 175],
  pombo: [172, 90, 190],
  toupeira: [196, 100, 195],
  gamba: [270, 92, 190],
  formiga: [140, 160, 175],
  macaco: [200, 130, 175],
};
export function rostoDo(id: PintadoId): { x: number; y: number; lado: number } {
  const { h, pe, topo } = MEDIDAS[id];
  const [x, y, lado] = ROSTOS[id] ?? [pe + topo * h, h * 0.24, h * 0.44];
  return { x, y, lado };
}

/** Duração de cada movimento, em ms. O golpe encosta em `CONTATO`. */
export const DURA: Record<Movendo, number> = {
  parado: 3_600, andar: 520, bater: 620, poder: 720, guarda: 260, defesa: 1_600, apanhar: 340, cair: 560, tonto: 1_320, festa: 640, chega: 160,
};
export const CONTATO = 270;

const VOLTA = Math.PI * 2;
const macio = (k: number) => k * k * (3 - 2 * k);

/** A forma do corpo `t` ms depois de começar o movimento. */
export function gesto(faz: Movendo, t: number): Movimento {
  const k = Math.min(1, Math.max(0, t / DURA[faz]));
  switch (faz) {
    case "andar":
    case "chega":
      return { ...andar("ovelha", t / DURA.andar), pernas: 1, angulo: Math.sin((t / DURA.andar) * VOLTA) * 0.08 };
    case "bater": {
      const c = CONTATO / DURA.bater;
      if (k < c * 0.6) { // arma o golpe: encolhe e joga o corpo para trás
        const a = macio(k / (c * 0.6));
        return { ...PARADO, angulo: -0.13 * a, curva: -0.12 * a, esticaX: 1 + 0.07 * a, esticaY: 1 - 0.09 * a };
      }
      if (k < c) { // solta de uma vez
        const a = macio((k - c * 0.6) / (c * 0.4));
        return { ...PARADO, angulo: -0.13 + 0.31 * a, curva: -0.12 + 0.34 * a, esticaX: 1.07 + 0.03 * a, esticaY: 0.91 + 0.06 * a };
      }
      const a = (k - c) / (1 - c);
      const mola = Math.cos(a * Math.PI * 2) * (1 - a) ** 1.4;
      return { ...PARADO, angulo: 0.18 * mola, curva: 0.22 * mola, esticaX: 1 + 0.1 * mola, esticaY: 1 - 0.03 * mola };
    }
    case "poder": { // enche o peito e estoura
      const a = k < 0.35 ? -macio(k / 0.35) : Math.cos(((k - 0.35) / 0.65) * Math.PI * 3) * (1 - (k - 0.35) / 0.65);
      return { ...PARADO, dy: -0.1 * Math.max(0, a), curva: 0.05 * a, esticaX: 1 - 0.09 * a, esticaY: 1 + 0.15 * a };
    }
    case "guarda":
    case "defesa":
      return { ...PARADO, curva: -0.05, esticaX: 1.04, esticaY: 0.94 + Math.sin((t / DURA.defesa) * VOLTA) * 0.012 };
    case "apanhar":
      return { ...apanhar(1 - k), angulo: -0.14 * (1 - k) ** 2 };
    case "cair": {
      const quique = Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k);
      return { ...PARADO, dy: -0.22 * quique, angulo: -0.34 * macio(k), esticaX: 1 + 0.12 * k, esticaY: 1 - 0.2 * k };
    }
    case "tonto": // sentado no chão, balançando
      return { ...PARADO, angulo: Math.sin(k * VOLTA) * 0.09, curva: Math.sin(k * VOLTA - 0.8) * 0.13, esticaX: 1.12, esticaY: 0.8 };
    case "festa": {
      const alto = Math.sin(k * Math.PI);
      return { ...PARADO, dy: -0.22 * alto, angulo: Math.sin(k * VOLTA) * 0.07, esticaX: 1.06 - 0.1 * alto, esticaY: 0.93 + 0.13 * alto };
    }
    case "parado":
      return { ...PARADO, esticaX: 1 - Math.sin(k * VOLTA * 2) * 0.011, esticaY: 1 + Math.sin(k * VOLTA * 2) * 0.02, curva: Math.sin(k * VOLTA) * 0.018 };
  }
}
