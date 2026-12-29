/** Peças de cenário e enfeites que as três cenas dividem. Tudo em pixels CSS. */
import { VISUAL } from "./visual";

type Ctx = CanvasRenderingContext2D;
const VOLTA = Math.PI * 2;

/** Número fixo entre 0 e 1 para cada semente: o cenário não muda de lugar a cada quadro. */
export function acaso(n: number): number {
  const x = Math.imul((n + 1) ^ 0x9e3779b9, 0x85ebca6b);
  const y = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((y ^ (y >>> 16)) >>> 0) / 4_294_967_296;
}

export function elipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, cor: string | CanvasGradient): void {
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, VOLTA);
  ctx.fill();
}

export function moita(ctx: Ctx, x: number, y: number, s: number, noite: boolean): void {
  elipse(ctx, x, y + 2 * s, 22 * s, 6 * s, "#0003");
  const cor = noite ? "#28483c" : "#3f7038";
  for (const [dx, dy, r] of [[-12, -7, 11], [12, -7, 11], [0, -13, 13]] as const) elipse(ctx, x + dx * s, y + dy * s, r * s, r * s, cor);
  for (const [dx, dy] of [[-12, -12], [3, -20], [14, -11]] as const) elipse(ctx, x + dx * s, y + dy * s, 4 * s, 3 * s, noite ? "#36594a" : "#5b9148");
}

export function pedra(ctx: Ctx, x: number, y: number, s: number): void {
  elipse(ctx, x, y, 9 * s, 3 * s, "#0003");
  elipse(ctx, x, y - 3 * s, 8 * s, 5 * s, "#9b9283");
  elipse(ctx, x - 2 * s, y - 5 * s, 4 * s, 2 * s, "#c3bba9");
}

export function nuvem(ctx: Ctx, x: number, y: number, s: number, cor: string): void {
  ctx.fillStyle = cor;
  ctx.beginPath();
  for (const [dx, dy, rx, ry] of [[0, 0, 34, 12], [-14, -8, 15, 12], [9, -11, 18, 14]] as const) {
    ctx.moveTo(x + (dx + rx) * s, y + dy * s);
    ctx.ellipse(x + dx * s, y + dy * s, rx * s, ry * s, 0, 0, VOLTA);
  }
  ctx.fill();
}

export function estrela(ctx: Ctx, x: number, y: number, r: number, cor: string, giro = 0): void {
  ctx.fillStyle = cor;
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = Math.max(1, Math.min(2, r * 0.2));
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = giro + (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function barra(ctx: Ctx, x: number, y: number, largura: number, parte: number, cor: string, altura = 4): void {
  ctx.fillStyle = "#1c100a";
  ctx.fillRect(x - largura / 2 - 1, y - 1, largura + 2, altura + 2);
  ctx.fillStyle = cor;
  ctx.fillRect(x - largura / 2, y, largura * Math.min(1, Math.max(0, parte)), altura);
}

export function letreiro(ctx: Ctx, texto: string, x: number, y: number, tamanho: number, cor: string, titulo = true): void {
  ctx.font = titulo ? `${tamanho}px ${VISUAL.fonteTitulo}` : `800 ${tamanho}px ${VISUAL.fonte}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, tamanho * 0.24);
  ctx.strokeStyle = "#1c100a";
  ctx.strokeText(texto, x, y);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x, y);
}

/** Larguras já medidas: nomes de prédios/terras se repetem a cada quadro, e medir texto é caro. */
const largurasDeTexto = new Map<string, number>();
const MAX_LARGURAS = 200;

export function plaquinha(ctx: Ctx, texto: string, x: number, y: number, tamanho = 13): number {
  ctx.font = `800 ${tamanho}px ${VISUAL.fonte}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chave = `${tamanho}|${texto}`;
  // Com a fonte ainda carregando, a largura medida é a do substituto: não cacheia senão
  // a placa fica com a largura errada depois que a fonte chega.
  const carregandoFontes = typeof document !== "undefined" && document.fonts?.status === "loading";
  let largura = carregandoFontes ? undefined : largurasDeTexto.get(chave);
  if (largura === undefined) {
    largura = ctx.measureText(texto).width;
    if (!carregandoFontes) {
      if (largurasDeTexto.size >= MAX_LARGURAS) largurasDeTexto.clear();
      largurasDeTexto.set(chave, largura);
    }
  }
  const w = largura + 12;
  const h = tamanho + 6;
  ctx.fillStyle = "#3b2214e0";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = "#ffe9b0";
  ctx.fillText(texto, x, y + h / 2 + 0.5);
  return w;
}

export function poteDeMel(ctx: Ctx, x: number, y: number, s: number): void {
  elipse(ctx, x, y + s * 0.8, s, s * 0.3, "#0003");
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 2;
  ctx.fillStyle = "#f5a623";
  ctx.beginPath();
  ctx.ellipse(x, y, s, s * 0.9, 0, 0, VOLTA);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff0c0";
  ctx.beginPath();
  ctx.roundRect(x - s * 0.8, y - s, s * 1.6, s * 0.5, s * 0.15);
  ctx.fill();
  ctx.stroke();
  if (s < 11) return; // miudinho, a palavra vira borrão
  ctx.fillStyle = VISUAL.tinta;
  ctx.font = `800 ${Math.max(9, s * 0.62)}px ${VISUAL.fonte}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("MEL", x, y + s * 0.2);
}

export function bandeira(ctx: Ctx, x: number, y: number, s: number, cor: string, t: number): void {
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = Math.max(1.5, 2.4 * s);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 30 * s);
  ctx.stroke();
  const o = Math.sin(t / 260 + x) * 2.5 * s;
  ctx.fillStyle = cor;
  ctx.lineWidth = Math.max(1, 1.6 * s);
  ctx.beginPath();
  ctx.moveTo(x, y - 30 * s);
  ctx.quadraticCurveTo(x + 9 * s, y - 34 * s + o, x + 19 * s, y - 29 * s + o);
  ctx.lineTo(x + 19 * s, y - 16 * s + o);
  ctx.quadraticCurveTo(x + 9 * s, y - 21 * s + o, x, y - 16 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Guarda um desenho parado (fundo, cenário) e só refaz quando a chave muda. */
export function criarCache() {
  let chave = "";
  let tela: HTMLCanvasElement | null = null;
  return (ctx: Ctx, nova: string, largura: number, altura: number, densidade: number, pintar: (g: Ctx) => void): void => {
    const k = `${nova}|${largura}x${altura}@${densidade}`;
    if (!tela || k !== chave) {
      tela ??= document.createElement("canvas");
      tela.width = Math.max(1, Math.round(largura * densidade));
      tela.height = Math.max(1, Math.round(altura * densidade));
      const g = tela.getContext("2d")!;
      g.scale(densidade, densidade);
      pintar(g);
      chave = k;
    }
    ctx.drawImage(tela, 0, 0, largura, altura);
  };
}
