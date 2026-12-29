/**
 * O campo da luta: onde fica cada casa e o cenário de cada terreno. O cenário é pintado uma vez só, numa imagem.
 * Fazenda no campo aberto, mata fechada na floresta, serra com paliçada no forte e pradaria dourada na terra do mel.
 */
import { casaDoJogador, CASAS, colunaDe, linhaDe, TODAS_AS_CASAS, type TerraDeLuta } from "../core/tabuleiro";
import type { Terreno } from "../core/tropa";
import {
  barrilzinho, carvalho, cerca, estradas, feno, florzinha, mata, moitaRica, nuvemRica, pinceladas, pinheiro, ripa, rocha, serra, sombra, sorteio,
  tintas, tufo, type Tintas,
} from "./pintura";
import { imagemDoPredio, PROPORCAO } from "./predios";
import type { Ponto } from "./vista";

type G = CanvasRenderingContext2D;

/** Tamanho do cenário, em unidades. A cena inteira é desenhada nesta medida e reduzida para a tela. */
export const CENARIO = { largura: 1_272, altura: 764 } as const;
const { largura: W, altura: H } = CENARIO;
export const RAIO = 60;
/** Achata as casas, como se o campo fosse visto um pouco de cima. */
const ACHATA = 0.8;
const MEIA_CASA = (RAIO * Math.sqrt(3)) / 2;
const ESQUERDA = 38;
const TOPO = 166;
/** Quanto o morro sobe. */
const MORRO = 30;
const HORIZONTE = 82;

const noChao = (casa: number): Ponto => ({
  x: ESQUERDA + MEIA_CASA + colunaDe(casa) * MEIA_CASA * 2 + (linhaDe(casa) & 1 ? MEIA_CASA : 0),
  y: TOPO + linhaDe(casa) * RAIO * 1.5 * ACHATA,
});

/** Centro de cada casa, calculado uma vez só: `centroDaCasa` roda a cada quadro (caminho, setas, enfeites). */
const CENTROS: readonly Ponto[] = TODAS_AS_CASAS.map((casa) => noChao(casa));
const CENTROS_NO_MORRO: readonly Ponto[] = CENTROS.map((p) => ({ x: p.x, y: p.y - MORRO }));

/** Meio da casa, já em cima do morro quando é morro. Devolve o ponto guardado: quem chama só lê x/y, nunca muda o ponto. */
export function centroDaCasa(terra: Pick<TerraDeLuta, "morro">, casa: number): Ponto {
  const base = CENTROS[casa] ?? noChao(casa);
  return terra.morro.includes(casa) ? (CENTROS_NO_MORRO[casa] ?? { x: base.x, y: base.y - MORRO }) : base;
}

/** Casa embaixo de um ponto do cenário, ou null fora do campo. */
export function casaNoPonto(p: Ponto, terra: Pick<TerraDeLuta, "morro"> = { morro: [] }): number | null {
  let melhor: number | null = null;
  let menor = RAIO * 0.9;
  for (let casa = 0; casa < CASAS; casa++) {
    const c = centroDaCasa(terra, casa);
    const d = Math.hypot(p.x - c.x, (p.y - c.y) / ACHATA);
    if (d < menor) {
      menor = d;
      melhor = casa;
    }
  }
  return melhor;
}

/** Seno/cosseno dos 6 vértices, uma vez só: o hexágono é pintado a cada quadro nas casas destacadas. */
const VERTICES_DO_HEXAGONO: readonly (readonly [number, number])[] = Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 3) * i + Math.PI / 6;
  return [Math.cos(a), Math.sin(a)] as const;
});

export function hexagono(g: G, x: number, y: number, raio = RAIO - 2): void {
  g.beginPath();
  for (const [cosseno, seno] of VERTICES_DO_HEXAGONO) g.lineTo(x + cosseno * raio, y + seno * raio * ACHATA);
  g.closePath();
}

// ── Um clima para cada terreno ──

interface Clima {
  tinta: Tintas;
  topo: readonly string[];
  morro: readonly string[];
  fresta: string;
  barro: readonly [string, string];
  luz: readonly [string, string];
  /** Poeirinha de luz que passeia pelo campo. */
  po: string;
  serra: number;
}

const DIA = tintas(false);
const tom = (t: Partial<Record<keyof Tintas, readonly string[]>>) => ({ ...DIA, ...t }) as Tintas;

const CLIMAS: Record<Terreno, Clima> = {
  campo: {
    tinta: DIA, topo: ["#8cc04a", "#a3d25c", "#76ad3e", "#b8df70"], morro: ["#a9c86a", "#c0d983", "#93b556"], fresta: "#2c4a1838",
    barro: ["#7a4b26", "#a46c3a"], luz: ["#fff2b03d", "#17305022"], po: "#ffffff", serra: 48,
  },
  floresta: {
    tinta: tom({
      ceu: ["#7fa7a8", "#b9cdb9", "#e9e3b8"], serra: ["#93ad9e", "#7b988b", "#c5d4c4"], longe: ["#6f9069", "#5d7d58"],
      grama: ["#6c9150", "#7fa45a", "#587b44", "#93b566", "#48693a"], folha: ["#3b6340", "#527c47", "#789c56", "#274530"],
    }),
    topo: ["#7d9e55", "#8fb163", "#6b8b49", "#a3c074"], morro: ["#a3a88d", "#b9bda3", "#8a9078"], fresta: "#1f361c45",
    barro: ["#4c3b28", "#6f5637"], luz: ["#f3f0b52a", "#0d2a2a4a"], po: "#e7ffae", serra: 40,
  },
  forte: {
    tinta: tom({
      ceu: ["#e08a58", "#f3b778", "#fde6b3"], serra: ["#a98a9c", "#8d7288", "#fbeee6"], longe: ["#a18a5c", "#8c7a4c"],
      grama: ["#b3a658", "#c6b866", "#98904a", "#d8cb7e", "#7d773e"], folha: ["#8c5a26", "#b9772c", "#dc9d40", "#653f1f"],
    }),
    topo: ["#b9ab5c", "#ccbd6c", "#a29750", "#ddd084"], morro: ["#c9b894", "#dccba8", "#b09f7c"], fresta: "#4a351d45",
    barro: ["#6a4630", "#94694a"], luz: ["#ffd48a4a", "#3a1a4a3a"], po: "#ffcf7a", serra: 76,
  },
  mel: {
    tinta: tom({
      ceu: ["#5fb4dc", "#b5dfe0", "#fff0bd"], longe: ["#a9b45e", "#93a24e"],
      grama: ["#b7bf4c", "#ccd05c", "#9ca83f", "#e2dd77", "#7f8c34"], folha: ["#6f8a2c", "#94a83a", "#c4c852", "#4d6322"],
    }),
    topo: ["#c3c653", "#d6d565", "#aab246", "#e8e283"], morro: ["#dcc877", "#eadb95", "#c4af60"], fresta: "#5a4a1838",
    barro: ["#8a5522", "#b97c35"], luz: ["#ffe58a4f", "#5a3a0a22"], po: "#ffe27a", serra: 34,
  },
};
export const climaDe = (terreno: Terreno): Clima => CLIMAS[terreno];

function juncos(g: G, x: number, y: number, semente: number): void {
  const r = sorteio(semente);
  g.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const dx = (i - 2.5) * 5;
    const alto = 22 + r() * 16;
    g.strokeStyle = i % 2 ? "#4d7038" : "#6f9148";
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(x + dx, y);
    g.quadraticCurveTo(x + dx, y - alto * 0.6, x + dx * 1.7, y - alto);
    g.stroke();
    if (i % 2 === 0) continue;
    g.strokeStyle = "#5e3a1c";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x + dx * 1.7, y - alto);
    g.lineTo(x + dx * 1.75, y - alto - 8);
    g.stroke();
  }
}

function poca(g: G, x: number, y: number, rx: number, ry: number, semente: number, cores: readonly [string, string] = ["#5c8582", "#a9cdbb"]): void {
  const forma = (mais: number) => {
    g.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const k = 1 + Math.sin(a * 3 + semente) * 0.09 + Math.sin(a * 5 + semente * 2) * 0.05;
      g.lineTo(x + Math.cos(a) * (rx * k + mais), y + Math.sin(a) * (ry * k + mais * 0.7));
    }
    g.closePath();
  };
  forma(5);
  g.fillStyle = "#4a3a2488";
  g.fill();
  forma(0);
  const agua = g.createLinearGradient(0, y - ry, 0, y + ry);
  agua.addColorStop(0, cores[0]);
  agua.addColorStop(1, cores[1]);
  g.fillStyle = agua;
  g.fill();
  g.strokeStyle = "#ffffff70";
  g.lineWidth = 2;
  for (const [a, b, l] of [[-0.4, -0.25, 0.5], [0.1, 0.3, 0.35]] as const) {
    g.beginPath();
    g.moveTo(x + rx * a, y + ry * b);
    g.lineTo(x + rx * (a + l), y + ry * b);
    g.stroke();
  }
}

/** Colmeia de palha, com a portinha. */
function colmeia(g: G, x: number, y: number, s: number): void {
  sombra(g, x, y, 24 * s, 7 * s);
  g.strokeStyle = "#2a180d";
  g.lineWidth = 2;
  for (const [i, r] of [22, 20, 16, 10].entries()) {
    g.beginPath();
    g.roundRect(x - r * s, y - (i + 1) * 11 * s, r * 2 * s, 12 * s, 6 * s);
    g.fillStyle = i % 2 ? "#f0c04a" : "#dda234";
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.arc(x, y - 5 * s, 5 * s, Math.PI, 0);
  g.fillStyle = "#3a2010";
  g.fill();
}

/**
 * Sombra de tamanho/alfa fixos (peão, pote, paliçada, bandeira): igual à de `sombra` de pintura.ts,
 * mas o gradiente radial é criado uma vez por contexto em vez de a cada quadro.
 * O gradiente vale no espaço de quem pinta, então reusar o objeto sob outra translação dá o mesmo desenho.
 */
const sombrasFixas = new WeakMap<G, Array<{ rx: number; alfa: number; gradiente: CanvasGradient }>>();
function sombraFixa(g: G, x: number, y: number, rx: number, ry: number, alfa: number): void {
  let lista = sombrasFixas.get(g);
  if (!lista) sombrasFixas.set(g, (lista = []));
  let entrada: (typeof lista)[number] | undefined;
  for (const s of lista) if (s.rx === rx && s.alfa === alfa) { entrada = s; break; }
  if (!entrada) {
    const d = g.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    d.addColorStop(0, `rgba(35,20,30,${alfa})`);
    d.addColorStop(0.65, `rgba(35,20,30,${alfa * 0.75})`);
    d.addColorStop(1, "rgba(35,20,30,0)");
    entrada = { rx, alfa, gradiente: d };
    lista.push(entrada);
  }
  g.save();
  g.translate(x + rx * 0.16, y);
  g.scale(1, ry / rx);
  g.fillStyle = entrada.gradiente;
  g.beginPath();
  g.arc(0, 0, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Gradiente de cada mourão da paliçada, pela posição dele: as pedras do forte não mudam de lugar. */
const gradientesDaPalicada = new WeakMap<G, Map<number, CanvasGradient>>();

/** Trecho de paliçada: o muro do forte. */
export function palicada(g: G, x: number, y: number): void {
  sombraFixa(g, x, y + 20, 50, 13, 0.4);
  let porPx = gradientesDaPalicada.get(g);
  if (!porPx) gradientesDaPalicada.set(g, (porPx = new Map()));
  for (let i = 0; i < 5; i++) {
    const px = x - 40 + i * 20;
    const alto = 74 + (i % 2) * 8;
    const pe = y + 22 - Math.abs(i - 2) * 3;
    g.beginPath();
    g.moveTo(px - 10, pe);
    g.lineTo(px - 10, pe - alto + 13);
    g.lineTo(px, pe - alto);
    g.lineTo(px + 10, pe - alto + 13);
    g.lineTo(px + 10, pe);
    g.closePath();
    let cor = porPx.get(px);
    if (!cor) {
      cor = g.createLinearGradient(px - 10, 0, px + 10, 0);
      cor.addColorStop(0, "#c08a4c");
      cor.addColorStop(1, "#7d5029");
      porPx.set(px, cor);
    }
    g.fillStyle = cor;
    g.fill();
    g.strokeStyle = "#2a180d";
    g.lineWidth = 3;
    g.lineJoin = "round";
    g.stroke();
  }
  ripa(g, x - 48, y - 6, x + 48, y - 10, 7);
}

const EM_VOLTA = 60;

/** O que cresce na beira do campo, conforme o terreno. */
function beira(g: G, terreno: Terreno, i: number, x: number, y: number, s: number, c: Tintas): void {
  if (terreno === "floresta") (i % 3 === 0 ? juncos(g, x, y, i) : (i % 3 === 1 ? pinheiro : carvalho)(g, x, y, 0.95 * s, c, i));
  else if (terreno === "forte") (i % 2 ? rocha(g, x, y, 1.9 * s, c, i) : pinheiro(g, x, y, s, c, i));
  else if (terreno === "mel") (i % 3 === 1 ? colmeia(g, x, y, 0.9 * s) : carvalho(g, x, y, 0.85 * s, c, i));
  else (i % 2 ? carvalho : pinheiro)(g, x, y, 0.9 * s, c, i);
}

function longe(g: G, terreno: Terreno, clima: Clima, semente: number): void {
  const c = clima.tinta;
  const ceu = g.createLinearGradient(0, 0, 0, HORIZONTE + 10);
  c.ceu.forEach((cor, i) => ceu.addColorStop(i / 2, cor));
  g.fillStyle = ceu;
  g.fillRect(0, 0, W, HORIZONTE + 12);
  const sol = g.createRadialGradient(W * 0.8, 26, 4, W * 0.8, 26, 230);
  sol.addColorStop(0, "#fff7d2");
  sol.addColorStop(0.12, "#fff2b8cc");
  sol.addColorStop(1, "#fff2b800");
  g.fillStyle = sol;
  g.fillRect(0, 0, W, HORIZONTE + 12);
  nuvemRica(g, 150 + (semente % 90), 26, 0.7, c, 0.85);
  nuvemRica(g, 520 + (semente % 60), 18, 0.5, c, 0.7);
  nuvemRica(g, 840, 30, 0.6, c, 0.7);
  serra(g, W, HORIZONTE + 4, clima.serra, c, 3 + (semente % 7));
  mata(g, W, HORIZONTE + 8, terreno === "floresta" ? 34 : 22, c, 5 + (semente % 5), 1.25);
  const chao = g.createLinearGradient(0, HORIZONTE, 0, H);
  chao.addColorStop(0, c.grama[1]);
  chao.addColorStop(0.35, c.grama[0]);
  chao.addColorStop(1, c.grama[2]);
  g.fillStyle = chao;
  g.fillRect(0, HORIZONTE + 4, W, H);
  pinceladas(g, 0, HORIZONTE + 6, W, H - HORIZONTE, 1_500, c.grama, 13, 8 + (semente % 9), 0.34);
  estradas(g, [
    { largura: 34, pontos: [[-30, 470], [60, 440], [160, 410], [300, 400]] },
    { largura: 34, pontos: [[W + 30, 340], [W - 60, 366], [W - 160, 385], [W - 300, 400]] },
  ], c);
}

/** `x` só nos enfeites do campo de luta, para a cena pular o que está fora da parte visível. */
interface Enfeite { y: number; x?: number; pintar(): void }

function enfeitesDaBeira(g: G, terreno: Terreno, c: Tintas, semente: number): Enfeite[] {
  const r = sorteio(40 + semente);
  const lista: Enfeite[] = [];
  const por = (y: number, pintar: () => void) => lista.push({ y, pintar });
  for (let i = 0; i < 34; i++) {
    const x = i * 38 + r() * 20 - 10;
    const y = HORIZONTE + 14 + r() * 12;
    const s = 0.52 + r() * 0.2;
    por(y, () => (terreno === "forte" && i % 3 === 0 ? rocha(g, x, y, 1.1, c, i) : (i % 4 ? pinheiro : carvalho)(g, x, y, s, c, i, 1.4)));
  }
  for (let i = 0; i < 29; i++) {
    const x = i * 45 + r() * 24;
    const y = H - 20 + r() * 26;
    por(y, () => {
      if (i % 3 === 0) moitaRica(g, x, y, 1, c, i);
      else if (terreno === "floresta") juncos(g, x, y, i);
      else if (terreno === "forte" && i % 2) rocha(g, x, y, 1.6, c, i);
      else {
        tufo(g, x, y, 2, c, i);
        florzinha(g, x + 14, y, terreno === "mel" ? 2.6 : 1.8, c.flor[i % c.flor.length]!);
      }
    });
  }
  for (let i = 0; i < 9; i++) for (const lado of [0, 1]) {
    const y = 150 + i * 62 + r() * 18;
    const x = lado ? W - 6 - r() * 16 : 6 + r() * 16;
    if (Math.abs(y - (lado ? 356 : 448)) < 36) continue; // ali passa a estrada
    por(y, () => beira(g, terreno, i + lado, x, y, 1, c));
  }
  if (terreno === "campo") {
    for (const [predio, nivel, x, y, alto] of [["farm", 2, 92, 134, 84], ["housing", 2, W - 110, 128, 70]] as const) {
      por(y, () => {
        sombra(g, x, y - 3, alto * 0.5, alto * 0.11);
        const im = imagemDoPredio(predio, nivel);
        if (im) g.drawImage(im, x - (alto * PROPORCAO) / 2, y - alto, alto * PROPORCAO, alto);
      });
    }
    por(136, () => feno(g, 180, 134, 1));
    por(128, () => cerca(g, 214, 126, 420, 122, 0.9));
  }
  if (terreno === "floresta") {
    for (const [x, y, rx, ry, n] of [[130, 122, 78, 13, 2], [980, 116, 96, 11, 5], [130, 712, 92, 17, 3], [860, 716, 150, 16, 8]] as const) poca(g, x, y, rx, ry, n);
    for (const [x, y] of [[60, 128], [196, 130], [898, 124], [1_070, 122], [40, 712], [220, 718], [720, 722], [1_010, 720]] as const) por(y, () => juncos(g, x, y, x));
  }
  if (terreno === "forte") {
    for (const [x, y, s] of [[70, 138, 2.6], [W - 70, 134, 3], [250, 116, 1.6]] as const) por(y, () => rocha(g, x, y, s, c, x));
    for (const x of [760, 852, 944, 1_036]) por(124, () => palicada(g, x, 102));
  }
  if (terreno === "mel") {
    for (const [x, y, s] of [[90, 132, 1], [150, 124, 0.8], [1_060, 126, 0.9], [1_130, 134, 1.1], [420, 120, 0.7]] as const) por(y, () => colmeia(g, x, y, s));
    por(126, () => { barrilzinho(g, 210, 126, 1.2); barrilzinho(g, 236, 130, 1.1); });
  }
  return lista.sort((a, b) => a.y - b.y);
}

function pintarMorro(g: G, casa: number, clima: Clima, densidade: number): void {
  const c = clima.tinta;
  const { x, y: base } = noChao(casa);
  const y = base - MORRO;
  const alto = MORRO + 4;
  g.save();
  g.filter = `blur(${5 * densidade}px)`;
  hexagono(g, x + 6, y + alto + 6, RAIO);
  g.fillStyle = "#00000066";
  g.fill();
  g.restore();
  for (let e = alto; e >= 0; e--) {
    hexagono(g, x, y + e, RAIO - 1 + e * 0.1);
    g.fillStyle = e > alto - 4 ? "#4a4036" : e > 6 ? (e % 9 < 2 ? c.pedra[2] : c.pedra[0]) : c.grama[4];
    g.fill();
  }
  const r = sorteio(casa + 60);
  g.strokeStyle = "#3b322a88";
  g.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const px = x - 44 + i * 12.5;
    const py = y + 48 - Math.abs(px - x) * 0.52;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + 3 - r() * 6, py + 12 + r() * 12);
    g.stroke();
  }
  hexagono(g, x, y, RAIO - 1);
  g.save();
  g.clip();
  g.fillStyle = clima.morro[0]!;
  g.fillRect(x - RAIO, y - RAIO, 2 * RAIO, 2 * RAIO);
  pinceladas(g, x - RAIO, y - RAIO, 2 * RAIO, 2 * RAIO, 40, clima.morro, 9, casa, 0.5);
  const luz = g.createLinearGradient(x - 40, y - 40, x + 40, y + 40);
  luz.addColorStop(0, "#ffffff50");
  luz.addColorStop(1, "#00000022");
  g.fillStyle = luz;
  g.fillRect(x - RAIO, y - RAIO, 2 * RAIO, 2 * RAIO);
  g.restore();
  hexagono(g, x, y, RAIO - 2);
  g.strokeStyle = "#ffffff80";
  g.lineWidth = 2;
  g.stroke();
  tufo(g, x - 32, y + 8, 1.2, c, casa);
  rocha(g, x + 34, y + 10, 0.55, c, casa, 1.2);
}

/** Um platô só, com barranco embaixo e o chão contínuo por cima. */
function plato(g: G, desce: number, raio: number): void {
  g.beginPath();
  for (const casa of TODAS_AS_CASAS) {
    const { x, y } = noChao(casa);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = x + Math.cos(a) * raio;
      const py = y + desce + Math.sin(a) * raio * ACHATA;
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.closePath();
  }
}

function pintarPlato(g: G, terra: TerraDeLuta, terreno: Terreno, clima: Clima, densidade: number, semente: number): void {
  const c = clima.tinta;
  g.save();
  g.filter = `blur(${9 * densidade}px)`;
  plato(g, 30, RAIO + 6);
  g.fillStyle = "#1d120a80";
  g.fill();
  g.restore();
  for (let d = 24; d >= 0; d--) {
    plato(g, d, RAIO + 5);
    g.fillStyle = d > 20 ? "#2e1b0e" : d > 12 ? clima.barro[0] : d > 4 ? clima.barro[1] : c.grama[4];
    g.fill();
  }
  plato(g, 0, RAIO + 2);
  g.save();
  g.clip();
  g.fillStyle = clima.topo[0]!;
  g.fillRect(0, 0, W, H);
  pinceladas(g, 0, 90, W, H - 160, 1_500, clima.topo, 12, 21 + (semente % 9), 0.42);
  // De um lado o bando, do outro eles.
  for (const [de, ate, cor, nosso] of [
    [ESQUERDA, ESQUERDA + MEIA_CASA * 6.4, "70,150,255", true], [W - ESQUERDA - MEIA_CASA * 6.4, W - ESQUERDA, "235,80,55", false],
  ] as const) {
    const z = g.createLinearGradient(de, 0, ate, 0);
    z.addColorStop(nosso ? 0 : 1, `rgba(${cor},.30)`);
    z.addColorStop(nosso ? 0.8 : 0.2, `rgba(${cor},.16)`);
    z.addColorStop(nosso ? 1 : 0, `rgba(${cor},0)`);
    g.fillStyle = z;
    g.fillRect(de, 0, ate - de, H);
  }
  // Lama e chão de mata se juntam com a casa vizinha.
  const lama = terreno === "mel" ? "#a8701f" : "#6d5236";
  for (const [casas, cor, alfa] of [[terra.lama, lama, 1], [terra.mata, c.folha[0], 0.55]] as const) {
    g.save();
    g.filter = `blur(${5 * densidade}px)`;
    g.fillStyle = cor;
    g.globalAlpha = alfa;
    for (const casa of casas) {
      const p = noChao(casa);
      hexagono(g, p.x, p.y, RAIO + 1);
      g.fill();
    }
    g.restore();
  }
  for (const casa of terra.lama) {
    const p = noChao(casa);
    const [manchas, agua] = terreno === "mel"
      ? [["#c98a2c", "#8d5a16", "#b87a24"], ["#e09a1e", "#ffd357"]] as const
      : [["#8b6b48", "#573f28", "#7a5c3c"], ["#5c8582", "#a9cdbb"]] as const;
    pinceladas(g, p.x - 46, p.y - 34, 92, 68, 22, manchas, 9, casa, 0.5);
    poca(g, p.x - 14, p.y - 12, 21, 8, casa, agua);
    poca(g, p.x + 18, p.y + 12, 17, 7, casa + 3, agua);
  }
  g.restore();
  const enfeitadas = new Set([...terra.lama, ...terra.pedra, ...terra.mata]);
  for (const casa of TODAS_AS_CASAS) {
    if (terra.morro.includes(casa)) continue;
    const { x, y } = noChao(casa);
    hexagono(g, x, y, RAIO - 3);
    g.strokeStyle = clima.fresta;
    g.lineWidth = 5;
    g.stroke();
    hexagono(g, x, y - 1, RAIO - 4);
    g.strokeStyle = casaDoJogador(terra, casa) ? "#d6e9ff8c" : "#ffffff4a";
    g.lineWidth = 1.8;
    g.stroke();
    if (enfeitadas.has(casa)) continue;
    const s = sorteio(casa * 9 + 1 + semente);
    for (let i = 0; i < 3; i++) {
      const px = x - 36 + s() * 72;
      const py = y - 20 + s() * 40;
      if (s() > 0.45) tufo(g, px, py, 1.1, c, casa);
      else if (terreno === "forte") rocha(g, px, py, 0.28, c, casa, 1);
      else florzinha(g, px, py, 1.15, c.flor[(casa + i) % c.flor.length]!);
    }
  }
  for (const casa of [...terra.morro].sort((a, b) => a - b)) pintarMorro(g, casa, clima, densidade);
}

/** Pinta o cenário inteiro numa imagem de `largura` pixels. */
export function pintarCampo(terra: TerraDeLuta, terreno: Terreno, largura: number): HTMLCanvasElement {
  const im = document.createElement("canvas");
  im.width = largura;
  im.height = Math.round((largura * H) / W);
  const g = im.getContext("2d")!;
  const densidade = largura / W;
  const clima = CLIMAS[terreno];
  // Cada terra tem o seu jeitinho, sempre o mesmo.
  const semente = [...terra.nome].reduce((s, l) => (s * 31 + l.charCodeAt(0)) % 997, 7);
  g.scale(densidade, densidade);
  g.lineJoin = "round";
  longe(g, terreno, clima, semente);
  const enfeites = enfeitesDaBeira(g, terreno, clima.tinta, semente);
  for (const e of enfeites) if (e.y < H - EM_VOLTA) e.pintar();
  pintarPlato(g, terra, terreno, clima, densidade, semente);
  for (const e of enfeites) if (e.y >= H - EM_VOLTA) e.pintar();
  const luz = g.createLinearGradient(0, 0, W, H);
  luz.addColorStop(0, clima.luz[0]);
  luz.addColorStop(0.5, "#ffffff00");
  luz.addColorStop(1, clima.luz[1]);
  g.fillStyle = luz;
  g.fillRect(0, 0, W, H);
  const canto = g.createRadialGradient(W / 2, H * 0.5, 400, W / 2, H * 0.5, 830);
  canto.addColorStop(0, "#00000000");
  canto.addColorStop(1, "#1a0c0470");
  g.fillStyle = canto;
  g.fillRect(0, 0, W, H);
  return im;
}

/** Pedra, mata e pote de mel ficam na mesma fila de profundidade dos bichos. `mel` = potes que ainda não comeram. */
export function enfeitesDoCampo(g: G, terra: TerraDeLuta, terreno: Terreno, mel: readonly number[]): Enfeite[] {
  const c = CLIMAS[terreno].tinta;
  const em = (casa: number) => centroDaCasa(terra, casa);
  return [
    ...terra.pedra.map((casa): Enfeite => {
      const { x, y } = em(casa);
      const muro = terreno === "forte";
      return {
        y: y + 4,
        x,
        pintar() {
          if (muro) return palicada(g, x, y);
          rocha(g, x - 10, y + 6, 3.4, c, casa);
          rocha(g, x + 24, y + 16, 1.7, c, casa + 1);
          rocha(g, x - 34, y + 18, 1.1, c, casa);
          tufo(g, x + 4, y + 22, 1.3, c, casa);
        },
      };
    }),
    ...terra.mata.map((casa): Enfeite => {
      const { x, y } = em(casa);
      return {
        y: y - 12,
        x,
        pintar() {
          pinheiro(g, x - 24, y - 20, 0.82, c, casa);
          carvalho(g, x + 12, y - 24, 0.78, c, casa);
          pinheiro(g, x + 38, y - 8, 0.8, c, casa + 1);
          pinheiro(g, x - 42, y - 4, 0.72, c, casa + 2);
        },
      };
    }),
    ...mel.map((casa): Enfeite => {
      const { x, y } = em(casa);
      return { y: y + 4, x, pintar: () => potao(g, x, y) };
    }),
  ];
}

function potao(g: G, x: number, y: number): void {
  sombraFixa(g, x, y + 8, 18, 6, 0.3);
  g.lineWidth = 3;
  g.strokeStyle = "#2a180d";
  g.beginPath();
  g.ellipse(x, y - 6, 17, 16, 0, 0, Math.PI * 2);
  g.fillStyle = "#c56a22";
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(x, y - 19, 12, 5, 0, 0, Math.PI * 2);
  g.fillStyle = "#ffc93d";
  g.fill();
  g.stroke();
  g.fillRect(x - 8, y - 18, 6, 13);
}

const LADOS_DA_BANDEIRA = [[20, 452, "#3f86df", 1], [W - 20, 356, "#d94a35", -1]] as const;
const TINTAS_DO_MASTRO = [["#2a180d", 7], ["#a8703a", 3.5]] as const;

/** Bandeira de cada lado, balançando. Com a vista recortada, pula a bandeira que está fora dela. */
export function bandeirasDosLados(g: G, t: number, visX0 = 0, visX1 = W): void {
  for (const [x, y, cor, d] of LADOS_DA_BANDEIRA) {
    if (x < visX0 - 60 || x > visX1 + 60) continue;
    sombraFixa(g, x, y, 14, 5, 0.3);
    g.lineCap = "round";
    for (const [tinta, l] of TINTAS_DO_MASTRO) {
      g.strokeStyle = tinta;
      g.lineWidth = l;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - 84);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x, y - 84);
    for (let i = 1; i <= 8; i++) g.lineTo(x + d * i * 5.5, y - 84 + Math.sin(t / 210 - i * 0.7) * i * 0.7);
    for (let i = 8; i >= 0; i--) g.lineTo(x + d * i * 5.5 - (i === 8 ? d * 9 : 0), y - 56 + Math.sin(t / 210 - i * 0.7) * i * 0.7);
    g.closePath();
    g.fillStyle = cor;
    g.fill();
    g.strokeStyle = "#2a180d";
    g.lineWidth = 2.5;
    g.stroke();
  }
}

/** Onde cada poeira começa e com que velocidade anda: o resto é o relógio do quadro. */
const POEIRA_DO_AR = Array.from({ length: 30 }, (_, i) => ({ x: i * 137, y: (i * 71) % (H - 170), v: 60 + (i % 5) * 14 }));

/** Sombra de nuvem e poeira de luz passeando por cima de tudo. Com a vista recortada, pula o que está fora dela. */
export function arDoCampo(g: G, terreno: Terreno, t: number, visX0 = 0, visX1 = W): void {
  g.save();
  let nuvem: CanvasGradient | null = null;
  for (let i = 0; i < 2; i++) {
    const x = ((t / 45 + i * 700) % 1_900) - 270;
    if (x < visX0 - 260 || x > visX1 + 260) continue;
    if (!nuvem) {
      nuvem = g.createRadialGradient(0, 0, 10, 0, 0, 150);
      nuvem.addColorStop(0, "#10203426");
      nuvem.addColorStop(1, "#10203400");
    }
    g.save();
    g.translate(x, 250 + i * 170);
    g.scale(1.5, 0.5);
    g.fillStyle = nuvem;
    g.fillRect(-150, -150, 300, 300);
    g.restore();
  }
  g.fillStyle = CLIMAS[terreno].po;
  const raioDaPoeira = terreno === "forte" ? 4 : 2.2;
  for (let i = 0; i < 30; i++) {
    const p = POEIRA_DO_AR[i]!;
    const x = (p.x + t / p.v) % W;
    if (x < visX0 - 8 || x > visX1 + 8) continue;
    const y = 110 + p.y + Math.sin(t / 900 + i) * 14;
    g.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t / 700 + i * 2));
    g.beginPath();
    g.ellipse(x, y, raioDaPoeira, 2.2, t / 600 + i, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Peão embaixo do pé: a cor diz de que lado ele está, e o anel dourado, quem é o capitão. */
export function peao(g: G, x: number, y: number, nosso: boolean, capitao: boolean, vez: number | null): void {
  sombraFixa(g, x + 6, y + 14, 56, 21, 0.5);
  g.lineWidth = 3;
  g.strokeStyle = "#2a180d";
  g.beginPath();
  g.ellipse(x, y + 9, 40, 17, 0, 0, Math.PI);
  g.lineTo(x - 40, y);
  g.ellipse(x, y, 40, 17, 0, Math.PI, 0, true);
  g.lineTo(x + 40, y + 9);
  g.fillStyle = nosso ? "#1f4f94" : "#8e2517";
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(x, y, 40, 17, 0, 0, Math.PI * 2);
  g.fillStyle = nosso ? "#4d93e8" : "#e05a45";
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(x, y, 31, 12, 0, 0, Math.PI * 2);
  g.strokeStyle = capitao ? "#ffd34d" : "#ffffff66";
  g.lineWidth = capitao ? 4 : 2;
  g.stroke();
  if (vez === null) return;
  g.beginPath();
  g.ellipse(x, y + 3, 48 + Math.sin(vez / 140) * 3, 22, 0, 0, Math.PI * 2);
  g.strokeStyle = "#fff3a0";
  g.lineWidth = 5;
  g.stroke();
}

