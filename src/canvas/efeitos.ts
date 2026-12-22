/** Partículas da batalha: nascem dos eventos do battle.ts e somem sozinhas. Posições em unidades do campo. */
import type { EventoBatalha } from "../core/battle";
import type { SpeciesId } from "../core/game";
import { barra, elipse, estrela, letreiro } from "./desenho";
import { COR_ESPECIE, VISUAL } from "./visual";
import { paraTela, type Vista } from "./vista";

interface Base { t: number; dura: number; x: number; y: number }

export type Particula = Base & (
  | { tipo: "numero"; valor: number; unidade: number }
  | { tipo: "puf" | "la" | "lascas" | "penas" }
  | { tipo: "estrela"; tamanho: number; cor: string }
  | { tipo: "onda"; raio: number; cor: string; especie: SpeciesId }
  | { tipo: "flecha"; ax: number; ay: number }
  | { tipo: "grito"; texto: string; cor: string; /** Nome de poder: entra com estouro de gibi atrás. */ forte?: boolean }
  | { tipo: "poeira"; forca: number }
  | { tipo: "impacto"; giro: number; tamanho: number }
);

/** Traduz um evento da luta em partículas. Os que são só som ou fala não geram nada. */
export function particulasDe(e: EventoBatalha, onde: (unidade: number) => { x: number; y: number }): Particula[] {
  switch (e.tipo) {
    case "dano": {
      if (e.valor <= 0) return [];
      const p = onde(e.unidade); // o desenho pode estar um passinho ao lado da posição da luta
      return [
        { tipo: "numero", t: 0, dura: 750, x: p.x, y: p.y, valor: e.valor, unidade: e.unidade },
        ...(e.valor >= 14 ? [{ tipo: "impacto", t: 0, dura: 210, x: p.x, y: p.y, giro: (e.valor * 7) % 6, tamanho: Math.min(30, 10 + e.valor / 6) } as const] : []),
      ];
    }
    case "caiu": return [
      { tipo: "puf", t: 0, dura: 600, x: e.x, y: e.y },
      ...(e.especie === "galinha" || e.especie === "coruja" ? [{ tipo: "penas", t: 0, dura: 1_100, x: e.x, y: e.y } as const] : []),
    ];
    case "onda": return [
      { tipo: "onda", t: 0, dura: 650, x: e.x, y: e.y, raio: e.raio, cor: COR_ESPECIE[e.especie], especie: e.especie },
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
    let { x, y } = paraTela(v, p.x, p.y);
    const q = p.t / p.dura;
    ctx.save();
    switch (p.tipo) {
      case "onda":
        // Galinha: som torto e tremido. Lobo: anéis de luar com brilho. Os outros: onda lisa.
        ctx.lineJoin = "round";
        for (const atraso of [0, 0.16, 0.32]) {
          const k = Math.max(0, q - atraso);
          if (k <= 0) continue;
          const r = p.raio * v.escala * (1 - (1 - k) ** 2);
          ctx.beginPath();
          const n = 60;
          for (let i = 0; i <= n; i++) {
            const a = (i / n) * Math.PI * 2;
            const torto = p.especie === "galinha" ? 1 + (i % 2 ? 0.06 : -0.06) : p.especie === "lobo" ? 1 + Math.sin(a * 6 + q * 9) * 0.025 : 1;
            ctx.lineTo(x + Math.cos(a) * r * torto, y + Math.sin(a) * r * 0.8 * torto);
          }
          ctx.closePath();
          ctx.globalAlpha = (1 - q) * 0.55;
          ctx.strokeStyle = VISUAL.tinta;
          ctx.lineWidth = 9 * s * (1 - q * 0.5);
          ctx.stroke();
          ctx.globalAlpha = 1 - q;
          ctx.strokeStyle = atraso ? p.cor : "#fff8e0";
          ctx.lineWidth = 5.5 * s * (1 - q * 0.5);
          ctx.stroke();
        }
        break;
      case "poeira":
        for (let i = 0; i < 4; i++) {
          const lado = i % 2 ? 1 : -1;
          ctx.globalAlpha = 0.5 * (1 - q);
          const r = (3 + i + q * 7) * s * p.forca * 1.4;
          elipse(ctx, x + lado * (4 + i * 3 + q * 16) * s * p.forca, y + (6 - q * 9 - i * 1.5) * s, r, r * 0.75, i < 2 ? "#e8d2a4" : "#cdb283");
        }
        break;
      case "impacto": {
        // Estouro pontudo de gibi.
        const r = p.tamanho * s * (0.55 + 0.6 * Math.sqrt(q));
        for (const [k, cor] of [[1.25, VISUAL.tinta], [1.08, "#ffb02e"], [0.7, "#fffbe0"]] as const) {
          ctx.globalAlpha = 1 - q * q;
          ctx.fillStyle = cor;
          ctx.beginPath();
          for (let i = 0; i < 16; i++) {
            const a = p.giro + (i / 16) * Math.PI * 2;
            const d = r * k * (i % 2 ? 0.48 : 0.85 + ((i * 7) % 5) * 0.08);
            ctx.lineTo(x + Math.cos(a) * d, y - 24 * s + Math.sin(a) * d);
          }
          ctx.fill();
        }
        break;
      }
      case "numero":
        ctx.globalAlpha = 1 - q * q;
        {
          // Salta grande, encolhe e sobe. Golpe fraco sai miúdo.
          const pulo = q < 0.18 ? 1.5 - q * 2.8 : 1;
          const dx = ((p.unidade * 37) % 25) - 12;
          letreiro(ctx, String(p.valor), x + dx * s, y - (40 + Math.sqrt(q) * 34) * s, Math.min(32, 12 + p.valor / 9) * pulo, p.valor >= 90 ? "#ff9a3c" : p.valor >= 30 ? "#ffe27a" : "#ffffff");
        }
        break;
      case "puf":
        ctx.globalAlpha = 1 - q;
        for (let i = 0; i < 7; i++) {
          const a = espalhar(i, 7);
          const [px, py, r] = [x + Math.cos(a) * q * 36 * s, y - 14 * s + Math.sin(a) * q * 26 * s, 12 * s * (1 - q * 0.45)];
          elipse(ctx, px, py, r + 1.6 * s, r + 1.2 * s, "#a58f72");
          elipse(ctx, px, py, r, r * 0.92, "#f3e6cc");
          elipse(ctx, px - r * 0.2, py - r * 0.25, r * 0.65, r * 0.55, "#fffdf4");
        }
        break;
      case "la": case "penas": case "lascas":
        ctx.globalAlpha = 1 - q;
        for (let i = 0; i < 8; i++) {
          const a = espalhar(i, 8) + ((p.x * 3 + i * i * 5) % 7) * 0.13;
          const px = x + Math.cos(a) * (10 + q * (30 + ((i * 11) % 5) * 9)) * s;
          const py = y - 24 * s + Math.sin(a) * (8 + q * 30) * s + (p.tipo === "lascas" ? q * q * 40 * s : 0);
          if (p.tipo === "la") {
            elipse(ctx, px, py, 9.4 * s, 8.4 * s, "#a58f72");
            for (const [ox, oy] of [[-3, 1], [3, 1], [0, -3]] as const) elipse(ctx, px + ox * s, py + oy * s, 5.4 * s, 5 * s, "#fff8e8");
          }
          else {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(a + q * (p.tipo === "penas" ? 2 : 7));
            if (p.tipo === "penas") {
              elipse(ctx, 0, 0, 10 * s, 4.2 * s, "#7d6a55");
              elipse(ctx, 0, 0, 8.6 * s, 3 * s, "#fffaf0");
              ctx.fillStyle = "#c9b79a";
              ctx.fillRect(-10 * s, -0.4 * s, 17 * s, 0.9 * s);
            }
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
        const letra = (p.forte ? Math.min(34, larguraDaTela / 15) : 19) * pulo;
        ctx.font = `${letra}px ${VISUAL.fonteTitulo}`;
        const meia = ctx.measureText(p.texto).width / 2 + 6;
        // No canto do campo, o grito escorrega para dentro da tela em vez de sair cortado.
        if (p.forte) {
          // Faixa no alto do campo: anuncia o poder sem tapar a briga.
          x = larguraDaTela / 2;
          y = paraTela(v, 0, 0).y + 74 * s;
          if (v.girado) y = paraTela(v, v.mundo.largura * 0.97, 0).y + 70 * s;
          const [cx, cy] = [x, Math.max(letra * 1.4, y - 70 * s)];
          y = cy + 70 * s;
          for (const [mais, tom] of [[1.13, VISUAL.tinta], [1.05, "#bd2f25"]] as const) {
            ctx.fillStyle = tom;
            ctx.beginPath();
            for (let i = 0; i < 36; i++) {
              const a = (i / 36) * Math.PI * 2;
              const k = (i % 2 ? 1 : 1.22) * mais;
              ctx.lineTo(cx + Math.cos(a) * meia * 1.04 * k, cy + Math.sin(a) * letra * 1.02 * k);
            }
            ctx.fill();
          }
        }
        letreiro(ctx, p.texto, Math.max(meia, Math.min(larguraDaTela - meia, x)), Math.max(letra, y - 70 * s), letra, p.cor);
        break;
      }
    }
    ctx.restore();
  }
}

/** Paliçada da defesa: toras pontudas amarradas, com estacas viradas para quem ataca. Some quando `parte` chega a zero. */
export function desenharPalicada(ctx: CanvasRenderingContext2D, v: Vista, parte: number): void {
  if (parte <= 0) return;
  const s = v.escala;
  const tora = (x: number, y: number, torta: number, tom: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(torta);
    ctx.scale(s, s * 0.86);
    ctx.strokeStyle = VISUAL.tinta;
    ctx.lineWidth = 1.7;
    ctx.lineJoin = "round";
    ctx.fillStyle = tom;
    ctx.beginPath();
    for (const [dx, dy] of [[-7, 4], [-7, -36], [0, -48], [7, -36], [7, 4]] as const) ctx.lineTo(dx, dy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff40";
    ctx.fillRect(-4.6, -35, 2.6, 37);
    ctx.fillStyle = "#2b143045";
    ctx.fillRect(2.4, -36, 4, 39);
    ctx.fillStyle = "#e7bd7e";
    ctx.beginPath();
    for (const [dx, dy] of [[-6, -36], [0, -47], [6, -36], [0, -33]] as const) ctx.lineTo(dx, dy);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [[-7, 4], [-7, -36], [0, -48], [7, -36], [7, 4]] as const) ctx.lineTo(dx, dy);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = "#e0cda0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, -17);
    ctx.lineTo(7, -14);
    ctx.stroke();
    ctx.restore();
  };
  let i = 0;
  for (let y = 8; y <= v.mundo.altura; y += 13) {
    i++;
    const abalo = parte < 0.5 && i % 3 === 0 ? 0.3 : ((i * 7) % 5) * 0.025 - 0.05;
    const zigue = [-15, 4, 17, -5][i % 4]!;
    const p = v.girado ? paraTela(v, 590 + zigue * 0.6, y) : paraTela(v, 590 + zigue, y);
    elipse(ctx, p.x + 4 * s, p.y + 4 * s, 13 * s, 4 * s, "#2314303d");
    if (i % 4 === 0 && !v.girado) {
      for (const [l, cor] of [[8, VISUAL.tinta], [5, "#a8703a"]] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = l * s;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x + 2 * s, p.y);
        ctx.lineTo(p.x - 27 * s, p.y - 21 * s);
        ctx.stroke();
      }
    }
    tora(p.x, p.y, abalo, ["#96602f", "#a8703a", "#885427"][i % 3]!);
  }
  const meio = paraTela(v, 590, v.mundo.altura / 2);
  barra(ctx, meio.x, meio.y - 66 * s, 80, parte, "#f2b632", 6);
}
