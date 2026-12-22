/**
 * Balões e etiquetas de fraqueza. A parte que decide é pura (testável); só `desenhar*` usa Canvas.
 *
 * Duas camadas, para o jogador sempre entender por que o bicho parou de lutar (GDD §4):
 * - etiqueta: fica em cima do bicho ENQUANTO a fraqueza dura ("SONECA", "TOSQUIADA"...);
 * - balão: a fala engraçada do momento, que vem pronta no evento "fala" do battle.ts.
 */
import { unitPose, type BattleState, type Unidade } from "../core/battle";
import { BALANCE } from "../core/balance";
import { VISUAL } from "./visual";

export type Fraqueza = "panico" | "tosquiada" | "sono" | "tonto" | "rouco" | "mel" | "cercado" | "atraido" | "sonolenta";

/** Texto curto e cor de cada etiqueta. */
export const ETIQUETAS: Record<Fraqueza, { texto: string; cor: string }> = {
  panico: { texto: "PÂNICO!", cor: "#ff7a4d" },
  tosquiada: { texto: "TOSQUIADA", cor: "#ffb3c1" },
  sono: { texto: "SONECA", cor: "#b9c8ff" },
  tonto: { texto: "BATEU A CABEÇA", cor: "#ffd84d" },
  rouco: { texto: "ROUCO", cor: "#c9e2ea" },
  mel: { texto: "SÓ PENSA EM MEL", cor: "#ffc02e" },
  cercado: { texto: "CERCADO", cor: "#ff9f9f" },
  atraido: { texto: "FOI RECLAMAR", cor: "#ffc48a" },
  sonolenta: { texto: "COM SONO", cor: "#b9c8ff" },
};

/** A fraqueza que está valendo agora, ou null. Atordoado não conta: isso é poder do rival. */
export function fraquezaDe(s: BattleState, u: Unidade): Fraqueza | null {
  switch (unitPose(u)) {
    case "caiu": case "oculto": case "investida": case "atordoado": case "voo": return null;
    case "tonto": return "tonto";
    case "cochilo": return "sono";
    case "panico": return "panico";
    case "comendo": return "mel";
    case "tosquiada": return "tosquiada";
    case "normal":
  }
  if (u.especie === "urso" && u.viuMel) return "mel";
  if (u.especie === "lobo" && u.uivoMs > 0 && (s.usos[u.lado].lobo ?? 0) > BALANCE.poderes.lobo.uivosLimpos) return "rouco";
  if (u.atraidoMs > 0) return "atraido"; // ouviu o cacarejo ou o uivo e largou o que fazia
  return u.cercado ? "cercado" : null;
}

/** De dia, a coruja ataca devagar a luta toda, mesmo sem cochilar. */
const sonolenta = (s: BattleState, u: Unidade): Fraqueza | null =>
  u.especie === "coruja" && s.diaOuNoite === "dia" && unitPose(u) === "normal" ? "sonolenta" : null;

/** Quem ganha etiqueta escrita. Os outros com a mesma fraqueza ficam só com a pose: 8 "PÂNICO!" viram sopa. */
export function escolherEtiquetas(s: BattleState, max: number = VISUAL.batalha.etiquetasPorFraqueza): Map<number, Fraqueza> {
  const vez = new Map<string, number>();
  const escolhidas = new Map<number, Fraqueza>();
  for (const u of s.unidades) {
    const f = fraquezaDe(s, u) ?? sonolenta(s, u);
    if (!f) continue;
    const chave = `${u.lado}:${f}`;
    const n = vez.get(chave) ?? 0;
    if (n >= max) continue;
    vez.set(chave, n + 1);
    escolhidas.set(u.id, f);
  }
  return escolhidas;
}

export interface Fala {
  unidade: number;
  texto: string;
  /** Fala de fraqueza passa na frente das outras e ganha balão amarelo. */
  fraqueza: Fraqueza | null;
  restaMs: number;
}

/** Junta as falas novas: uma por bicho, sem frase repetida na tela, e com limite. */
export function novaFala(falas: readonly Fala[], fala: Fala, max: number = VISUAL.batalha.falasNaTela): Fala[] {
  if (falas.some((f) => f.texto === fala.texto && f.unidade !== fala.unidade)) return [...falas];
  const lista = [...falas.filter((f) => f.unidade !== fala.unidade), fala];
  while (lista.length > max) {
    // Sai a mais velha sem fraqueza; se todas forem de fraqueza, a mais velha.
    const i = lista.findIndex((f) => !f.fraqueza);
    lista.splice(i >= 0 ? i : 0, 1);
  }
  return lista;
}

export interface Caixa {
  /** Ponta do balão: em cima da cabeça do bicho. */
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface Lugar { esquerda: number; topo: number }

const FOLGA = 3;

/**
 * Arruma os balões sem um tapar o outro: na ordem recebida, cada um sobe até achar espaço.
 * Quem não couber na tela devolve null (melhor sumir do que virar borrão).
 */
export function arrumar(caixas: readonly Caixa[], largura: number, altura: number): Array<Lugar | null> {
  const postas: Array<Lugar & { w: number; h: number }> = [];
  return caixas.map((c) => {
    const esquerda = Math.min(Math.max(FOLGA, c.x - c.largura / 2), Math.max(FOLGA, largura - c.largura - FOLGA));
    const inicio = Math.min(Math.max(FOLGA, c.y - c.altura), altura - c.altura - FOLGA);
    const bate = (topo: number) => postas.find((p) =>
      esquerda < p.esquerda + p.w + FOLGA && esquerda + c.largura + FOLGA > p.esquerda
      && topo < p.topo + p.h + FOLGA && topo + c.altura + FOLGA > p.topo);
    for (const direcao of [-1, 1]) {
      let topo = inicio;
      for (let i = 0; i <= postas.length; i++) {
        const outro = bate(topo);
        if (!outro) {
          if (topo < 0 || topo + c.altura > altura) break;
          // Longe demais do dono, o balão parece ser de outro bicho.
          if (Math.abs(topo - inicio) > c.altura * 3.5) break;
          postas.push({ esquerda, topo, w: c.largura, h: c.altura });
          return { esquerda, topo };
        }
        topo = direcao < 0 ? outro.topo - c.altura - FOLGA - 0.01 : outro.topo + outro.h + FOLGA + 0.01;
      }
    }
    return null;
  });
}

// ───────────────────────────── Desenho ─────────────────────────────

const FONTE_FALA = `800 14px ${VISUAL.fonte}`;
const FONTE_ETIQUETA = `800 11px ${VISUAL.fonte}`;

export function medirFala(ctx: CanvasRenderingContext2D, texto: string): { largura: number; altura: number } {
  ctx.font = FONTE_FALA;
  return { largura: Math.ceil(ctx.measureText(texto).width) + 18, altura: 25 };
}

export function medirEtiqueta(ctx: CanvasRenderingContext2D, f: Fraqueza): { largura: number; altura: number } {
  ctx.font = FONTE_ETIQUETA;
  return { largura: Math.ceil(ctx.measureText(ETIQUETAS[f].texto).width) + 12, altura: 17 };
}

export function desenharFala(ctx: CanvasRenderingContext2D, c: Caixa, l: Lugar, texto: string, fraqueza: boolean): void {
  const pe = l.topo + c.altura;
  const meio = Math.min(l.esquerda + c.largura - 12, Math.max(l.esquerda + 12, c.x));
  const ponta = Math.min(pe + 16, Math.max(pe + 6, c.y + 6));
  ctx.fillStyle = fraqueza ? "#ffe889" : VISUAL.papel;
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.roundRect(l.esquerda, l.topo, c.largura, c.altura, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(meio - 5, pe - 1);
  ctx.lineTo(meio + (c.x > meio ? 6 : c.x < meio ? -6 : 0), ponta);
  ctx.lineTo(meio + 6, pe - 1);
  ctx.stroke();
  ctx.fill();
  ctx.fillRect(meio - 4.5, pe - 3, 10, 2.4);
  ctx.fillStyle = VISUAL.tinta;
  ctx.font = FONTE_FALA;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, l.esquerda + c.largura / 2, l.topo + c.altura / 2 + 1);
}

export function desenharEtiqueta(ctx: CanvasRenderingContext2D, c: Caixa, l: Lugar, f: Fraqueza): void {
  ctx.fillStyle = ETIQUETAS[f].cor;
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(l.esquerda, l.topo, c.largura, c.altura, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = VISUAL.tinta;
  ctx.font = FONTE_ETIQUETA;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(ETIQUETAS[f].texto, l.esquerda + c.largura / 2, l.topo + c.altura / 2 + 0.5);
}
