/** O ajudante: pequeno, de chapéu de palha e sem elmo. Desenho simples de propósito, para nunca parecer herói. */
import type { BuildingId, SpeciesId } from "../core/game";
import { VISUAL } from "./visual";

export type Carga = "trigo" | "lenha" | "saco";
/** Em que prédio cada bicho aparece trabalhando. É só desenho: o que ele rende está em productionPerWorker. */
export const PREDIO_DO_AJUDANTE: Record<SpeciesId, "farm" | "sawmill" | "mint"> = {
  galinha: "farm", ovelha: "mint", coruja: "sawmill", javali: "sawmill", lobo: "mint", urso: "sawmill",
};
export const CARGA: Partial<Record<BuildingId, Carga>> = { farm: "trigo", sawmill: "lenha", mint: "saco" };

const PELO: Record<SpeciesId, readonly [string, string]> = {
  galinha: ["#fffaf0", "#c8452f"], ovelha: ["#fbf4e4", "#6f8fc4"], coruja: ["#a97b4c", "#5d8a45"],
  javali: ["#9a6a48", "#a35a2c"], lobo: ["#a9b6c4", "#5a7fa8"], urso: ["#a06a38", "#c8912f"],
};

/** `x` e `y` são o chão embaixo dele; `H` é a altura. */
export function desenharAjudante(g: CanvasRenderingContext2D, id: SpeciesId, x: number, y: number, H: number, o: {
  /** Fase da passada, em radianos. */
  passo?: number; virado?: boolean; dormindo?: boolean; carga?: Carga | null; t?: number;
} = {}): void {
  const [pelo, roupa] = PELO[id];
  const T = VISUAL.tinta;
  const bola = (cx: number, cy: number, rx: number, ry: number, cor: string, traco = true) => {
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = cor;
    g.fill();
    if (traco) g.stroke();
  };
  const poli = (cor: string, ...p: Array<readonly [number, number]>) => {
    g.beginPath();
    for (const [px, py] of p) g.lineTo(px, py);
    g.closePath();
    g.fillStyle = cor;
    g.fill();
    g.stroke();
  };
  g.save();
  g.translate(x, y);
  g.scale(H * (o.virado ? -1 : 1), H);
  g.lineWidth = Math.max(0.035, 1.1 / H);
  g.lineJoin = g.lineCap = "round";
  g.strokeStyle = T;
  if (o.dormindo) { // deitado de costas, chapéu na cara
    const sobe = Math.sin((o.t ?? 0) / 700 + x) * 0.02;
    bola(-0.02, -0.17 - sobe, 0.32, 0.17 + sobe, roupa);
    bola(0.34, -0.2, 0.2, 0.19, pelo);
    bola(0.36, -0.27, 0.27, 0.08, "#e9c46a");
    bola(0.36, -0.33, 0.14, 0.09, "#f2d58a");
    g.restore();
    return;
  }
  const p = Math.sin(o.passo ?? 0);
  g.translate(0, -Math.abs(p) * 0.05);
  for (const s of [-1, 1]) { // botinhas, uma de cada vez no ar
    const sobe = Math.max(0, p * s) * 0.09;
    bola(s * 0.11 + p * s * 0.03, -0.045 - sobe, 0.09, 0.055, "#6b4225");
  }
  if (o.carga === "lenha") for (const [dx, dy] of [[-0.3, -0.42], [-0.36, -0.56]] as const) { bola(dx, dy, 0.2, 0.07, "#a8703a"); bola(dx - 0.17, dy, 0.045, 0.065, "#f0cd94"); }
  if (o.carga === "saco") { bola(-0.27, -0.42, 0.18, 0.2, "#d9b77c"); bola(-0.2, -0.63, 0.06, 0.05, "#d9b77c"); }
  if (o.carga === "trigo") for (const d of [-0.12, 0, 0.12]) { g.beginPath(); g.moveTo(-0.16, -0.2); g.lineTo(-0.3 + d, -0.72); g.stroke(); bola(-0.3 + d, -0.74, 0.05, 0.12, "#f2c94c"); }
  bola(0, -0.26, 0.21, 0.19, roupa); // macacão
  // Cabeça
  if (id === "ovelha") for (const [dx, dy] of [[-0.18, -0.56], [0.18, -0.56], [-0.12, -0.7], [0.12, -0.7]] as const) bola(dx, dy, 0.11, 0.11, pelo);
  if (id === "lobo") for (const s of [-1, 1]) poli(pelo, [s * 0.2, -0.62], [s * 0.24, -0.9], [s * 0.05, -0.76]);
  if (id === "coruja") for (const s of [-1, 1]) poli(pelo, [s * 0.21, -0.62], [s * 0.27, -0.84], [s * 0.08, -0.76]);
  if (id === "urso" || id === "javali") for (const s of [-1, 1]) bola(s * 0.19, -0.74, 0.08, 0.08, pelo);
  bola(0, -0.58, 0.23, 0.21, id === "ovelha" ? "#e9cfae" : pelo);
  if (id === "galinha") { poli("#f0962e", [0.16, -0.6], [0.34, -0.54], [0.16, -0.49]); bola(0.16, -0.43, 0.045, 0.07, "#d8372a"); }
  else if (id === "coruja") { for (const s of [-0.06, 0.12]) bola(s, -0.6, 0.085, 0.085, "#fff6d8"); poli("#f0962e", [0, -0.53], [0.07, -0.53], [0.035, -0.45]); }
  else {
    bola(0.12, -0.52, id === "javali" ? 0.13 : 0.1, 0.08, id === "javali" ? "#e0a48c" : id === "ovelha" ? "#f3e0c8" : "#ecd9bd");
    if (id === "javali") for (const d of [0.03, 0.21]) poli("#fffdf3", [d - 0.02, -0.49], [d + 0.04, -0.49], [d + 0.01, -0.58]);
    else bola(0.18, -0.55, 0.035, 0.028, T, false);
  }
  for (const s of id === "galinha" ? [0.08] : [-0.05, 0.11]) bola(s, -0.62, 0.028, 0.036, T, false);
  bola(0.01, -0.73, 0.31, 0.075, "#e9c46a"); // chapéu de palha
  bola(0.01, -0.82, 0.15, 0.1, "#f2d58a");
  g.beginPath(); g.moveTo(-0.14, -0.78); g.quadraticCurveTo(0.01, -0.73, 0.16, -0.78); g.strokeStyle = "#b5362a"; g.lineWidth = 0.045; g.stroke();
  g.restore();
}
