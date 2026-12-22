/**
 * Palco: o pedaço comum das três cenas. Cuida do requestAnimationFrame, do tamanho do canvas,
 * da nitidez em telas densas, do toque (toque curto, arrasto e pinça) e da opção "menos movimento".
 *
 * O canvas ocupa todo o elemento pai. Dê uma altura ao pai (ex.: height: 60dvh); o palco faz o resto.
 */
import { VISUAL } from "./visual";

export interface Tique {
  ctx: CanvasRenderingContext2D;
  /** Tamanho em pixels CSS. */
  largura: number;
  altura: number;
  /** Pixels reais por pixel CSS. */
  densidade: number;
  /** ms desde o quadro anterior, no máximo 100. */
  dt: number;
  /** Relógio da cena em ms. */
  t: number;
  /** A pessoa pediu menos movimento no sistema: sem tremida de tela e sem enfeite andando. */
  calmo: boolean;
}

export interface OpcoesDoPalco {
  desenhar(q: Tique): void;
  aoTocar?(x: number, y: number): void;
  /** Se existir, o palco captura arrasto, pinça e roda do mouse. */
  aoMover?(dx: number, dy: number): void;
  aoAproximar?(fator: number, x: number, y: number): void;
  /** Mostra a mãozinha quando há algo clicável embaixo do mouse. */
  temAlgo?(x: number, y: number): boolean;
}

export interface Palco { destruir(): void }

const TOQUE_CURTO_PX = 9;

export function criarPalco(canvas: HTMLCanvasElement, o: OpcoesDoPalco): Palco {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador não tem Canvas 2D.");
  // O canvas não baixa fonte sozinho: sem isto, os textos saem na letra padrão do aparelho.
  if (document.fonts) for (const f of [`16px ${VISUAL.fonteTitulo}`, `800 16px ${VISUAL.fonte}`]) void document.fonts.load(f).catch(() => undefined);
  const pai = canvas.parentElement;
  if (pai && getComputedStyle(pai).position === "static") pai.style.position = "relative";
  Object.assign(canvas.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%", display: "block",
    // Só o mapa prende o dedo; nas outras cenas a página continua rolando.
    touchAction: o.aoMover ? "none" : "manipulation",
  });

  const menosMovimento = matchMedia("(prefers-reduced-motion: reduce)");
  let largura = 0;
  let altura = 0;
  let densidade = 1;
  let anterior = 0;
  let relogio = 0;
  let pedido = 0;

  const medir = () => {
    largura = canvas.clientWidth;
    altura = canvas.clientHeight;
    densidade = Math.min(VISUAL.densidadeMax, devicePixelRatio || 1);
  };
  const observador = new ResizeObserver(medir);
  observador.observe(canvas);
  medir();

  const quadro = (agora: number) => {
    pedido = requestAnimationFrame(quadro);
    // Aba escondida para o rAF. Na volta o dt é cortado: a luta não dá um salto.
    const dt = anterior ? Math.min(100, agora - anterior) : 0;
    anterior = agora;
    relogio += dt;
    if (!largura || !altura) return;
    const w = Math.round(largura * densidade);
    const h = Math.round(altura * densidade);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
    ctx.imageSmoothingQuality = "high";
    o.desenhar({ ctx, largura, altura, densidade, dt, t: relogio, calmo: menosMovimento.matches });
  };
  pedido = requestAnimationFrame(quadro);

  // ── Toque ──
  const dedos = new Map<number, { x: number; y: number }>();
  let andou = 0;
  let foiPinca = false;
  const lugar = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const abrir = () => {
    const [a, b] = [...dedos.values()];
    return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  };

  const desceu = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (dedos.size === 0) {
      andou = 0;
      foiPinca = false;
    }
    dedos.set(e.pointerId, lugar(e));
    if (dedos.size > 1) foiPinca = true;
    if (o.aoMover) canvas.setPointerCapture(e.pointerId);
  };
  const moveu = (e: PointerEvent) => {
    const p = lugar(e);
    const antes = dedos.get(e.pointerId);
    if (!antes) {
      if (e.pointerType === "mouse" && o.temAlgo) canvas.style.cursor = o.temAlgo(p.x, p.y) ? "pointer" : "";
      return;
    }
    const pinca = abrir();
    dedos.set(e.pointerId, p);
    andou += Math.hypot(p.x - antes.x, p.y - antes.y);
    if (pinca) {
      const nova = abrir()!;
      o.aoMover?.(nova.x - pinca.x, nova.y - pinca.y);
      if (pinca.d > 0) o.aoAproximar?.(nova.d / pinca.d, nova.x, nova.y);
    } else if (andou > TOQUE_CURTO_PX) {
      o.aoMover?.(p.x - antes.x, p.y - antes.y);
    }
  };
  const subiu = (e: PointerEvent) => {
    if (!dedos.delete(e.pointerId) || dedos.size > 0) return;
    const p = lugar(e);
    if (!foiPinca && andou <= TOQUE_CURTO_PX) o.aoTocar?.(p.x, p.y);
  };
  const desistiu = (e: PointerEvent) => void dedos.delete(e.pointerId);
  const rodou = (e: WheelEvent) => {
    e.preventDefault();
    const p = lugar(e);
    o.aoAproximar?.(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016)), p.x, p.y);
  };

  canvas.addEventListener("pointerdown", desceu);
  canvas.addEventListener("pointermove", moveu);
  canvas.addEventListener("pointerup", subiu);
  canvas.addEventListener("pointercancel", desistiu);
  canvas.addEventListener("pointerleave", desistiu);
  if (o.aoAproximar) canvas.addEventListener("wheel", rodou, { passive: false });

  return {
    destruir() {
      cancelAnimationFrame(pedido);
      observador.disconnect();
      canvas.removeEventListener("pointerdown", desceu);
      canvas.removeEventListener("pointermove", moveu);
      canvas.removeEventListener("pointerup", subiu);
      canvas.removeEventListener("pointercancel", desistiu);
      canvas.removeEventListener("pointerleave", desistiu);
      canvas.removeEventListener("wheel", rodou);
    },
  };
}
