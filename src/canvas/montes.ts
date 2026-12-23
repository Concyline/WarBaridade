/** O que juntou num lugar onde nenhum ajudante trabalhou: um monte pequeno, dois, ou uma pilha de três. */
import type { BuildingId } from "../core/game";
import { VISUAL } from "./visual";

type Ctx = CanvasRenderingContext2D;
const CONTORNO = 1.5;

/** Onde fica cada um: um só, dois lado a lado, ou dois com um em cima. */
const PILHA: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0, 0]], [[-9, 0], [10, 1]], [[-10, 0], [10, 1], [0, -13]],
];

function feixe(g: Ctx): void { // palha amarrada no meio
  g.beginPath();
  g.moveTo(-9, 0);
  g.quadraticCurveTo(-3, -8, -8, -18);
  g.lineTo(-3, -21);
  g.lineTo(3, -20);
  g.lineTo(9, -17);
  g.quadraticCurveTo(3, -8, 9, 0);
  g.quadraticCurveTo(0, 3, -9, 0);
  g.fillStyle = "#e2b24a";
  g.fill();
  g.stroke();
  g.strokeStyle = "#a36f22";
  g.lineWidth = 0.9;
  for (const x of [-5, -1.5, 2, 5.5]) {
    g.beginPath();
    g.moveTo(x, -1);
    g.quadraticCurveTo(x * 0.3, -9, x * 1.1, -17);
    g.stroke();
  }
  g.fillStyle = "#b5522f";
  g.fillRect(-4.6, -10.5, 9.2, 2.8);
}

function tora(g: Ctx): void {
  g.beginPath();
  g.roundRect(-13, -11, 24, 11, 3);
  g.fillStyle = "#8f5c31";
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(-12, -5.5, 4.2, 5.6, 0, 0, Math.PI * 2);
  g.fillStyle = "#ecc78b";
  g.fill();
  g.stroke();
  g.lineWidth = 0.9;
  g.strokeStyle = "#a8703a";
  g.beginPath();
  g.ellipse(-12, -5.5, 2, 2.8, 0, 0, Math.PI * 2);
  g.moveTo(-5, -8);
  g.lineTo(7, -8.3);
  g.moveTo(-3, -4);
  g.lineTo(9, -4.2);
  g.stroke();
}

function saco(g: Ctx): void {
  g.beginPath();
  g.moveTo(-9, 0);
  g.quadraticCurveTo(-13, -11, -3.5, -15);
  g.lineTo(-5, -20);
  g.lineTo(5, -20);
  g.lineTo(3.5, -15);
  g.quadraticCurveTo(13, -11, 9, 0);
  g.quadraticCurveTo(0, 2.5, -9, 0);
  g.fillStyle = "#c99a5e";
  g.fill();
  g.stroke();
  g.fillStyle = "#7c4a22";
  g.fillRect(-4.2, -16.2, 8.4, 2.2);
  g.beginPath();
  g.arc(0, -7, 4, 0, Math.PI * 2);
  g.fillStyle = "#ffd152";
  g.fill();
  g.lineWidth = 1;
  g.stroke();
}

function caixote(g: Ctx): void {
  g.beginPath();
  g.rect(-9.5, -15, 19, 15);
  g.fillStyle = "#b98247";
  g.fill();
  g.stroke();
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-9.5, -10);
  g.lineTo(9.5, -10);
  g.moveTo(-9.5, -5);
  g.lineTo(9.5, -5);
  g.moveTo(-8, -14);
  g.lineTo(8, -1);
  g.stroke();
}

const DESENHOS: Partial<Record<BuildingId, (g: Ctx) => void>> = { farm: feixe, sawmill: tora, mint: saco, commandCenter: caixote };

/** `x`, `y` = chão no meio da pilha. `quantos` vai de 1 a 3. */
export function montinho(g: Ctx, predio: BuildingId | "terra", x: number, y: number, s: number, quantos: number): void {
  const desenho = predio === "terra" ? feixe : DESENHOS[predio];
  if (!desenho) return;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = "#2a180d3a";
  g.beginPath();
  g.ellipse(0, 1, quantos > 1 ? 24 : 14, 5, 0, 0, Math.PI * 2);
  g.fill();
  for (const [dx, dy] of PILHA[Math.min(3, Math.max(1, quantos)) - 1]!) {
    g.save();
    g.translate(dx, dy);
    g.lineWidth = CONTORNO;
    g.lineJoin = "round";
    g.strokeStyle = VISUAL.tinta;
    desenho(g);
    g.restore();
  }
  g.restore();
}
