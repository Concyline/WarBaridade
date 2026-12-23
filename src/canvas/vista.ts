/** Contas de tela: escala adaptativa, giro para celular em pé e zoom do mapa. Puro, sem DOM. */

export interface Ponto { x: number; y: number }

/** Os três arranjos de tela do jogo: computador, celular em pé e celular deitado. A barra e as cenas usam a mesma conta. */
export type Formato = "largo" | "pe" | "baixo";
export const formatoDe = (largura: number, altura: number): Formato =>
  altura > largura * 1.05 ? "pe" : altura < 540 ? "baixo" : "largo";

export interface Vista {
  /** Pixels de tela (CSS) por unidade do mundo. */
  escala: number;
  dx: number;
  dy: number;
  /** Mundo deitado de lado: o x do mundo sobe pela tela. Só a batalha usa. */
  girado: boolean;
  mundo: { largura: number; altura: number };
}

export interface Folga { cima: number; baixo: number; lados: number }

export interface OpcoesDeVista {
  mundo: { largura: number; altura: number };
  /** Espaço extra em volta, em unidades do mundo e já na orientação da tela. */
  folga?: Folga;
  podeGirar?: boolean;
}

/** Encaixa o mundo inteiro na tela, centralizado. */
export function encaixar(largura: number, altura: number, o: OpcoesDeVista): Vista {
  const f = o.folga ?? { cima: 0, baixo: 0, lados: 0 };
  const girado = o.podeGirar === true && altura > largura * 1.05;
  const w = girado ? o.mundo.altura : o.mundo.largura;
  const h = girado ? o.mundo.largura : o.mundo.altura;
  const escala = Math.max(0.01, Math.min(largura / (w + f.lados * 2), altura / (h + f.cima + f.baixo)));
  return {
    escala, girado, mundo: o.mundo,
    dx: (largura - w * escala) / 2,
    dy: (altura - (h + f.cima + f.baixo) * escala) / 2 + f.cima * escala,
  };
}

export function paraTela(v: Vista, x: number, y: number): Ponto {
  return v.girado
    ? { x: v.dx + y * v.escala, y: v.dy + (v.mundo.largura - x) * v.escala }
    : { x: v.dx + x * v.escala, y: v.dy + y * v.escala };
}

export function paraMundo(v: Vista, px: number, py: number): Ponto {
  const a = (px - v.dx) / v.escala;
  const b = (py - v.dy) / v.escala;
  return v.girado ? { x: v.mundo.largura - b, y: a } : { x: a, y: b };
}

/** Zoom e arrasto sobre a vista encaixada. `x` e `y` são o ponto do mundo no meio do quadro. */
export interface Camera { zoom: number; x: number; y: number }

/** A tela e o ponto dela que serve de meio: com um painel aberto de lado, o meio é o do pedaço que sobrou. */
export interface Quadro { largura: number; altura: number; meioX: number; meioY: number }

export function aplicarCamera(base: Vista, c: Camera, q: Quadro): Vista {
  const escala = base.escala * c.zoom;
  return { ...base, escala, dx: q.meioX - c.x * escala, dy: q.meioY - c.y * escala };
}

/** Não deixa o mapa fugir da tela. `sobra` é quanto há pintado além da borda do mundo. */
export function prenderCamera(base: Vista, c: Camera, q: Quadro, zoomMax: number, sobra = 0): Camera {
  const zoom = Math.min(zoomMax, Math.max(1, c.zoom));
  const escala = base.escala * zoom;
  const eixo = (centro: number, mundo: number, meio: number, tela: number) => {
    const min = meio / escala - sobra;
    const max = mundo + sobra - (tela - meio) / escala;
    // O meio nunca sai do mundo, mesmo com sobra grande.
    return min > max ? mundo / 2 : Math.min(max, Math.max(min, Math.min(mundo, Math.max(0, centro))));
  };
  return { zoom, x: eixo(c.x, base.mundo.largura, q.meioX, q.largura), y: eixo(c.y, base.mundo.altura, q.meioY, q.altura) };
}

/** Zoom mantendo parado o ponto que está sob o dedo (ou o mouse). */
export function zoomNoPonto(base: Vista, c: Camera, fator: number, px: number, py: number, q: Quadro, zoomMax: number, sobra = 0): Camera {
  const antes = paraMundo(aplicarCamera(base, c, q), px, py);
  const zoom = Math.min(zoomMax, Math.max(1, c.zoom * fator));
  const escala = base.escala * zoom;
  return prenderCamera(base, { zoom, x: antes.x - (px - q.meioX) / escala, y: antes.y - (py - q.meioY) / escala }, q, zoomMax, sobra);
}

/** O ponto está dentro do polígono? */
export function dentro(p: Ponto, poli: readonly Ponto[]): boolean {
  let sim = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i]!;
    const b = poli[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) sim = !sim;
  }
  return sim;
}
