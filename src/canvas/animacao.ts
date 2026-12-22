/**
 * Como cada bicho se mexe. Funções puras: recebem espécie e tempo, devolvem a deformação do corpo.
 * As medidas de distância são em alturas do bicho (1 = o tamanho dele), então valem para qualquer zoom.
 *
 * O desenho é um só por pose; o movimento vem de curvar o corpo, fechar e abrir as pernas, esticar e achatar.
 */
import type { SpeciesId } from "../core/game";
import { VISUAL } from "./visual";

export interface Movimento {
  dx: number;
  dy: number;
  angulo: number;
  esticaX: number;
  esticaY: number;
  /** Quanto a cabeça vai para a frente em relação ao pé. */
  curva: number;
  /** Abertura das pernas: 1 = como na arte, 0 = juntas. */
  pernas: number;
}

export const PARADO: Movimento = { dx: 0, dy: 0, angulo: 0, esticaX: 1, esticaY: 1, curva: 0, pernas: 1 };
const VOLTA = Math.PI * 2;
const macio = (k: number) => k * k * (3 - 2 * k);
const entre = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));

/** `fase` em ciclos de dois passos. Quem chama avança a fase pela distância andada, para o pé não patinar. */
export function andar(id: SpeciesId, fase: number): Movimento {
  const p = VISUAL.corpo[id];
  const passo = fase * VOLTA * 2;
  const alto = Math.abs(Math.sin(passo / 2)); // 0 = pé no chão, 1 = no ar
  const pisa = (1 - alto) ** 3;
  return {
    dx: 0,
    dy: -alto * p.pulo,
    angulo: Math.sin(passo / 2) * p.ginga,
    esticaX: 1 + pisa * p.mole,
    esticaY: 1 - pisa * p.mole + alto * p.mole * 0.5,
    curva: p.inclina + Math.cos(passo) * p.mole * 0.35,
    pernas: 0.42 + 0.58 * alto,
  };
}

/** Respiração, e de vez em quando um pulinho ou uma espiada. Cada bicho no seu tempo. */
export function respirar(id: SpeciesId, t: number, semente: number): Movimento {
  const p = VISUAL.corpo[id];
  const r = Math.sin(t / p.folegoMs + semente * 2.3);
  const ciclo = ((t + semente * 1_731) % (4_200 + (semente % 5) * 700)) / 520;
  const gesto = ciclo < 1 ? Math.sin(ciclo * Math.PI) : 0;
  return {
    ...PARADO,
    dy: semente % 2 ? -gesto * p.pulo * 0.8 : 0,
    esticaX: 1 - r * 0.012,
    esticaY: 1 + r * 0.022,
    curva: r * 0.012 + (semente % 2 ? 0 : Math.sin(ciclo * VOLTA) * gesto * 0.07),
  };
}

/** Recuo curto, estouro para a frente e volta balançando. `k` de 0 a 1. */
export function golpear(id: SpeciesId, k: number): Movimento {
  const p = VISUAL.corpo[id];
  if (k < 0.2) {
    const a = macio(k / 0.2);
    return { ...PARADO, dx: -0.1 * a, curva: -0.13 * a * p.forca, esticaX: 1 + 0.08 * a, esticaY: 1 - 0.1 * a };
  }
  if (k < 0.42) {
    const a = 1 - (1 - (k - 0.2) / 0.22) ** 3;
    return {
      ...PARADO, dx: entre(-0.1, 0.27, a), dy: -Math.sin(a * Math.PI) * 0.06, curva: entre(-0.13, 0.2, a) * p.forca,
      esticaX: entre(1.08, 1.13, a), esticaY: entre(0.9, 0.95, a),
    };
  }
  const a = Math.min(1, (k - 0.42) / 0.58);
  const mola = Math.cos(a * Math.PI * 2.5) * (1 - a) ** 1.6;
  return { ...PARADO, dx: 0.27 * (1 - macio(a)), curva: 0.2 * mola * p.forca, esticaX: 1 + 0.13 * mola, esticaY: 1 - 0.05 * mola };
}

/** Tranco de quem levou. `k` de 1 (acabou de levar) a 0. */
export function apanhar(k: number): Movimento {
  const m = k * k;
  return { ...PARADO, dx: -0.09 * m, curva: -0.12 * m, esticaX: 1 + 0.1 * m, esticaY: 1 - 0.09 * m };
}

/** Voa para trás em arco, quica e fica estatelado. `k` de 0 a 1. */
export function cair(k: number): Movimento & { alfa: number } {
  const voo = Math.min(1, k / 0.42);
  const quique = k > 0.42 && k < 0.62 ? Math.sin(((k - 0.42) / 0.2) * Math.PI) : 0;
  const bate = k > 0.42 ? Math.max(0, 1 - (k - 0.42) / 0.12) : 0;
  return {
    ...PARADO,
    dx: -0.95 * voo - 0.18 * Math.min(1, Math.max(0, (k - 0.42) / 0.2)),
    dy: -Math.sin(voo * Math.PI) * 0.75 - quique * 0.16,
    angulo: -Math.sin(voo * Math.PI) * 0.9,
    esticaX: 1 + bate * 0.24, esticaY: 1 - bate * 0.26,
    alfa: Math.min(1, (1 - k) / 0.18),
  };
}

export function festejar(id: SpeciesId, t: number, semente: number): Movimento {
  const p = VISUAL.corpo[id];
  const fase = (t / (p.folegoMs * 0.9) + semente * 0.37) % 1;
  const alto = Math.sin(fase * Math.PI);
  const pisa = (1 - alto) ** 4;
  return {
    ...PARADO, dy: -alto * (0.12 + p.pulo * 1.4), angulo: Math.sin(fase * VOLTA) * 0.07,
    esticaX: 1 + pisa * 0.12 - alto * 0.04, esticaY: 1 - pisa * 0.13 + alto * 0.06,
  };
}

/** Tontura: balança como joão-bobo. */
export function balancar(t: number, semente: number): Movimento {
  return { ...PARADO, angulo: Math.sin(t / 210 + semente) * 0.07, curva: Math.sin(t / 210 + semente - 0.8) * 0.11 };
}

/** Achatadinha que esconde a troca de desenho. `k` de 1 (acabou de trocar) a 0. */
export function trocar(m: Movimento, k: number): Movimento {
  const a = Math.sin(k * Math.PI) * 0.09;
  return { ...m, esticaX: m.esticaX * (1 + a), esticaY: m.esticaY * (1 - a) };
}
