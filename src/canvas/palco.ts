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
  /**
   * Arrasto com posição em pixels CSS, para quem quer arrastar uma coisa até outra (ex.: ajudante até um prédio).
   * Começa quando o dedo cruza o mesmo limiar do toque curto; `x0,y0` é onde o dedo desceu e `x,y` é onde está agora.
   * Quem não passa estes callbacks não muda de comportamento.
   */
  aoComecarArrasto?(x0: number, y0: number, x: number, y: number): void;
  aoArrastar?(x: number, y: number): void;
  /** Soltou com o arrasto aberto: posição atual em pixels CSS. */
  aoSoltarArrasto?(x: number, y: number): void;
  /** O arrasto foi interrompido (cancelou, saiu da tela ou virou pinça): solte sem confirmar nada. */
  aoCancelarArrasto?(): void;
  /** Mostra a mãozinha quando há algo clicável embaixo do mouse. */
  temAlgo?(x: number, y: number): boolean;
}

export interface Palco { destruir(): void }

const TOQUE_CURTO_PX = 9;
/** Teto de densidade em tela pequena (menor dimensão da janela abaixo disto): menos pixels para preencher. */
const TELA_PEQUENA_PX = 600;
const DENSIDADE_TELA_PEQUENA = 1.5;

export function criarPalco(canvas: HTMLCanvasElement, o: OpcoesDoPalco): Palco {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador não tem Canvas 2D.");
  // O canvas não baixa fonte sozinho: sem isto, os textos saem na letra padrão do aparelho.
  if (document.fonts) for (const f of [`16px ${VISUAL.fonteTitulo}`, `800 16px ${VISUAL.fonte}`]) void document.fonts.load(f).catch(() => undefined);
  const pai = canvas.parentElement;
  if (pai && getComputedStyle(pai).position === "static") pai.style.position = "relative";
  Object.assign(canvas.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%", display: "block",
    // Só quem arrasta prende o dedo; nas outras cenas a página continua rolando.
    touchAction: o.aoMover || o.aoComecarArrasto || o.aoArrastar || o.aoSoltarArrasto ? "none" : "manipulation",
  });

  const menosMovimento = matchMedia("(prefers-reduced-motion: reduce)");
  let largura = 0;
  let altura = 0;
  let densidade = 1;
  let anterior = 0;
  let relogio = 0;
  let pedido = 0;
  /** Retângulo do canvas em cache: `lugar` roda a cada movimento do dedo/mouse sem forçar leitura de layout. */
  let retangulo: DOMRect | null = null;
  const invalidarRetangulo = () => {
    retangulo = null;
  };

  const medir = () => {
    largura = canvas.clientWidth;
    altura = canvas.clientHeight;
    // Tela pequena usa teto menor (só aqui, VISUAL.densidadeMax não muda); mede a janela, não o
    // canvas, para um palco baixo no desktop continuar nítido. Só roda no ResizeObserver.
    const menor = Math.min(innerWidth || largura, innerHeight || altura);
    const teto = menor < TELA_PEQUENA_PX ? DENSIDADE_TELA_PEQUENA : VISUAL.densidadeMax;
    densidade = Math.min(teto, devicePixelRatio || 1);
    invalidarRetangulo();
  };
  const observador = new ResizeObserver(medir);
  observador.observe(canvas);
  medir();
  // O retângulo muda ao rolar/redimensionar sem o canvas mudar de tamanho: invalida nestes sinais.
  window.addEventListener("resize", invalidarRetangulo);
  window.addEventListener("scroll", invalidarRetangulo, { capture: true, passive: true });
  visualViewport?.addEventListener("resize", invalidarRetangulo);
  visualViewport?.addEventListener("scroll", invalidarRetangulo);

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
    // "high" todo quadro, de propósito: as três cenas dividem o palco sem opção por cena e o mapa
    // (zoom) e os sprite reduzidos borrariam com qualidade menor. É só atribuir estado, sem layout.
    ctx.imageSmoothingQuality = "high";
    o.desenhar({ ctx, largura, altura, densidade, dt, t: relogio, calmo: menosMovimento.matches });
  };
  pedido = requestAnimationFrame(quadro);

  // ── Toque ──
  const dedos = new Map<number, { x: number; y: number }>();
  let andou = 0;
  let foiPinca = false;
  /** Onde o dedo desceu e se o arrasto com posição já abriu (para não repetir o começo). */
  let comeco: { x: number; y: number } | null = null;
  let arrastando = false;
  let dedoDoArrasto: number | null = null;
  const largarArrasto = () => {
    arrastando = false;
    dedoDoArrasto = null;
    comeco = null;
  };
  const lugar = (e: MouseEvent) => {
    // Cache (invalida em resize/scroll e no começo de cada gesto) em vez de um
    // getBoundingClientRect por evento de movimento do arrasto/pinça/hover.
    retangulo ??= canvas.getBoundingClientRect();
    return { x: e.clientX - retangulo.left, y: e.clientY - retangulo.top };
  };
  const abrir = () => {
    const [a, b] = [...dedos.values()];
    return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  };

  const desceu = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Gesto novo lê o retângulo fresco uma vez; o resto do gesto (mover/soltar) reusa o cache.
    invalidarRetangulo();
    const p = lugar(e);
    if (dedos.size === 0) {
      andou = 0;
      foiPinca = false;
      comeco = p;
      arrastando = false;
      dedoDoArrasto = null;
    }
    dedos.set(e.pointerId, p);
    if (dedos.size > 1) {
      foiPinca = true;
      if (arrastando) {
        largarArrasto();
        o.aoCancelarArrasto?.();
      }
    }
    if (o.aoMover || o.aoComecarArrasto || o.aoArrastar || o.aoSoltarArrasto) {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético: segue sem captura */ }
    }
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
    } else if ((comeco ? Math.hypot(p.x - comeco.x, p.y - comeco.y) : andou) > TOQUE_CURTO_PX) {
      if (!arrastando && comeco) {
        arrastando = true;
        dedoDoArrasto = e.pointerId;
        o.aoComecarArrasto?.(comeco.x, comeco.y, p.x, p.y);
      } else if (arrastando && dedoDoArrasto === e.pointerId) {
        o.aoArrastar?.(p.x, p.y);
      }
      o.aoMover?.(p.x - antes.x, p.y - antes.y);
    }
  };
  const subiu = (e: PointerEvent) => {
    if (!dedos.delete(e.pointerId)) return;
    const p = lugar(e);
    if (arrastando && dedoDoArrasto === e.pointerId) {
      largarArrasto();
      o.aoSoltarArrasto?.(p.x, p.y);
      return;
    }
    if (dedos.size > 0) return;
    const longe = comeco ? Math.hypot(p.x - comeco.x, p.y - comeco.y) : andou;
    largarArrasto();
    if (!foiPinca && longe <= TOQUE_CURTO_PX) o.aoTocar?.(p.x, p.y);
  };
  const desistiu = (e: PointerEvent) => {
    if (!dedos.delete(e.pointerId)) return;
    if (arrastando && dedoDoArrasto === e.pointerId) {
      largarArrasto();
      o.aoCancelarArrasto?.();
    }
  };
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
      window.removeEventListener("resize", invalidarRetangulo);
      window.removeEventListener("scroll", invalidarRetangulo, { capture: true });
      visualViewport?.removeEventListener("resize", invalidarRetangulo);
      visualViewport?.removeEventListener("scroll", invalidarRetangulo);
    },
  };
}
