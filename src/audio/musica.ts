/**
 * A trilha "Ópera de Brinquedo" (docs/TRILHA-SONORA.md): só dados, como sons.ts. Quem toca é audio.ts.
 * Notas, andamentos e volumes são os da maquete aprovada em docs/trilha-maquete.html.
 *
 * "D5:1" = Ré da 5ª oitava por 1 tempo; "-:1" = pausa; "D3+F3+A3:4" = acorde.
 */
import type { SpeciesId } from "../core/game";
import type { InstrumentoId } from "./instrumentos";

export type MusicaId = "tema" | "festa" | "aldeia" | "mapa" | "diplomacia" | "batalha" | "tutorial";
export type FimId = "vitoria" | "derrota";
export type ToqueId = "acordo" | "traicao" | "obra";

export interface Parte {
  inst: InstrumentoId;
  notas: string;
  vol: number;
  oitavas?: number;
  /** Camada da batalha, de 1 a 4: entra conforme a intensidade. */
  camada?: number;
}
export interface Secao { bpm: number; partes: readonly Parte[] }
export interface Toque { secoes: readonly Secao[] }
export interface Faixa extends Toque { repeteDe: number }

/** Volume da música inteira, ao lado do VOLUME_GERAL dos efeitos. */
export const VOLUME_MUSICA = 0.2;

const SEMITOM: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function hz(nome: string, oitavas = 0): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(nome);
  if (!m) throw new RangeError(`Nota inválida: ${nome}`);
  const s = SEMITOM[m[1]!]! + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * 2 ** (((Number(m[3]) + 1 + oitavas) * 12 + s - 69) / 12);
}

/** Uma nota pronta para tocar. `t` e `d` em segundos, contados do começo da seção. */
export interface NotaDaMusica { t: number; d: number; hz: number; inst: InstrumentoId; vol: number; camada: number }

/** Quantos tempos dura uma linha de notas. */
export const tempos = (notas: string): number => notas.trim().split(/\s+/).reduce((s, x) => s + Number(x.split(":")[1]), 0);

export function lerSecao(secao: Secao): { notas: NotaDaMusica[]; dura: number; compasso: number } {
  const tempo = 60 / secao.bpm;
  const notas: NotaDaMusica[] = [];
  let dura = 0;
  for (const p of secao.partes) {
    let t = 0;
    for (const item of p.notas.trim().split(/\s+/)) {
      const [nomes, quanto] = item.split(":") as [string, string];
      const d = Number(quanto) * tempo;
      if (nomes !== "-") for (const n of nomes.split("+")) notas.push({ t, d, hz: hz(n, p.oitavas), inst: p.inst, vol: p.vol, camada: p.camada ?? 1 });
      t += d;
    }
    dura = Math.max(dura, t);
  }
  return { notas: notas.sort((a, b) => a.t - b.t), dura, compasso: tempo * 4 };
}

const rep = (s: string, n: number): string => Array<string>(n).fill(s).join(" ");
/** Tuba nos tempos 1 e 3; `pa` é o acorde nos tempos 2 e 4. Um compasso por item. */
const umPa = (baixos: ReadonlyArray<readonly [string, string]>): string => baixos.map(([a, b]) => `${a}:1 -:1 ${b}:1 -:1`).join(" ");
const pa = (acordes: readonly string[]): string => acordes.map((c) => `-:1 ${c}:1 -:1 ${c}:1`).join(" ");
const contratempo = (acordes: readonly string[]): string => acordes.map((c) => rep(`-:0.5 ${c}:0.5`, 4)).join(" ");
const arpejo = (grupos: readonly string[]): string => grupos.map((g) => rep(g.split(" ").map((n) => `${n}:0.5`).join(" "), 2)).join(" ");
const p = (inst: InstrumentoId, notas: string, vol = 0.3, extra: Pick<Parte, "oitavas" | "camada"> = {}): Parte => ({ inst, notas, vol, ...extra });

const TEMA_OPERA: Secao = {
  bpm: 72,
  partes: [
    p("soprano", "-:4 D5:1 A4:0.5 D5:0.5 E5:1 F5:1 E5:1.5 D5:0.5 C5:2 Bb4:1 C5:0.5 D5:0.5 G4:2 A4:4 D5:1 A4:0.5 D5:0.5 E5:1 F5:1 G5:1.5 F5:0.5 E5:1 C#5:1 D5:3 -:1", 0.32),
    p("coro", "D3+A3+D4+F4:4 D3+A3+D4+F4:4 C3+G3+C4+E4:4 G2+G3+Bb3+D4:4 A2+A3+C#4+E4:4 D3+A3+D4+F4:4 Bb2+Bb3+D4+G4:2 A2+A3+C#4+E4:2 D3+A3+D4+F4:3 -:1", 0.09),
    p("rufo", "D2:3 -:25 D2:3 -:1", 0.5),
    p("timpano", "-:4 D2:1 -:11 A1:2 -:2 D2:1 -:11", 0.55),
    p("sino", "-:4 D3:8 -:8 A2:8 D3:4", 0.12),
  ],
};
const TEMA_TROPECO: Secao = { bpm: 120, partes: [p("galinha", "A5:3", 0.9)] };
const MARCHA_MELODIA = "D5:1 A4:0.5 D5:0.5 E5:1 F#5:1 E5:1 D5:0.5 B4:0.5 A4:2 G4:1 B4:1 A4:1 F#4:1 E4:2 A4:2 D5:1 A4:0.5 D5:0.5 E5:1 F#5:1 G5:1 F#5:0.5 E5:0.5 D5:1 C#5:1 D5:2 A4:1 F#4:1 D4:2 -:2";
const D_ = "F#4+A4+D5", A_ = "E4+A4+C#5", G_ = "G4+B4+D5";
const TEMA_MARCHA: Secao = {
  bpm: 120,
  partes: [
    p("kazoo", MARCHA_MELODIA, 0.2),
    p("glock", MARCHA_MELODIA, 0.12, { oitavas: 1 }),
    p("tuba", umPa([["D2", "A1"], ["A1", "E2"], ["G1", "D2"], ["A1", "E2"], ["D2", "A1"], ["G1", "A1"], ["D2", "A1"], ["D2", "D2"]]), 0.35),
    p("pianoBrinquedo", pa([D_, A_, G_, A_, D_, G_, D_, D_]), 0.1),
    p("caixa", rep("C4:0.5", 64), 0.12),
    p("galinha", "-:15 A5:1 -:16", 0.35),
    p("coro", "-:24 D3+A3+D4+F#4:1.5 -:0.5 D3+A3+D4+F#4:4 -:2", 0.08),
    p("timpano", "-:24 D2:2 A1:2 D2:4", 0.4),
  ],
};

const ALDEIA_MELODIA = "G4:1 B4:1 D5:1 B4:1 C5:1 A4:1 F#4:2 G4:1 B4:1 D5:1 G5:1 F#5:1 E5:1 D5:2 E5:1 C5:1 A4:1 C5:1 D5:1 B4:1 G4:2 A4:1 C5:1 B4:1 A4:1 G4:4";
const Gm = "G4+B4+D5", Dm = "F#4+A4+D5", Cm = "E4+G4+C5";
const ALDEIA_ACORDES = [Gm, Dm, Gm, Dm, Cm, Gm, Dm, Gm];
const ALDEIA_BAIXO = [["G2", "D3"], ["D2", "A2"], ["G2", "D3"], ["D2", "A2"], ["C3", "G2"], ["G2", "D3"], ["D2", "A2"], ["G2", "D3"]].map(([a, b]) => `${a}:1 ${b}:1 ${a}:1 ${b}:1`).join(" ");

/** Uma seção depois da outra. Ao chegar no fim, volta para a seção `repeteDe`. */
export const MUSICAS: Record<MusicaId, Faixa> = {
  tema: {
    secoes: [TEMA_OPERA, TEMA_TROPECO, TEMA_MARCHA], repeteDe: 2,
  },
  /** Só a marcha do tema: a festa da temporada já começa animada. */
  festa: { secoes: [TEMA_MARCHA], repeteDe: 0 },
  aldeia: {
    secoes: [{ bpm: 96, partes: [
      p("flauta", ALDEIA_MELODIA, 0.22),
      p("pizz", ALDEIA_BAIXO, 0.3),
      p("pianoBrinquedo", contratempo(ALDEIA_ACORDES), 0.07),
      p("glock", "-:12 D6:0.5 G6:0.5 -:3 -:12 G6:0.5 D6:0.5 B5:1 -:2", 0.1),
    ] }], repeteDe: 0,
  },
  mapa: {
    secoes: [{ bpm: 84, partes: [
      p("metal", "E3:1 G3:1 B3:2 C4:1 B3:1 A3:2 A3:1 C4:1 E4:2 D#4:4", 0.13),
      p("tuba", "E2:2 E2:2 C2:2 C2:2 A1:2 A1:2 B1:2 B1:2", 0.35),
      p("coroO", "E3+B3+E4+G4:4 C3+G3+C4+E4:4 A2+E3+A3+C4:4 B2+F#3+B3+D#4:4", 0.08),
      p("caixa", rep("C4:0.75 C4:0.25 C4:1 C4:0.5 C4:0.5 C4:1", 4), 0.13),
      p("timpano", "E2:4 C2:4 A1:4 B1:4", 0.3),
    ] }], repeteDe: 0,
  },
  diplomacia: {
    secoes: [{ bpm: 90, partes: [
      p("cravo", arpejo(["A4 C5 E5 C5", "G4 B4 D5 B4", "F4 A4 C5 A4", "E4 G#4 B4 G#4"]), 0.08),
      p("pizz", "A2:2 E2:2 G2:2 D2:2 F2:2 C3:2 E2:2 B1:2", 0.3),
      p("flauta", "-:2 E5:0.5 D5:0.5 C5:1 B4:1.5 C5:0.5 D5:2 C5:1 A4:1 F4:2 E4:1 G#4:1 B4:2", 0.2),
    ] }], repeteDe: 0,
  },
  batalha: {
    secoes: [{ bpm: 132, partes: [
      // camada 1 — tambores
      p("timpano", "D2:1 -:1 A1:1 -:1 D2:1 -:1 A1:1 -:1 Bb1:1 -:1 F2:1 -:1 A1:1 -:1 E2:1 A1:1", 0.45, { camada: 1 }),
      p("caixa", rep("C4:0.5", 32), 0.11, { camada: 1 }),
      p("tuba", rep("D2:0.5 D2:0.5 F2:0.5 D2:0.5 A2:0.5 D2:0.5 F2:0.5 D2:0.5", 2) + " Bb1:0.5 Bb1:0.5 D2:0.5 Bb1:0.5 F2:0.5 Bb1:0.5 D2:0.5 Bb1:0.5 A1:0.5 A1:0.5 C#2:0.5 A1:0.5 E2:0.5 A1:0.5 C#2:0.5 A1:0.5", 0.3, { camada: 1 }),
      // camada 2 — cordas
      p("pizz", rep("D4:0.25 F4:0.25 A4:0.25 F4:0.25", 8) + " " + rep("Bb3:0.25 D4:0.25 F4:0.25 D4:0.25", 4) + " " + rep("A3:0.25 C#4:0.25 E4:0.25 C#4:0.25", 4), 0.16, { camada: 2 }),
      // camada 3 — coro de guerra
      p("coroHa", rep("D4+F4+A4:0.5 -:1.5", 4) + " " + rep("D4+F4+Bb4:0.5 -:1.5", 2) + " A3+C#4+E4:0.5 -:0.5 A3+C#4+E4:0.5 -:0.5 A3+C#4+E4:0.5 -:0.5 A3+C#4+E4:1", 0.1, { camada: 3 }),
      // camada 4 — ária
      p("soprano", "D5:1 A4:0.5 D5:0.5 E5:1 F5:1 E5:1.5 D5:0.5 C5:1 A4:1 Bb4:1 C5:0.5 D5:0.5 F5:2 E5:2 C#5:1 A4:1", 0.26, { camada: 4 }),
      p("metal", "D5:1 A4:0.5 D5:0.5 E5:1 F5:1 E5:1.5 D5:0.5 C5:1 A4:1 Bb4:1 C5:0.5 D5:0.5 F5:2 E5:2 C#5:1 A4:1", 0.09, { camada: 4, oitavas: -1 }),
    ] }], repeteDe: 0,
  },
  tutorial: {
    secoes: [{ bpm: 88, partes: [
      p("flauta", ALDEIA_MELODIA, 0.18),
      p("pianoBrinquedo", contratempo(ALDEIA_ACORDES), 0.06),
    ] }], repeteDe: 0,
  },
};

export const FINS: Record<FimId, Toque> = {
  vitoria: {
    secoes: [{ bpm: 120, partes: [
      p("metal", "A4:0.5 A4:0.5 A4:0.5 D5:2.5 F#5:1 A5:3", 0.15),
      p("soprano", "-:4 A5:4", 0.2),
      p("coro", "-:1.5 D4+F#4+A4+D5:2.5 D3+A3+D4+F#4:4", 0.09),
      p("rufo", "A1:1.4", 0.45), p("timpano", "-:1.5 D2:2.5 D2:4", 0.5),
      p("glock", "-:4 D6:0.25 F#6:0.25 A6:0.25 D7:1.25 -:2", 0.14),
      p("galinha", "-:6.5 A5:1", 0.4),
    ] }],
  },
  derrota: {
    secoes: [{ bpm: 70, partes: [
      p("trombone", "G3:1 F#3:1 F3:1 E3:3", 0.22),
      p("coroAzedo", "-:3 E3+G#3+B3:3", 0.07),
      p("pizz", "-:6.2 C5:0.3", 0.2),
    ] }],
  },
};

/** O motivo de cada herói. */
export const MOTIVOS: Record<SpeciesId, Toque> = {
  galinha: { secoes: [{ bpm: 120, partes: [
    p("kazoo", "D5:0.25 D5:0.25 D5:0.25 -:0.25 D5:0.25 D5:0.25 A5:1.5", 0.22),
    p("caixa", "C4:0.25 C4:0.25 C4:0.25 -:0.25 C4:0.25 C4:0.25 C4:0.5", 0.14),
    p("galinha", "-:2.6 A5:1", 0.35),
  ] }] },
  ovelha: { secoes: [{ bpm: 110, partes: [
    p("flauta", "G4:0.5 A4:0.5 B4:1 A4:0.5 G4:0.5 A4:2", 0.22),
    p("glock", "G5:0.5 -:0.5 D6:1 -:1 B5:1", 0.12),
    p("ovelha", "-:5 E4:1", 0.35),
  ] }] },
  coruja: { secoes: [{ bpm: 100, partes: [
    p("flauta", "A4:0.5 E5:1 D5:0.5 C5:0.5 B4:0.5 A4:1", 0.22, { oitavas: -1 }),
    p("pianoBrinquedo", "A3+E4:1 -:1 F3+C4:1 -:1", 0.1),
    p("bocejo", "-:4 A4:1.6", 0.2),
  ] }] },
  javali: { secoes: [{ bpm: 120, partes: [
    p("tuba", "D2:0.5 D2:0.5 D2:0.5 D2:0.5", 0.4),
    p("timpano", "D2:0.5 D2:0.5 D2:0.5 D2:0.5", 0.4),
    p("bonk", "-:2.3 C5:0.5", 0.45),
  ] }] },
  lobo: { secoes: [{ bpm: 110, partes: [
    p("metal", "A3:0.5 D4:0.5 F4:1 A4:2", 0.14),
    p("coro", "-:2 D3+A3+D4+F4:2", 0.08),
    p("uivo", "-:1.5 D5:2.6", 0.25),
  ] }] },
  urso: { secoes: [{ bpm: 120, partes: [
    p("tuba", "D2:1.5 A2:0.5 A2:1 F2:1.5 C3:0.5 C3:1", 0.4),
    p("pianoBrinquedo", "-:1 F3+A3+D4:1 F3+A3+D4:1 -:1 F3+A3+C4:1 F3+A3+C4:1", 0.06),
    p("glock", "-:6 D6:1", 0.18),
  ] }] },
};

export const TOQUES: Record<ToqueId, Toque> = {
  acordo: { secoes: [{ bpm: 100, partes: [
    p("coro", "C3+G3+C4+E4+G4:2.5", 0.09), p("glock", "C6:0.25 E6:0.25 G6:0.25 C7:1", 0.12),
  ] }] },
  traicao: { secoes: [{ bpm: 100, partes: [
    p("coroAzedo", "C4+F#4+C5:1.5", 0.09), p("timpano", "C2:1", 0.4), p("prrt", "-:1.2 C2:0.9", 0.35),
  ] }] },
  obra: { secoes: [{ bpm: 120, partes: [
    p("glock", "D5:0.25 F#5:0.25 A5:0.25 D6:1.25", 0.15), p("tuba", "-:1 D2:0.5 A1:0.5", 0.35),
  ] }] },
};
