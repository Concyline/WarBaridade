/**
 * Cenário pintado: pinceladas, relevo, árvores, caminhos e objetos. Combina com o traço dos bichos:
 * contorno de tinta no que está perto, sem contorno no que está longe.
 *
 * Tudo aqui é caro e só deve rodar dentro de criarCache(), nunca a cada quadro.
 */
import { acaso, elipse } from "./desenho";
import { VISUAL } from "./visual";

type Ctx = CanvasRenderingContext2D;
type Ponto = readonly [number, number];
const T = VISUAL.tinta;

/** Cores do dia e da noite, em um lugar só. */
export const PALETA = {
  dia: {
    ceu: ["#3f9ad8", "#8fd0ee", "#fdebc0"], sol: "#fff4c2", nuvem: "#ffffff", nuvemSombra: "#c5dcec",
    serra: ["#a3bfd6", "#86a8c4", "#eef5fb"], longe: ["#8fb98f", "#7cab6c"],
    grama: ["#7fb347", "#93c552", "#6b9f3c", "#a8d25f", "#5c8f36"], folha: ["#3f7a35", "#5c9a40", "#82bd4e", "#295a2b"],
    terra: ["#d0a466", "#e2bd80", "#b98a4e", "#eed09a"], beira: "#8a6a34", flor: ["#fff6da", "#f7a1a8", "#ffd257", "#b9a2f0"],
    pedra: ["#a69c8a", "#cfc6b3", "#736a5b"], agua: ["#4f9fc4", "#7cc4dc"], luz: "#ffdf8f",
  },
  noite: {
    ceu: ["#121a3f", "#2c3769", "#6d5a8c"], sol: "#fdf6d4", nuvem: "#55608f", nuvemSombra: "#39426e",
    serra: ["#38446f", "#2d375f", "#8492bd"], longe: ["#2c4560", "#274455"],
    grama: ["#33604f", "#3d6e58", "#2a5145", "#4a7e62", "#234539"], folha: ["#1e4340", "#2b5a4d", "#3d755c", "#142f31"],
    terra: ["#6f6460", "#82756b", "#574e50", "#958879"], beira: "#3a3a44", flor: ["#c9cdf0", "#a58cc8", "#d8c987", "#8f9be0"],
    pedra: ["#6a6f80", "#8c93a6", "#474b5e"], agua: ["#2b4d7c", "#4a72a5"], luz: "#8fa8ff",
  },
} as const;
export type Tintas = (typeof PALETA)["dia" | "noite"];
export const tintas = (noite: boolean): Tintas => PALETA[noite ? "noite" : "dia"];

/** Sorteio em sequência a partir de uma semente. */
export function sorteio(semente: number): () => number {
  let i = semente * 1_009;
  return () => acaso(i++);
}

/** Pinceladas curtas e macias espalhadas numa área: tira a cara de cor chapada. */
export function pinceladas(
  g: Ctx, x: number, y: number, w: number, h: number, quantas: number, cores: readonly string[], tam: number, semente: number, alfa = 0.35,
): void {
  const r = sorteio(semente);
  g.save();
  for (let i = 0; i < quantas; i++) {
    const py = y + r() * h;
    // Mais perto (embaixo), pincelada maior: dá profundidade.
    const s = tam * (0.45 + 0.9 * ((py - y) / h)) * (0.6 + r() * 0.8);
    g.globalAlpha = alfa * (0.4 + r() * 0.6);
    g.fillStyle = cores[Math.floor(r() * cores.length)]!;
    g.beginPath();
    g.ellipse(x + r() * w, py, s * 2.6, s * 0.62, (r() - 0.5) * 0.35, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Tufo de capim de folhas curvas. */
export function tufo(g: Ctx, x: number, y: number, s: number, c: Tintas, semente = 0): void {
  const n = 5;
  g.save();
  g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const d = i - (n - 1) / 2;
    g.strokeStyle = i % 2 ? c.grama[3] : c.grama[4];
    g.lineWidth = 1.7 * s;
    g.beginPath();
    g.moveTo(x + d * 1.5 * s, y);
    g.quadraticCurveTo(x + d * 1.8 * s, y - 5 * s, x + d * (3.2 + acaso(semente + i)) * s, y - (7 + acaso(semente + i * 3) * 5) * s);
    g.stroke();
  }
  g.restore();
}

export function florzinha(g: Ctx, x: number, y: number, s: number, cor: string): void {
  g.strokeStyle = "#4c7d33";
  g.lineWidth = 1.2 * s;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - 5 * s);
  g.stroke();
  for (let i = 0; i < 5; i++) elipse(g, x + Math.cos(i * 1.257) * 1.9 * s, y - 6 * s + Math.sin(i * 1.257) * 1.7 * s, 1.5 * s, 1.4 * s, cor);
  elipse(g, x, y - 6 * s, 1.1 * s, 1.1 * s, "#f0a92e");
}

/** Sombra macia no chão, caindo para a direita. */
export function sombra(g: Ctx, x: number, y: number, rx: number, ry: number, alfa = 0.3): void {
  g.save();
  g.translate(x + rx * 0.16, y);
  g.scale(1, ry / rx);
  const d = g.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
  d.addColorStop(0, `rgba(35,20,30,${alfa})`);
  d.addColorStop(0.65, `rgba(35,20,30,${alfa * 0.75})`);
  d.addColorStop(1, "rgba(35,20,30,0)");
  g.fillStyle = d;
  g.beginPath();
  g.arc(0, 0, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Pinheiro com galhos em camadas. `traco` = 0 para os do fundo. */
export function pinheiro(g: Ctx, x: number, y: number, s: number, c: Tintas, semente = 0, traco = 1.6): void {
  if (traco) sombra(g, x, y, 19 * s, 5 * s);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = "round";
  g.strokeStyle = T;
  g.lineWidth = traco;
  g.fillStyle = "#6b4325";
  g.beginPath();
  g.rect(-3, -13, 6, 14);
  g.fill();
  if (traco) g.stroke();
  for (let k = 0; k < 4; k++) {
    const base = -8 - k * 12;
    const largo = 19 - k * 4.1;
    const alto = 21 - k * 1.4;
    const camada = () => {
      g.beginPath();
      g.moveTo(0, base - alto);
      const n = 4;
      for (let i = 1; i <= n; i++) g.quadraticCurveTo((largo * (i - 0.7)) / n, base - alto + (alto * (i - 0.2)) / n, (largo * i) / n + acaso(semente + k + i) * 1.5, base - alto + (alto * i) / n + 1.5);
      for (let i = 0; i <= 5; i++) g.lineTo(largo - (i * 2 + 1) * (largo / 6), base + (i % 2 ? 3.6 : -1.2));
      for (let i = n; i >= 1; i--) g.quadraticCurveTo((-largo * (i + 0.1)) / n, base - alto + (alto * (i - 0.4)) / n, (-largo * (i - 1)) / n, base - alto + (alto * (i - 1)) / n);
      g.closePath();
    };
    camada();
    g.fillStyle = c.folha[k > 1 ? 1 : 0];
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = c.folha[3];
    g.globalAlpha = 0.55;
    g.beginPath();
    g.moveTo(largo * 0.1, base - alto);
    g.lineTo(largo + 4, base - alto);
    g.lineTo(largo + 4, base + 6);
    g.lineTo(largo * 0.25, base + 6);
    g.fill();
    g.globalAlpha = 0.75;
    g.strokeStyle = c.folha[2];
    g.lineWidth = 1.9;
    g.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const u = 0.25 + i * 0.16;
      g.beginPath();
      g.moveTo(-largo * u * 0.8, base - alto * (1 - u));
      g.lineTo(-largo * u * 0.8 - 2.5, base - alto * (1 - u) + 4.5);
      g.stroke();
    }
    g.restore();
    if (traco) {
      camada();
      g.strokeStyle = T;
      g.lineWidth = traco;
      g.stroke();
    }
  }
  g.restore();
}

/** Copa em bolas: contorno por fora, sombra embaixo, luz em cima. Serve para árvore e moita. */
function copa(g: Ctx, bolas: ReadonlyArray<readonly [number, number, number]>, c: Tintas, semente: number, traco: number): void {
  const bola = ([x, y, r]: readonly [number, number, number], mais: number) => {
    g.beginPath();
    g.arc(x, y, r + mais, 0, Math.PI * 2);
    g.fill();
  };
  if (traco) {
    g.fillStyle = T;
    for (const b of bolas) bola(b, traco);
  }
  g.fillStyle = c.folha[0];
  for (const b of bolas) bola(b, 0);
  g.save();
  g.beginPath();
  for (const [x, y, r] of bolas) {
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, Math.PI * 2);
  }
  g.clip();
  g.fillStyle = c.folha[1];
  for (const [x, y, r] of bolas) bola([x - r * 0.16, y - r * 0.24, r * 0.82], 0);
  g.fillStyle = c.folha[2];
  const s = sorteio(semente + 77);
  for (const [x, y, r] of bolas) {
    for (let i = 0; i < 9; i++) {
      g.globalAlpha = 0.35 + s() * 0.5;
      g.beginPath();
      g.ellipse(x - r * 0.35 + (s() - 0.5) * r * 1.1, y - r * 0.42 + (s() - 0.5) * r * 0.9, r * 0.15, r * 0.09, s() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 0.5;
  g.fillStyle = c.folha[3];
  for (const [x, y, r] of bolas) {
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(x + r * 0.35 + (s() - 0.5) * r, y + r * 0.6 + (s() - 0.5) * r * 0.5, r * 0.17, r * 0.1, s() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

export function carvalho(g: Ctx, x: number, y: number, s: number, c: Tintas, semente = 0, traco = 1.6): void {
  if (traco) sombra(g, x, y, 24 * s, 6 * s);
  g.save();
  g.translate(x, y);
  g.scale(s * (semente % 2 ? -1 : 1), s);
  g.fillStyle = "#7a4d2a";
  g.strokeStyle = T;
  g.lineWidth = traco;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(-6, 1);
  g.quadraticCurveTo(-2.5, -5, -3.5, -24);
  g.lineTo(4, -24);
  g.quadraticCurveTo(3, -6, 7, 1);
  g.quadraticCurveTo(0, -2, -6, 1);
  g.fill();
  if (traco) g.stroke();
  copa(g, [[-13, -28, 11], [13, -27, 11], [-8, -41, 12], [9, -41, 11.5], [0, -33, 13]], c, semente, traco);
  g.restore();
}

export function moitaRica(g: Ctx, x: number, y: number, s: number, c: Tintas, semente = 0, traco = 1.6): void {
  if (traco) sombra(g, x, y + 1, 24 * s, 6 * s);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  copa(g, [[-13, -7, 9], [13, -7, 9], [-5, -13, 10], [7, -12, 9.5], [0, -6, 9]], c, semente, traco);
  if (semente % 3 === 0) for (const [bx, by] of [[-11, -9], [-3, -16], [5, -8], [13, -10]] as const) elipse(g, bx, by, 1.8, 1.8, "#d8443a");
  g.restore();
}

export function rocha(g: Ctx, x: number, y: number, s: number, c: Tintas, semente = 0, traco = 1.6): void {
  if (traco) sombra(g, x, y, 13 * s, 4 * s);
  g.save();
  g.translate(x, y);
  g.scale(s * (semente % 2 ? -1 : 1), s);
  const forma = () => {
    g.beginPath();
    for (const [px, py] of [[-11, 0], [-10, -6], [-5, -11], [3, -12], [9, -7], [12, 0], [4, 2], [-6, 2]] as const) g.lineTo(px, py);
    g.closePath();
  };
  forma();
  g.fillStyle = c.pedra[0];
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = c.pedra[1];
  g.beginPath();
  for (const [px, py] of [[-10, -6], [-5, -11], [3, -12], [1, -7], [-6, -4]] as const) g.lineTo(px, py);
  g.fill();
  g.fillStyle = c.pedra[2];
  g.beginPath();
  for (const [px, py] of [[9, -7], [12, 0], [4, 3], [2, -2]] as const) g.lineTo(px, py);
  g.fill();
  g.restore();
  if (traco) {
    forma();
    g.lineJoin = "round";
    g.strokeStyle = T;
    g.lineWidth = traco;
    g.stroke();
  }
  g.restore();
}

/** Linha curva que passa por todos os pontos. */
function curva(g: Ctx, pontos: readonly Ponto[]): void {
  g.beginPath();
  g.moveTo(pontos[0]![0], pontos[0]![1]);
  for (let i = 0; i < pontos.length - 1; i++) {
    const a = pontos[Math.max(0, i - 1)]!;
    const b = pontos[i]!;
    const c = pontos[i + 1]!;
    const d = pontos[Math.min(pontos.length - 1, i + 2)]!;
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
}

/** Estradinhas de terra. Recebe todas juntas para as emendas não aparecerem. */
export function estradas(g: Ctx, lista: ReadonlyArray<{ pontos: readonly Ponto[]; largura: number }>, c: Tintas): void {
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const [mais, cor, alfa] of [[9, c.grama[4], 0.35], [4, c.beira, 0.55], [0, c.terra[0], 1], [-7, c.terra[1], 0.75]] as const) {
    g.globalAlpha = alfa;
    g.strokeStyle = cor;
    for (const e of lista) {
      if (e.largura + mais <= 0) continue;
      g.lineWidth = e.largura + mais;
      curva(g, e.pontos);
      g.stroke();
    }
  }
  g.restore();
}

/** Clareira de terra batida com beirada irregular. */
export function clareira(g: Ctx, x: number, y: number, rx: number, ry: number, c: Tintas, semente: number): void {
  const forma = (mais: number) => {
    g.beginPath();
    const n = 56;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 1 + Math.sin(a * 3 + semente) * 0.035 + Math.sin(a * 7 + semente * 2) * 0.022 + (acaso(semente + (i % n)) - 0.5) * 0.035;
      g.lineTo(x + Math.cos(a) * (rx * k + mais), y + Math.sin(a) * (ry * k + mais * 0.8));
    }
    g.closePath();
  };
  g.save();
  for (const [mais, cor, alfa] of [[15, c.grama[4], 0.3], [6, c.beira, 0.6], [0, c.terra[0], 1]] as const) {
    g.globalAlpha = alfa;
    g.fillStyle = cor;
    forma(mais);
    g.fill();
  }
  g.globalAlpha = 1;
  forma(0);
  g.clip();
  const luz = g.createRadialGradient(x - rx * 0.2, y - ry * 0.3, 0, x, y, rx);
  luz.addColorStop(0, `${c.terra[3]}cc`);
  luz.addColorStop(1, `${c.terra[0]}00`);
  g.fillStyle = luz;
  g.fillRect(x - rx * 1.2, y - ry * 1.2, rx * 2.4, ry * 2.4);
  pinceladas(g, x - rx * 1.1, y - ry * 1.1, rx * 2.2, ry * 2.2, Math.round((rx * ry) / 260), c.terra, Math.max(4, rx * 0.022), semente + 5, 0.4);
  // Rastros e pedrinhas.
  const r = sorteio(semente + 900);
  for (let i = 0; i < 46; i++) {
    const px = x + (r() - 0.5) * rx * 1.9;
    const py = y + (r() - 0.5) * ry * 1.9;
    if (i % 3) elipse(g, px, py, 1 + r() * 2, 0.8 + r(), c.terra[2]);
    else {
      elipse(g, px + 1, py + 1, 3.4, 1.8, "#3b221433");
      elipse(g, px, py, 2.6, 1.9, c.pedra[1]);
    }
  }
  g.restore();
}

/** Ripa de madeira com contorno e brilho. */
export function ripa(g: Ctx, x1: number, y1: number, x2: number, y2: number, l: number, cor = "#a8703a"): void {
  g.lineCap = "round";
  for (const [k, tom] of [[l + 2.6, T], [l, cor], [l * 0.3, "#ffffff55"]] as const) {
    g.strokeStyle = tom;
    g.lineWidth = k;
    g.beginPath();
    const d = tom === "#ffffff55" ? -l * 0.22 : 0;
    g.moveTo(x1 + d, y1 + d);
    g.lineTo(x2 + d, y2 + d);
    g.stroke();
  }
}

/** Cerca torta de aldeia. */
export function cerca(g: Ctx, x1: number, y1: number, x2: number, y2: number, s: number): void {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.round(d / (17 * s)));
  const em = (i: number): Ponto => [x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n];
  for (const alto of [13, 6.5]) {
    for (let i = 0; i < n; i++) {
      const [ax, ay] = em(i);
      const [bx, by] = em(i + 1);
      ripa(g, ax - 2 * s, ay - (alto + acaso(i + alto) * 2 - 1) * s, bx + 2 * s, by - (alto + acaso(i * 3 + alto) * 2 - 1) * s, 2.6 * s, "#b9834a");
    }
  }
  for (let i = 0; i <= n; i++) {
    const [px, py] = em(i);
    elipse(g, px + 3 * s, py + 1, 6 * s, 2 * s, "#2314203a");
    ripa(g, px, py, px + (acaso(i + Math.round(x1)) - 0.5) * 3 * s, py - 18 * s, 4 * s, "#9a6434");
  }
}

export function poco(g: Ctx, x: number, y: number, s: number, c: Tintas): void {
  sombra(g, x, y, 22 * s, 7 * s);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = "round";
  g.strokeStyle = T;
  g.lineWidth = 1.6;
  g.fillStyle = c.pedra[0];
  g.beginPath();
  g.moveTo(-15, -12);
  g.lineTo(-14, -1);
  g.quadraticCurveTo(0, 6, 14, -1);
  g.lineTo(15, -12);
  g.closePath();
  g.fill();
  g.stroke();
  for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) {
    g.fillStyle = (i + j) % 2 ? c.pedra[1] : c.pedra[2];
    g.globalAlpha = 0.65;
    g.fillRect(-13 + i * 5.4 + j * 1.6, -9 + j * 5, 4.6, 4);
  }
  g.globalAlpha = 1;
  g.beginPath();
  g.ellipse(0, -12, 15, 4.6, 0, 0, Math.PI * 2);
  g.fillStyle = c.pedra[1];
  g.fill();
  g.stroke();
  elipse(g, 0, -11.6, 11, 3, "#1d3b52");
  ripa(g, -12, -12, -12, -34, 2.6);
  ripa(g, 12, -12, 12, -34, 2.6);
  ripa(g, -12, -26, 12, -26, 2);
  g.strokeStyle = T;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(2, -26);
  g.lineTo(2, -17);
  g.stroke();
  g.fillStyle = "#b9834a";
  g.fillRect(-1.5, -17, 7, 6);
  g.strokeRect(-1.5, -17, 7, 6);
  g.lineWidth = 1.6;
  g.fillStyle = "#c4442c";
  g.beginPath();
  for (const [px, py] of [[-19, -31], [0, -45], [19, -31], [16, -28], [0, -39], [-16, -28]] as const) g.lineTo(px, py);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

export function barrilzinho(g: Ctx, x: number, y: number, s: number): void {
  sombra(g, x, y, 10 * s, 3.4 * s);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.strokeStyle = T;
  g.lineWidth = 1.5;
  g.fillStyle = "#a86a34";
  g.beginPath();
  g.moveTo(-6, 0);
  g.quadraticCurveTo(-9, -8, -6, -15);
  g.lineTo(6, -15);
  g.quadraticCurveTo(9, -8, 6, 0);
  g.quadraticCurveTo(0, 2.5, -6, 0);
  g.fill();
  g.fillStyle = "#cf9556";
  g.fillRect(-4.6, -14, 3, 13);
  g.stroke();
  g.strokeStyle = "#565c66";
  g.lineWidth = 2;
  for (const y0 of [-4, -11]) {
    g.beginPath();
    g.moveTo(-7.4, y0);
    g.quadraticCurveTo(0, y0 + 2.4, 7.4, y0);
    g.stroke();
  }
  g.strokeStyle = T;
  g.lineWidth = 1.3;
  g.fillStyle = "#c98a4c";
  g.beginPath();
  g.ellipse(0, -15, 6, 2, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();
}

export function feno(g: Ctx, x: number, y: number, s: number): void {
  sombra(g, x, y, 17 * s, 5 * s);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(-15, 0);
  g.quadraticCurveTo(-16, -18, 0, -24);
  g.quadraticCurveTo(16, -18, 15, 0);
  g.quadraticCurveTo(0, 4, -15, 0);
  g.fillStyle = "#dba83f";
  g.fill();
  g.save();
  g.clip();
  g.lineCap = "round";
  for (let i = 0; i < 60; i++) {
    const px = (acaso(i) - 0.5) * 32;
    const py = -acaso(i + 70) * 24;
    g.strokeStyle = i % 3 ? "#f6cf6c" : "#a36f22";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + px * 0.12, py + 5);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = T;
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

/** Barraca de acampamento na cor do time. */
export function barraca(g: Ctx, x: number, y: number, s: number, cor: string, espelho = false): void {
  sombra(g, x, y, 36 * s, 9 * s);
  g.save();
  g.translate(x, y);
  g.scale(espelho ? -s : s, s);
  g.lineJoin = "round";
  const faces: Array<[ReadonlyArray<Ponto>, string, number]> = [
    [[[-4, -40], [30, -34], [38, -3], [12, 2]], cor, 0.28], [[[-4, -40], [12, 2], [-26, 0]], cor, 0], [[[-4, -30], [3, 1.6], [-13, 1]], "#2f1b16", 0],
  ];
  for (const [pontos, tom, escuro] of faces) {
    g.beginPath();
    for (const [px, py] of pontos) g.lineTo(px, py);
    g.closePath();
    g.fillStyle = tom;
    g.fill();
    if (escuro) {
      g.fillStyle = `rgba(30,12,30,${escuro})`;
      g.fill();
    }
    g.strokeStyle = T;
    g.lineWidth = 1.7;
    g.stroke();
  }
  g.fillStyle = "#fff3d6";
  for (const p of [[[4, -38.500], [11, -37.300], [21, .2], [12, 2]], [[-9, -30], [-6, -36], [-19, 0.200], [-26, 0]]] as const) {
    g.beginPath();
    for (const [px, py] of p) g.lineTo(px, py);
    g.closePath();
    g.globalAlpha = 0.75;
    g.fill();
  }
  g.globalAlpha = 1;
  ripa(g, -4, -40, -4, -50, 2);
  g.fillStyle = cor;
  g.strokeStyle = T;
  g.beginPath();
  g.moveTo(-3, -51);
  g.lineTo(11, -47);
  g.lineTo(-3, -43);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

/** Nuvem em bolas, com barriga sombreada. */
export function nuvemRica(g: Ctx, x: number, y: number, s: number, c: Tintas, alfa = 1): void {
  const bolas = [[-34, 0, 13], [-18, -8, 17], [2, -15, 21], [22, -7, 17], [38, 0, 12], [0, -2, 18]] as const;
  g.save();
  g.globalAlpha *= alfa;
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.rect(-70, -60, 140, 68);
  g.clip();
  g.fillStyle = c.nuvemSombra;
  for (const [bx, by, r] of bolas) elipse(g, bx, by, r, r, c.nuvemSombra);
  for (const [bx, by, r] of bolas) elipse(g, bx - r * 0.1, by - r * 0.2, r * 0.87, r * 0.84, c.nuvem);
  g.restore();
}

/** Serra ao longe, com neve no pico e lado de sombra. */
export function serra(g: Ctx, w: number, base: number, alto: number, c: Tintas, semente: number): void {
  const r = sorteio(semente);
  const passo = alto * 1.15;
  for (const camada of [1, 0]) {
    for (let x = -passo * (0.2 + camada * 0.5); x < w + passo; x += passo * (0.75 + r() * 0.5)) {
      const h = alto * (0.55 + r() * 0.55) * (camada ? 1 : 0.66);
      const l = h * (0.95 + r() * 0.35);
      const forma: Ponto[] = [[x - l, base], [x - l * 0.55, base - h * 0.42], [x - l * 0.4, base - h * 0.5], [x - l * 0.1, base - h * 0.93], [x, base - h], [x + l * 0.14, base - h * 0.84], [x + l * 0.42, base - h * 0.52], [x + l * 0.6, base - h * 0.4], [x + l, base]];
      g.beginPath();
      for (const [px, py] of forma) g.lineTo(px, py);
      g.closePath();
      const d = g.createLinearGradient(0, base - h, 0, base);
      d.addColorStop(0, c.serra[camada ? 0 : 1]);
      d.addColorStop(1, c.longe[0]);
      g.fillStyle = d;
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = "#22305a33";
      g.beginPath();
      for (const [px, py] of [[x, base - h], [x + l * 0.06, base - h * 0.7], [x - l * 0.04, base - h * 0.45], [x + l * 0.12, base], [x + l, base], [x + l, base - h]] as const) g.lineTo(px, py);
      g.fill();
      if (camada) {
        g.fillStyle = c.serra[2];
        g.beginPath();
        for (const [px, py] of [[x - l * 0.3, base - h * 0.66], [x - l * 0.16, base - h * 0.72], [x - l * 0.08, base - h * 0.6], [x + l * 0.02, base - h * 0.74], [x + l * 0.12, base - h * 0.63], [x + l * 0.3, base - h * 0.68], [x, base - h - 4]] as const) g.lineTo(px, py);
        g.fill();
      }
      g.restore();
    }
  }
}

/** Morro coberto de mata, sem contorno: está longe. */
export function mata(g: Ctx, w: number, base: number, alto: number, c: Tintas, semente: number, tam: number): void {
  const y = (x: number) => base - (Math.sin(x * 0.0075 + semente) * 0.5 + Math.sin(x * 0.019 + semente * 2) * 0.28 + 0.6) * alto;
  g.beginPath();
  g.moveTo(0, base + alto * 2);
  for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, y(x));
  g.lineTo(w, base + alto * 2);
  g.closePath();
  const d = g.createLinearGradient(0, base - alto, 0, base + alto);
  d.addColorStop(0, c.longe[1]);
  d.addColorStop(1, c.grama[0]);
  g.fillStyle = d;
  g.fill();
  const r = sorteio(semente + 400);
  for (let fila = 0; fila < 2; fila++) {
    for (let x = -10; x < w + 10; x += tam * (9 + r() * 9)) {
      if (Math.sin(x * 0.011 + semente * 3 + fila) < -0.35) continue; // clareiras: mata de verdade tem falha
      const s = tam * (0.55 + r() * 0.35);
      if (r() < 0.6) pinheiro(g, x, y(x) + fila * tam * 8 + 3, s, c, Math.round(x), 0.8);
      else carvalho(g, x, y(x) + fila * tam * 8 + 3, s * 0.8, c, Math.round(x), 0.8);
    }
  }
}

/** Escurece de leve os cantos e esquenta o centro. */
export function vinheta(g: Ctx, w: number, h: number, noite: boolean): void {
  const d = g.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.35, w / 2, h * 0.52, Math.hypot(w, h) * 0.58);
  d.addColorStop(0, noite ? "#8fa8ff14" : "#fff0b01c");
  d.addColorStop(1, noite ? "#0a0f2e8c" : "#3a1e0a57");
  g.fillStyle = d;
  g.fillRect(0, 0, w, h);
}
