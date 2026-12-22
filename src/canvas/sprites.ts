/**
 * Sprites dos seis bichos.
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
import { SPECIES_IDS } from "../core/game";
import { SPRITES_DATA, type FolhaDados, type QuadroId } from "./sprites-data";
import { COR_ESPECIE, VISUAL } from "./visual";

export type { QuadroId } from "./sprites-data";

export interface SpriteConfig extends FolhaDados {
  url: string;
  /** Altura do bicho parado, em unidades do campo de batalha (900 x 520). */
  tamanho: number;
}

// O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui, por isso não há laço.
export const SPRITES: Record<SpeciesId, SpriteConfig> = {
  galinha: { ...SPRITES_DATA.galinha, tamanho: 56, url: new URL("../../img/sprites/galinha.webp", import.meta.url).href },
  ovelha: { ...SPRITES_DATA.ovelha, tamanho: 62, url: new URL("../../img/sprites/ovelha.webp", import.meta.url).href },
  coruja: { ...SPRITES_DATA.coruja, tamanho: 60, url: new URL("../../img/sprites/coruja.webp", import.meta.url).href },
  javali: { ...SPRITES_DATA.javali, tamanho: 82, url: new URL("../../img/sprites/javali.webp", import.meta.url).href },
  lobo: { ...SPRITES_DATA.lobo, tamanho: 90, url: new URL("../../img/sprites/lobo.webp", import.meta.url).href },
  urso: { ...SPRITES_DATA.urso, tamanho: 106, url: new URL("../../img/sprites/urso.webp", import.meta.url).href },
};

const imagens = new Map<SpeciesId, HTMLImageElement>();
let carga: Promise<void> | null = null;

/**
 * Baixa as seis folhas uma vez só. As cenas chamam sozinhas; chame antes para adiantar.
 * Se uma falhar, o bicho aparece como uma bolinha com a inicial, e o jogo continua.
 */
export function carregarSprites(): Promise<void> {
  carga ??= Promise.all(SPECIES_IDS.map(async (id) => {
    const im = new Image();
    im.src = SPRITES[id].url;
    try {
      await im.decode();
      imagens.set(id, im);
    } catch {
      console.warn(`Sprite não carregou: ${id} (${SPRITES[id].url})`);
      carga = null; // a próxima cena tenta de novo
    }
  })).then(() => undefined);
  return carga;
}

// ── Cópias já reduzidas: desenhar 80 bichos reduzindo a arte grande a cada quadro pesa e serrilha ──

const copias = new Map<string, HTMLCanvasElement>();
const MAX_COPIAS = 260;

function reduzida(id: SpeciesId, quadro: QuadroId, escala: number): HTMLCanvasElement | null {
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
}

/** Desenha com o pé em (x, y). */
export function desenharBicho(
  ctx: CanvasRenderingContext2D, id: SpeciesId, quadro: QuadroId, x: number, y: number, o: OpcoesDoBicho,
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
    ctx.drawImage(copia, -px * e, -py * e, w * e, h * e);
  } else {
    const r = o.altura * 0.4;
    ctx.fillStyle = COR_ESPECIE[id];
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
