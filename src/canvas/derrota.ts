/**
 * A derrota cômica: um galo cresce na cabeça, um carrossel maluco gira em volta e a bandeirinha branca sobe.
 * Nada de sangue. Tudo recebe `t`, os ms desde o tombo, e um tamanho (1 = campo de batalha).
 */
import type { SpeciesId } from "../core/game";
import { estrela as estrelaCheia } from "./desenho";
import { VISUAL } from "./visual";

type G = CanvasRenderingContext2D;
const TINTA = VISUAL.tinta;

/** Tempos em ms, contados do tombo. */
export const DERROTA = { cai: 500, some: 2_700, fim: 3_100, espera: 1_500 } as const;

function traco(g: G, largura = 2): void {
  g.strokeStyle = TINTA;
  g.lineWidth = largura;
  g.lineJoin = g.lineCap = "round";
  g.stroke();
}
function bola(g: G, x: number, y: number, rx: number, ry: number, cor: string, linha = 2): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = cor;
  g.fill();
  if (linha) traco(g, linha);
}

/** O que passa pela cabeça de cada um quando apaga. */
const SONHO: Record<SpeciesId, (g: G, t: number) => void> = {
  // Um pintinho.
  galinha(g, t) {
    const asa = Math.sin(t / 60) * 2;
    bola(g, 0, 0, 9, 8, "#ffe05a");
    bola(g, 6, -7, 6, 6, "#ffe05a");
    g.beginPath();
    g.moveTo(11, -8);
    g.lineTo(17, -6);
    g.lineTo(11, -4);
    g.closePath();
    g.fillStyle = "#f0962e";
    g.fill();
    traco(g, 1.6);
    bola(g, 7.5, -8.5, 1.3, 1.6, TINTA, 0);
    g.beginPath();
    g.ellipse(-3, -1 - asa, 5, 3, -0.5, 0, Math.PI * 2);
    g.fillStyle = "#f7c93a";
    g.fill();
    traco(g, 1.5);
  },
  // Carneirinhos para contar.
  ovelha(g, t) {
    const passo = Math.sin(t / 70) * 3;
    g.beginPath();
    for (const x of [-5, 5]) {
      g.moveTo(x, 5);
      g.lineTo(x + passo * Math.sign(x), 12);
    }
    traco(g, 3);
    for (const [x, y] of [[-6, 0], [0, -4], [6, 0], [0, 3]] as const) bola(g, x, y, 6.5, 6, "#fffaf0", 1.8);
    bola(g, 0, 0, 8, 5, "#fffaf0", 0);
    bola(g, 11, -3, 4.5, 5, "#4a3d3a", 1.6);
    bola(g, 12.5, -4, 1.2, 1.2, "#fff", 0);
  },
  // A lua, enfim.
  coruja(g) {
    g.beginPath();
    g.arc(0, 0, 10, 0.6, 5.2);
    g.quadraticCurveTo(-3, -1, 8.2, 5.6);
    g.closePath();
    g.fillStyle = "#cfe0ff";
    g.fill();
    traco(g);
    g.font = `14px ${VISUAL.fonteTitulo}`;
    g.textAlign = "center";
    g.lineWidth = 3.5;
    g.strokeStyle = TINTA;
    g.strokeText("Z", 9, 1);
    g.fillStyle = "#fff";
    g.fillText("Z", 9, 1);
  },
  // Mais um muro.
  javali(g, t) {
    g.save();
    g.rotate(t / 260);
    for (const [x, y] of [[-10, -7], [1, -7], [-5, 0], [-10, 7]] as const) {
      g.beginPath();
      g.rect(x, y - 1, 10, 6);
      g.fillStyle = "#c9573a";
      g.fill();
      traco(g, 1.6);
    }
    g.restore();
  },
  // Notas desafinadas.
  lobo(g, t) {
    g.save();
    g.rotate(Math.sin(t / 130) * 0.35);
    bola(g, -5, 7, 5, 4, "#c23b2a");
    bola(g, 7, 4, 5, 4, "#c23b2a");
    g.beginPath();
    g.moveTo(-1, 6);
    g.lineTo(-1, -10);
    g.lineTo(11, -13);
    g.lineTo(11, 3);
    traco(g, 3.4);
    g.restore();
  },
  // Abelhas.
  urso(g, t) {
    const asa = Math.sin(t / 25) * 3;
    for (const x of [-3, 4]) {
      g.beginPath();
      g.ellipse(x, -8 - asa * 0.4, 4, 6, x / 8, 0, Math.PI * 2);
      g.fillStyle = "#e9f6ffd0";
      g.fill();
      traco(g, 1.4);
    }
    bola(g, 0, 0, 10, 7, "#ffc93d");
    g.fillStyle = TINTA;
    g.fillRect(-4, -6.5, 3, 13);
    g.fillRect(2, -6, 3, 12);
    bola(g, 8, -1.5, 1.4, 1.6, TINTA, 0);
  },
};

const LUGARES = 6;

/** Carrossel em cima da cabeça. `frente` separa o que passa por trás do que passa pela frente do herói. */
export function carrossel(g: G, id: SpeciesId, x: number, y: number, t: number, frente: boolean, tam = 1): void {
  const abre = Math.min(1, Math.max(0, (t - DERROTA.cai + 80) / 260));
  if (!abre) return;
  const pula = abre < 1 ? 1 + Math.sin(abre * Math.PI) * 0.3 : 1;
  if (!frente) {
    g.save();
    g.globalAlpha *= 0.7 * abre;
    g.beginPath();
    g.ellipse(x, y - 8 * tam, 42 * tam, 13 * tam, 0, 0, Math.PI * 2);
    g.setLineDash([5, 9]);
    g.lineDashOffset = -t / 14;
    g.strokeStyle = "#fff6c9";
    g.lineWidth = 2.5;
    g.stroke();
    g.restore();
  }
  for (let i = 0; i < LUGARES; i++) {
    const a = (i / LUGARES) * Math.PI * 2 + t / 330;
    const perto = Math.sin(a);
    if (perto > 0 !== frente) continue;
    const s = (0.82 + perto * 0.24) * abre * pula * tam;
    g.save();
    g.translate(x + Math.cos(a) * 42 * tam * abre, y - 8 * tam + perto * 13 * tam + Math.sin(t / 120 + i * 2) * 2.5);
    g.scale(Math.cos(a + Math.PI / 2) < 0 ? s : -s, s);
    if (i % 2) estrelaCheia(g, 0, 0, 9, "#ffd34d", t / 400 + i);
    else SONHO[id](g, t + i * 90);
    g.restore();
  }
}

/** Galo na testa, com esparadrapo. */
export function galo(g: G, x: number, y: number, t: number, virado: boolean, tam = 1): void {
  const k = Math.max(0, t - DERROTA.cai) / 340;
  if (k <= 0) return;
  const cresce = k >= 1 ? 1 + Math.sin(t / 170) * 0.05 : 1 - Math.cos(k * Math.PI * 2.5) * (1 - k);
  g.save();
  g.translate(x + (virado ? -7 : 7) * tam, y + 3 * tam);
  g.scale(tam, tam * Math.max(0.05, cresce));
  g.beginPath();
  g.moveTo(-9, 2);
  g.bezierCurveTo(-10, -20, 10, -20, 9, 2);
  g.closePath();
  const cor = g.createLinearGradient(0, -16, 0, 2);
  cor.addColorStop(0, "#ff6d5e");
  cor.addColorStop(1, "#f2b08d");
  g.fillStyle = cor;
  g.fill();
  traco(g, 2.2);
  for (const giro of [0.6, -0.6]) {
    g.save();
    g.translate(0, -7);
    g.rotate(giro);
    g.beginPath();
    g.roundRect(-7, -2.2, 14, 4.4, 2);
    g.fillStyle = "#ffe6bd";
    g.fill();
    traco(g, 1.2);
    g.restore();
  }
  g.restore();
}

/** Bandeirinha branca, do lado das costas. */
export function bandeirinha(g: G, x: number, y: number, t: number, virado: boolean, tam = 1): void {
  const sobe = Math.min(1, Math.max(0, (t - 1_050) / 260));
  if (!sobe) return;
  const lado = virado ? 1 : -1;
  const onda = (i: number) => Math.sin(t / 90 - i * 0.9) * i * 0.7;
  g.save();
  g.translate(x + 36 * lado * tam, y);
  g.scale(lado * tam, tam);
  g.rotate(Math.sin(t / 150) * 0.22 + 0.12);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -52 * sobe);
  traco(g, 6);
  g.strokeStyle = "#b9803f";
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  g.moveTo(0, -52 * sobe);
  for (let i = 1; i <= 6; i++) g.lineTo(i * 5, -52 * sobe + onda(i));
  for (let i = 6; i >= 0; i--) g.lineTo(i * 5, -32 * sobe + onda(i));
  g.closePath();
  g.fillStyle = "#fffdf4";
  g.fill();
  traco(g, 2.2);
  g.restore();
}

/** Nuvem de poeira que leva o herói embora. */
export function nuvemDeSaida(g: G, x: number, y: number, t: number, tam = 1): void {
  const p = (t - DERROTA.some) / (DERROTA.fim - DERROTA.some);
  if (p <= 0 || p >= 1) return;
  g.save();
  g.globalAlpha *= 1 - p * p;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const r = (14 + 34 * Math.sqrt(p)) * tam;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r, y - 34 * tam + Math.sin(a) * r * 0.75, (17 - p * 8) * tam, (15 - p * 8) * tam, 0, 0, Math.PI * 2);
    g.fillStyle = i % 2 ? "#fff8e6" : "#e9dcc0";
    g.fill();
    g.strokeStyle = "#2a180d66";
    g.lineWidth = 2;
    g.stroke();
  }
  g.restore();
}
