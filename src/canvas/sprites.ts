/**
 * Desenho de todo mundo fora do tabuleiro: os seis heróis, por poses, e os bichos pintados (pintados.ts), por uma pintura só.
 *
 * COMO OS QUADROS FORAM RECORTADOS
 * As artes img/bicho-*-movimentos têm 1344 x 756: grade de 4 x 2, 8 poses, fundo creme. Só que as poses
 * passam da linha da grade (a lança do lobo entra no quadro vizinho), então cortar em 336 x 378 pica a
 * arte. O script tools/recortar-sprites.py separa cada bicho pelo contorno, apaga o fundo e grava:
 *   img/sprites/<especie>.webp   8 quadros, fundo transparente, ~200 KB
 *   sprites-data.ts              [x, y, largura, altura, apoioX, apoioY] de cada quadro
 *
 * Ordem na arte original, da esquerda para a direita e de cima para baixo:
 *   parado, correndo, golpe, golpe2 / defesa, poder, tonto, festa
 *
 * Trocou a arte? Rode o script. Quer só ajustar tamanho, imagem ou pose? Mexa em SPRITES, aqui.
 */
import type { SpeciesId } from "../core/game";
import { vilaoDoChefe } from "../core/viloes";
import { ePintado, PINTADOS, type PintadoId } from "./pintados";
import { SPRITES_DATA, type FolhaDados, type QuadroId } from "./sprites-data";
import { COR_ESPECIE, VISUAL } from "./visual";

export type { QuadroId } from "./sprites-data";

/** Todo mundo que tem desenho: os heróis, os vilões, os servos e os ajudantes. */
export type Figura = SpeciesId | PintadoId;

export interface SpriteConfig extends FolhaDados {
  url: string;
  /** Altura do bicho parado, em unidades do campo de batalha (900 x 520). */
  tamanho: number;
}

// O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui, por isso não há laço.
export const SPRITES: Record<Figura, SpriteConfig> = {
  galinha: { ...SPRITES_DATA.galinha, tamanho: 56, url: new URL("../../img/sprites/galinha.webp", import.meta.url).href },
  ovelha: { ...SPRITES_DATA.ovelha, tamanho: 62, url: new URL("../../img/sprites/ovelha.webp", import.meta.url).href },
  coruja: { ...SPRITES_DATA.coruja, tamanho: 60, url: new URL("../../img/sprites/coruja.webp", import.meta.url).href },
  javali: { ...SPRITES_DATA.javali, tamanho: 82, url: new URL("../../img/sprites/javali.webp", import.meta.url).href },
  lobo: { ...SPRITES_DATA.lobo, tamanho: 90, url: new URL("../../img/sprites/lobo.webp", import.meta.url).href },
  urso: { ...SPRITES_DATA.urso, tamanho: 106, url: new URL("../../img/sprites/urso.webp", import.meta.url).href },
  ...PINTADOS,
};

/** O desenho de um chefe rival: é o vilão que ele é na luta. */
export const figuraDoChefe = (ia: { id: string }): Figura => vilaoDoChefe(ia.id);

/** Tamanho da folha inteira, para mostrar um quadro só com CSS. Vem dos próprios quadros: a folha acaba no último. */
export function tamanhoDaFolha(id: Figura): { w: number; h: number } {
  return SPRITES[id].folha;
}

const imagens = new Map<Figura, HTMLImageElement>();
const cargas = new Map<Figura, Promise<void>>();

/**
 * Baixa as folhas uma vez só, bicho por bicho: quem já baixou ou está baixando não baixa de novo,
 * e pedir um subconjunto não impede pedir o resto depois. Sem argumento, baixa todos, como antes;
 * passando os ids, só aqueles — a cena pede só quem desenha. Se uma falhar, o bicho aparece como
 * uma bolinha com a inicial, e o próximo pedido tenta de novo.
 */
export function carregarSprites(quem?: Iterable<Figura>): Promise<void> {
  const ids = quem ? [...new Set(quem)] : (Object.keys(SPRITES) as Figura[]);
  return Promise.all(ids.map((id) => {
    const antes = cargas.get(id);
    if (antes) return antes;
    const im = new Image();
    im.src = SPRITES[id].url;
    const carga = im.decode().then(() => void imagens.set(id, im), () => {
      console.warn(`Sprite não carregou: ${id} (${SPRITES[id].url})`);
      cargas.delete(id); // o próximo pedido tenta de novo
    });
    cargas.set(id, carga);
    return carga;
  })).then(() => undefined);
}

// ── Cópias já reduzidas: desenhar 80 bichos reduzindo a arte grande a cada quadro pesa e serrilha ──

const copias = new Map<string, HTMLCanvasElement>();
const MAX_COPIAS = 320;

/** Silhueta branca do bicho, para o clarão de quem apanhou. Não usa ctx.filter: o Safari ignora. */
function silhueta(id: Figura, quadro: QuadroId, escala: number): HTMLCanvasElement | null {
  const chave = `branco|${id}|${quadro}|${escala.toFixed(3)}`;
  const pronta = copias.get(chave);
  if (pronta) return pronta;
  const fonte = reduzida(id, quadro, escala);
  if (!fonte) return null;
  const c = document.createElement("canvas");
  c.width = fonte.width;
  c.height = fonte.height;
  const g = c.getContext("2d")!;
  g.drawImage(fonte, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#fffdf0";
  g.fillRect(0, 0, c.width, c.height);
  copias.set(chave, c);
  return c;
}

function reduzida(id: Figura, quadro: QuadroId, escala: number): HTMLCanvasElement | null {
  const im = imagens.get(id);
  if (!im) return null;
  const chave = `${id}|${quadro}|${escala.toFixed(3)}`;
  const pronta = copias.get(chave);
  if (pronta) return pronta;
  const [sx, sy, sw, sh] = SPRITES[id].quadros[quadro];
  let fonte: CanvasImageSource = im;
  let [x, y, w, h] = [sx, sy, sw, sh] as [number, number, number, number];
  // Reduz pela metade até chegar perto: fica nítido também no Safari.
  for (;;) {
    const passo = Math.max(escala / (w / sw), 0.5);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * passo));
    c.height = Math.max(1, Math.round(h * passo));
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(fonte, x, y, w, h, 0, 0, c.width, c.height);
    if (passo > 0.5 || c.width <= sw * escala + 1) {
      if (copias.size >= MAX_COPIAS) copias.delete(copias.keys().next().value!);
      copias.set(chave, c);
      return c;
    }
    [fonte, x, y, w, h] = [c, 0, 0, c.width, c.height];
  }
}

export interface OpcoesDoBicho {
  /** Altura do bicho parado na tela, em pixels CSS. */
  altura: number;
  densidade: number;
  /** Olhando para a esquerda. */
  virado?: boolean;
  angulo?: number;
  esticaX?: number;
  esticaY?: number;
  alfa?: number;
  /** Quanto a cabeça vai para a frente, em alturas do bicho. */
  curva?: number;
  /** Abertura das pernas: 1 = como na arte, 0 = juntas. */
  pernas?: number;
  /** 0 a 1: clarão branco de quem apanhou. */
  clarao?: number;
}

/** Onde o corpo dobra, em alturas do bicho a partir do pé. As pernas, que estreitam, levam mais cortes. */
const CORTES_PERNAS = [0.1, 0.2, 0.32];
const CORTE_TRONCO = 0.62;
/** A pintura dobra mais, então leva mais cortes para a curva sair redonda. */
const CORTES_DA_PINTURA = [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.86];

/**
 * Pinta em poucos pedaços deitados, cada um inclinado para encostar no de cima: o corpo dobra em vez de virar tábua.
 * Cada `drawImage` custa caro com 90 bichos na tela, por isso são 2 pedaços parado e 5 andando.
 */
function pintarDobrado(
  ctx: CanvasRenderingContext2D, im: HTMLCanvasElement, px: number, py: number, w: number, h: number, altura: number, curva: number, pernas: number, pintura: boolean,
): void {
  const linhas = im.height;
  const linhaDe = (alto: number) => Math.min(linhas, Math.max(0, Math.round(((py - alto * altura) / h) * linhas)));
  const cortes = [linhas, ...(pintura ? CORTES_DA_PINTURA : pernas < 0.99 ? [...CORTES_PERNAS, CORTE_TRONCO] : [CORTE_TRONCO]).map(linhaDe), 0];
  const altoDe = (linha: number) => Math.max(0, py - (linha / linhas) * h) / altura; // 0 no pé, 1 na cabeça
  for (let i = 1; i < cortes.length; i++) {
    const baixo = cortes[i - 1]!;
    const cima = cortes[i]!;
    if (cima >= baixo) continue;
    const a0 = altoDe(baixo);
    const a1 = altoDe(cima);
    const perna = Math.max(0, 1 - (a0 + a1) / 2 / 0.38);
    const kx = 1 + (pernas - 1) * perna * perna;
    const d0 = curva * altura * a0 * a0;
    const d1 = curva * altura * a1 * a1;
    const y0 = -py + (cima / linhas) * h;
    const y1 = -py + (baixo / linhas) * h;
    const inclina = (d0 - d1) / (y1 - y0);
    const sh = Math.min(linhas - cima, baixo - cima + 1); // uma linha a mais, para não abrir fresta
    ctx.save();
    ctx.transform(1, 0, inclina, 1, d1 - inclina * y0, 0);
    ctx.drawImage(im, 0, cima, im.width, sh, -px * kx, y0, w * kx, (sh / linhas) * h);
    ctx.restore();
  }
}

/** Desenha com o pé em (x, y). */
export function desenharBicho(
  ctx: CanvasRenderingContext2D, id: Figura, quadro: QuadroId, x: number, y: number, o: OpcoesDoBicho,
): void {
  const cfg = SPRITES[id];
  // Degraus de tamanho: o zoom do mapa não cria uma cópia nova a cada pixel.
  const real = Math.max(8, Math.round((o.altura * o.densidade) / 4) * 4);
  const escala = Math.min(1, real / cfg.altura);
  const copia = reduzida(id, quadro, escala);
  ctx.save();
  ctx.translate(x, y);
  if (o.alfa !== undefined) ctx.globalAlpha *= o.alfa;
  if (o.angulo) {
    // Gira pela barriga, não pelo pé.
    ctx.translate(0, -o.altura * 0.45);
    ctx.rotate(o.angulo);
    ctx.translate(0, o.altura * 0.45);
  }
  ctx.scale((o.virado ? -1 : 1) * (o.esticaX ?? 1), o.esticaY ?? 1);
  if (copia) {
    const [, , w, h, px, py] = cfg.quadros[quadro];
    const e = o.altura / cfg.altura;
    const dobra = Math.abs(o.curva ?? 0) > 0.004 || (o.pernas ?? 1) < 0.99;
    const pintar = (im: HTMLCanvasElement) => {
      if (dobra) pintarDobrado(ctx, im, px * e, py * e, w * e, h * e, o.altura, o.curva ?? 0, o.pernas ?? 1, ePintado(id));
      else ctx.drawImage(im, -px * e, -py * e, w * e, h * e);
    };
    pintar(copia);
    if (o.clarao) {
      const branca = silhueta(id, quadro, escala);
      if (branca) {
        ctx.globalAlpha *= o.clarao;
        pintar(branca);
      }
    }
  } else {
    const r = o.altura * 0.4;
    ctx.fillStyle = ePintado(id) ? "#7a3f86" : COR_ESPECIE[id];
    ctx.strokeStyle = VISUAL.tinta;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.scale(o.virado ? -1 : 1, 1);
    ctx.fillStyle = VISUAL.tinta;
    ctx.font = `800 ${r}px ${VISUAL.fonte}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(id[0]!.toUpperCase(), 0, -r);
  }
  ctx.restore();
}
