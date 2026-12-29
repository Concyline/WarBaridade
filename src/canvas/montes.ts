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

interface DesenhoMontinho {
  nome: string;
  desenhar: (g: Ctx) => void;
  /** Caixa [esquerda, cima, direita, baixo] do desenho, já com folga para o traço. */
  caixa: readonly [number, number, number, number];
}

const FEIXE: DesenhoMontinho = { nome: "feixe", desenhar: feixe, caixa: [-11, -23, 11, 4] };
const DESENHOS: Partial<Record<BuildingId | "terra", DesenhoMontinho>> = {
  farm: FEIXE, terra: FEIXE,
  sawmill: { nome: "tora", desenhar: tora, caixa: [-18, -13, 13, 2] },
  mint: { nome: "saco", desenhar: saco, caixa: [-15, -22, 15, 4] },
  commandCenter: { nome: "caixote", desenhar: caixote, caixa: [-12, -17, 12, 2] },
};

/** Pinta a pilha na origem, em unidades dela (escala 1). Quem chama já fez translate/scale. */
function pintar(g: Ctx, item: DesenhoMontinho, quantos: number, semSombra: boolean): void {
  if (!semSombra) {
    g.fillStyle = "#2a180d3a";
    g.beginPath();
    g.ellipse(0, 1, quantos > 1 ? 24 : 14, 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (const [dx, dy] of PILHA[quantos - 1]!) {
    g.save();
    g.translate(dx, dy);
    g.lineWidth = CONTORNO;
    g.lineJoin = "round";
    g.strokeStyle = VISUAL.tinta;
    item.desenhar(g);
    g.restore();
  }
}

/**
 * Sprites fora de tela: redesenhar toras/feixes/sacos com traço a cada quadro para cada
 * prédio/terra é desperdício. Cada combinação vira UM canvas, pintado uma vez nas
 * coordenadas unitárias de hoje (com o mesmo CONTORNO), e depois só leva drawImage.
 * Chave: desenho × quantos (1–3) × semSombra × balde de escala. Fora da lista, o balde dobra.
 */
interface SpriteMontinho {
  tela: HTMLCanvasElement;
  esquerda: number;
  cima: number;
  largura: number;
  altura: number;
}

const sprites = new Map<string, SpriteMontinho>();
const MAX_SPRITES = 160;
/** Resolução (px de sprite por unidade da pilha) por faixa de escala usada na tela (~0.5–3, ×2 em retina). */
const ESCALAS_SPRITE: readonly number[] = [0.7, 1.1, 1.7, 2.6, 4, 6.1, 9.3];

function baldeDe(escalaEfetiva: number): number {
  for (const b of ESCALAS_SPRITE) if (escalaEfetiva <= b) return b;
  const maior = ESCALAS_SPRITE[ESCALAS_SPRITE.length - 1]!;
  return maior * 2 ** Math.ceil(Math.log2(escalaEfetiva / maior));
}

/** `x`, `y` = chão no meio da pilha. `quantos` vai de 1 a 3. */
export function montinho(g: Ctx, predio: BuildingId | "terra", x: number, y: number, s: number, quantos: number, semSombra = false): void {
  const item = DESENHOS[predio];
  if (!item) return;
  const q = Math.min(3, Math.max(1, Math.trunc(quantos) || 1));
  const desenharDireto = () => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    pintar(g, item, q, semSombra);
    g.restore();
  };
  // Sem tela fora de tela (teste/mock) ou escala esquisita: o desenho vetorial de sempre.
  if (!(s > 0) || typeof document === "undefined" || typeof document.createElement !== "function") {
    desenharDireto();
    return;
  }
  // Escala que a pilha ocupa de fato na tela: s × transform do pai (o palco já meteu a
  // densidade retina nele). Quantizada em meios para a tremida do quique da aldeia
  // (±9%) não ficar trocando de balde a cada quadro. O balde é >= essa escala, então o
  // drawImage só reduz a imagem: não amplia nem fica macio.
  let fatorPai = 1;
  if (typeof g.getTransform === "function") {
    try {
      const t = g.getTransform();
      fatorPai = Math.max(Math.hypot(t.a, t.b), Math.hypot(t.c, t.d));
    } catch { fatorPai = 1; }
  }
  if (!(fatorPai > 0) || !Number.isFinite(fatorPai)) fatorPai = 1;
  fatorPai = Math.max(1, Math.round(fatorPai * 2) / 2);
  const escalaSprite = baldeDe(s * fatorPai);

  const chave = `${item.nome}|${q}|${semSombra ? 1 : 0}|${escalaSprite.toFixed(2)}`;
  let sprite = sprites.get(chave);
  if (!sprite) {
    const itens = PILHA[q - 1]!;
    const [desE, desC, desD, desB] = item.caixa;
    let esq = Math.min(...itens.map(([dx]) => dx + desE));
    let dir = Math.max(...itens.map(([dx]) => dx + desD));
    let cima = Math.min(...itens.map(([, dy]) => dy + desC));
    let baixo = Math.max(...itens.map(([, dy]) => dy + desB));
    if (!semSombra) {
      const rx = q > 1 ? 24 : 14;
      esq = Math.min(esq, -rx); dir = Math.max(dir, rx);
      cima = Math.min(cima, -4); baixo = Math.max(baixo, 6);
    }
    const PAD = 2; // folga de unidade para o serrilhado da borda em qualquer balde
    esq -= PAD; cima -= PAD; dir += PAD; baixo += PAD;
    const tela = document.createElement("canvas");
    tela.width = Math.max(1, Math.ceil((dir - esq) * escalaSprite));
    tela.height = Math.max(1, Math.ceil((baixo - cima) * escalaSprite));
    const og = tela.getContext("2d");
    if (!og) {
      desenharDireto();
      return;
    }
    og.scale(escalaSprite, escalaSprite);
    og.translate(-esq, -cima);
    pintar(og, item, q, semSombra);
    sprite = { tela, esquerda: esq, cima, largura: dir - esq, altura: baixo - cima };
    if (sprites.size >= MAX_SPRITES) sprites.delete(sprites.keys().next().value!);
    sprites.set(chave, sprite);
  }
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.drawImage(sprite.tela, sprite.esquerda, sprite.cima, sprite.largura, sprite.altura);
  g.restore();
}
