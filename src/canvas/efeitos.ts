/** Partículas da batalha: nascem dos eventos do battle.ts e somem sozinhas. Posições em unidades do campo. */
import type { EventoBatalha } from "../core/battle";
import { barra, elipse, estrela, letreiro } from "./desenho";
import { COR_ESPECIE, VISUAL } from "./visual";
import { paraTela, type Vista } from "./vista";

interface Base { t: number; dura: number; x: number; y: number }

export type Particula = Base & (
  | { tipo: "numero"; valor: number; unidade: number }
  | { tipo: "puf" | "la" | "lascas" | "penas" }
  | { tipo: "estrela"; tamanho: number; cor: string }
  | { tipo: "onda"; raio: number; cor: string }
  | { tipo: "flecha"; ax: number; ay: number }
  | { tipo: "grito"; texto: string; cor: string }
);

/** Traduz um evento da luta em partículas. Os que são só som ou fala não geram nada. */
export function particulasDe(e: EventoBatalha, onde: (unidade: number) => { x: number; y: number }): Particula[] {
  switch (e.tipo) {
    case "dano": return e.valor > 0 ? [{ tipo: "numero", t: 0, dura: 750, x: e.x, y: e.y, valor: e.valor, unidade: e.unidade }] : [];
    case "caiu": return [
      { tipo: "puf", t: 0, dura: 600, x: e.x, y: e.y },
      ...(e.especie === "galinha" || e.especie === "coruja" ? [{ tipo: "penas", t: 0, dura: 1_100, x: e.x, y: e.y } as const] : []),
    ];
    case "onda": return [
      { tipo: "onda", t: 0, dura: 650, x: e.x, y: e.y, raio: e.raio, cor: COR_ESPECIE[e.especie] },
      ...(e.especie === "galinha" ? [{ tipo: "penas", t: 0, dura: 1_100, x: e.x, y: e.y } as const] : []),
    ];
    case "flecha": {
      const de = onde(e.de);
      const para = onde(e.para);
      return [{ tipo: "flecha", t: 0, dura: 200, x: de.x, y: de.y, ax: para.x, ay: para.y }];
    }
    case "casulo": return [
      { tipo: "la", t: 0, dura: 700, x: e.x, y: e.y },
      ...(e.bloqueou ? [{ tipo: "grito", t: 0, dura: 700, x: e.x, y: e.y, texto: "BOING!", cor: "#fff8e8" } as const] : []),
    ];
    case "abraco": return [{ tipo: "estrela", t: 0, dura: 700, x: e.x, y: e.y, tamanho: 46, cor: "#ff8a78" }];
    case "parede": return [
      { tipo: "estrela", t: 0, dura: 500, x: e.x, y: e.y, tamanho: 32, cor: "#ffe27a" },
      { tipo: "lascas", t: 0, dura: 700, x: e.x, y: e.y },
      { tipo: "grito", t: 0, dura: 800, x: e.x, y: e.y, texto: "POIN!", cor: "#ffe27a" },
    ];
    case "revelado": return [{ tipo: "estrela", t: 0, dura: 500, x: e.x, y: e.y, tamanho: 20, cor: "#d8f7a0" }];
    case "mel": return [{ tipo: "estrela", t: 0, dura: 500, x: e.x, y: e.y, tamanho: 24, cor: "#ffc02e" }];
    case "palicada": return [70, 180, 290, 400].map((y) => ({ tipo: "lascas", t: 0, dura: 900, x: 590, y }));
    case "poder": case "fala": case "fim": return [];
  }
}

/** Junta com as que já existem: golpes seguidos no mesmo bicho somam no mesmo número. */
export function juntarParticulas(lista: Particula[], novas: readonly Particula[], max: number = VISUAL.batalha.maxParticulas): void {
  for (const n of novas) {
    if (n.tipo === "numero") {
      const igual = lista.find((p) => p.tipo === "numero" && p.unidade === n.unidade && p.t < 220);
      if (igual?.tipo === "numero") {
        igual.valor += n.valor;
        continue;
      }
    }
    lista.push(n);
  }
  if (lista.length > max) lista.splice(0, lista.length - max);
}

export function envelhecer(lista: Particula[], dt: number): Particula[] {
  for (const p of lista) p.t += dt;
  return lista.filter((p) => p.t < p.dura);
}

const espalhar = (i: number, n: number) => (i / n) * Math.PI * 2 + 0.4;

/** `atras` desenha só as ondas, que ficam no chão, por baixo dos bichos. */
export function desenharParticulas(
  ctx: CanvasRenderingContext2D, lista: readonly Particula[], v: Vista, atras: boolean, larguraDaTela: number,
): void {
  const s = Math.max(v.escala, 0.55);
  for (const p of lista) {
    if ((p.tipo === "onda") !== atras) continue;
    const { x, y } = paraTela(v, p.x, p.y);
    const q = p.t / p.dura;
    ctx.save();
    switch (p.tipo) {
      case "onda":
        ctx.globalAlpha = 1 - q;
        ctx.strokeStyle = p.cor;
        for (const atraso of [0, 0.22]) {
          const r = p.raio * v.escala * Math.max(0, q - atraso);
          ctx.lineWidth = 5 * s;
          ctx.beginPath();
          ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case "numero":
        ctx.globalAlpha = 1 - q * q;
        letreiro(ctx, String(p.valor), x, y - (38 + q * 26) * s, Math.min(26, 13 + p.valor / 16), p.valor >= 90 ? "#ffb14a" : "#ffffff");
        break;
      case "puf":
        ctx.globalAlpha = 1 - q;
        for (let i = 0; i < 7; i++) {
          const a = espalhar(i, 7);
          elipse(ctx, x + Math.cos(a) * q * 34 * s, y - 14 * s + Math.sin(a) * q * 24 * s, 11 * s * (1 - q * 0.5), 10 * s * (1 - q * 0.5), "#fffbe9");
        }
        break;
      case "la": case "penas": case "lascas":
        ctx.globalAlpha = 1 - q;
        for (let i = 0; i < 8; i++) {
          const a = espalhar(i, 8);
          const px = x + Math.cos(a) * q * 46 * s;
          const py = y - 24 * s + Math.sin(a) * q * 30 * s + (p.tipo === "lascas" ? q * q * 40 * s : 0);
          if (p.tipo === "la") elipse(ctx, px, py, 6 * s, 5 * s, "#fff8e8");
          else {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(a + q * (p.tipo === "penas" ? 2 : 7));
            if (p.tipo === "penas") elipse(ctx, 0, 0, 7 * s, 2.6 * s, "#fffaf0");
            else {
              ctx.fillStyle = "#8a5a2c";
              ctx.fillRect(-8 * s, -2 * s, 16 * s, 4 * s);
            }
            ctx.restore();
          }
        }
        break;
      case "estrela":
        ctx.globalAlpha = 1 - q;
        estrela(ctx, x, y - 26 * s, p.tamanho * (0.6 + q) * s, p.cor, q * 0.6);
        break;
      case "flecha": {
        const fim = paraTela(v, p.ax, p.ay);
        const alto = -30 * s - Math.sin(q * Math.PI) * 14 * s;
        const cx = x + (fim.x - x) * q;
        const cy = y + (fim.y - y) * q + alto;
        const d = Math.hypot(fim.x - x, fim.y - y) || 1;
        ctx.strokeStyle = "#fff3cd";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - ((fim.x - x) / d) * 16, cy - ((fim.y - y) / d) * 16);
        ctx.stroke();
        break;
      }
      case "grito": {
        const pulo = q < 0.2 ? 0.6 + q * 2.5 : 1.1;
        ctx.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
        const letra = 19 * pulo;
        ctx.font = `${letra}px ${VISUAL.fonteTitulo}`;
        const meia = ctx.measureText(p.texto).width / 2 + 6;
        // No canto do campo, o grito escorrega para dentro da tela em vez de sair cortado.
        letreiro(ctx, p.texto, Math.max(meia, Math.min(larguraDaTela - meia, x)), Math.max(letra, y - 70 * s), letra, p.cor);
        break;
      }
    }
    ctx.restore();
  }
}

/** Paliçada da defesa: some quando `vida` chega a zero. */
export function desenharPalicada(ctx: CanvasRenderingContext2D, v: Vista, parte: number): void {
  if (parte <= 0) return;
  const s = v.escala;
  for (let y = 8; y <= v.mundo.altura; y += 25) {
    const p = paraTela(v, 590, y);
    const torta = parte < 0.5 && (y / 25) % 3 < 1 ? 0.18 : 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(torta);
    ctx.fillStyle = "#8a5a2c";
    ctx.strokeStyle = VISUAL.tinta;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const [dx, dy] of [[-7, 6], [-7, -34], [0, -46], [7, -34], [7, 6]] as const) ctx.lineTo(dx * s, dy * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const meio = paraTela(v, 590, v.mundo.altura / 2);
  barra(ctx, meio.x, meio.y - 60 * s, 80, parte, "#e0a45a", 5);
}

