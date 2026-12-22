/**
 * Cena do tabuleiro: o campo de casas, os heróis, as setas da arrumação e a luta contada evento por evento.
 *
 *   const cena = criarCenaTabuleiro(canvas, luta, { aoTocar: (casa) => ... });
 *   cena.mostrar(luta, { setas, escolhida, alcance });      // preparação: põe todo mundo no lugar
 *   await cena.contar(proximoLance(luta), luta);            // luta: anima o lance e avisa quando terminou
 *
 * Só desenha: quem faz a luta andar é a tela. Num celular em pé o campo gira, e o bando fica embaixo.
 */
import {
  casaDoJogador, CASAS, COLUNAS, colunaDe, LINHAS, linhaDe,
  type EventoDoTabuleiro, type Luta, type Pausa, type Peca, type TerraDeLuta,
} from "../core/tabuleiro";
import { HEROIS } from "../core/herois";
import { andar, apanhar, balancar, cair, festejar, golpear, PARADO, respirar, type Movimento } from "./animacao";
import { criarPalco, type Tique } from "./palco";
import { estrela, letreiro, poteDeMel } from "./desenho";
import { pinceladas, pinheiro, rocha, sombra, sorteio, tintas, tufo } from "./pintura";
import { carregarSprites, desenharBicho, SPRITES, type QuadroId } from "./sprites";
import { encaixar, paraMundo, paraTela, type Ponto, type Vista } from "./vista";
import { VISUAL } from "./visual";

const RAIO = 50;
const LARGO = RAIO * Math.sqrt(3);
/** Achata as casas, como se o campo fosse visto um pouco de cima. */
const ACHATA = 0.84;
const PASSO_Y = RAIO * 1.5 * ACHATA;
const BORDA = 14;
const MUNDO = {
  largura: LARGO * (COLUNAS + 0.5) + BORDA * 2,
  altura: PASSO_Y * (LINHAS - 1) + RAIO * 2 * ACHATA + BORDA * 2,
};
/** Altura do morro, em unidades do campo. */
const MORRO = 13;
/** Altura do bicho em relação ao tamanho dele no campo antigo. */
const TAMANHO = 0.98;

const centro = (casa: number): Ponto => ({
  x: BORDA + LARGO * (colunaDe(casa) + 0.5 + (linhaDe(casa) & 1 ? 0.5 : 0)),
  y: BORDA + RAIO * ACHATA + PASSO_Y * linhaDe(casa),
});

/** Casa embaixo de um ponto do campo, ou null fora dele. */
export function casaNoPonto(p: Ponto): number | null {
  let melhor: number | null = null;
  let menor = RAIO * 0.95;
  for (let casa = 0; casa < CASAS; casa++) {
    const c = centro(casa);
    const d = Math.hypot(p.x - c.x, (p.y - c.y) / ACHATA);
    if (d < menor) {
      menor = d;
      melhor = casa;
    }
  }
  return melhor;
}

export interface Seta { de: number; para: number; bate: boolean }

export interface Arrumando {
  /** Quem cada inimigo vai procurar primeiro. */
  setas?: readonly Seta[];
  /** Casa do herói escolhido. */
  escolhida?: number | null;
  /** Casas que ele alcança no primeiro passo. */
  alcance?: readonly number[];
}

export interface CenaTabuleiro {
  /** Põe as peças onde a luta diz, sem animação. */
  mostrar(luta: Luta, arrumando?: Arrumando): void;
  /** Anima os eventos de um lance. A promessa termina junto com a animação (ou quando a cena é destruída). */
  contar(eventos: readonly EventoDoTabuleiro[], luta: Luta): Promise<void>;
  velocidade(vezes: number): void;
  destruir(): void;
}

export interface OpcoesDaCena {
  aoTocar?(casa: number): void;
  /** Cada evento, na hora em que começa a aparecer: para o som e os textos. */
  aoContar?(evento: EventoDoTabuleiro): void;
}

const NOME_DA_PAUSA: Record<Pausa | "mel", string> = { tonto: "tonto!", sono: "zzz…", medo: "socorro!", mel: "mel!" };

/** Quanto cada evento demora na tela, em ms. */
const DURA = { rodada: 620, vez: 140, passo: 170, voo: 520, golpe: 460, caiu: 520, cura: 300, poder: 820, empurrado: 240, efeito: 170, perdeuVez: 620, fim: 1_100 } as const;

function duracao(e: EventoDoTabuleiro): number {
  if (e.tipo !== "anda") return DURA[e.tipo];
  return e.voando ? DURA.voo : DURA.passo * e.caminho.length;
}

/** O que a tela sabe de cada peça. A luta já está um lance à frente da animação. */
interface Boneco {
  peca: Pick<Peca, "id" | "especie" | "nome" | "time" | "capitao" | "vidaMax">;
  x: number;
  y: number;
  casa: number;
  vida: number;
  /** Quando caiu, no relógio da cena. */
  caiu: number | null;
  apanhou: number;
  pausa: Pausa | null;
  casulo: boolean;
  uivo: boolean;
  virado: boolean;
}

interface Voando { texto: string; x: number; y: number; cor: string; grande: boolean; desde: number }

export function criarCenaTabuleiro(canvas: HTMLCanvasElement, inicial: Luta, o: OpcoesDaCena = {}): CenaTabuleiro {
  let terra: TerraDeLuta = inicial.terra;
  let arrumando: Arrumando = {};
  let bonecos = new Map<string, Boneco>();
  let mel: number[] = [];
  let numeros: Voando[] = [];
  let faixa: { texto: string; desde: number } | null = null;
  let area: { casas: readonly number[]; desde: number } | null = null;
  let vez: string | null = null;
  let venceu: boolean | null = null;
  let relogio = 0;
  let vel = 1;
  let vista: Vista | null = null;
  let chao: { imagem: HTMLCanvasElement; chave: string } | null = null;
  let fila: EventoDoTabuleiro[] = [];
  let atual: { e: EventoDoTabuleiro; desde: number; de: Ponto; bateu: boolean } | null = null;
  let avisar: (() => void) | null = null;

  void carregarSprites();

  const lugar = (casa: number): Ponto => centro(casa);
  const altoDe = (casa: number) => (terra.morro.includes(casa) ? MORRO : 0);

  function mostrar(luta: Luta, novo: Arrumando = {}): void {
    if (luta.terra !== terra) chao = null;
    terra = luta.terra;
    arrumando = novo;
    mel = [...luta.mel];
    bonecos = new Map(luta.pecas.map((p): [string, Boneco] => {
      const { x, y } = lugar(p.casa);
      return [p.id, {
        peca: p, x, y, casa: p.casa, vida: p.vida, caiu: p.vida > 0 ? null : -Infinity, apanhou: -Infinity,
        pausa: p.pausa, casulo: p.casulo > 0, uivo: p.uivo, virado: p.time === "inimigo",
      }];
    }));
  }

  /** No fim do lance, os sinais em cima de cada um são os da luta (um casulo pode segurar mais de um golpe). */
  function acertar(luta: Luta): void {
    for (const p of luta.pecas) {
      const b = bonecos.get(p.id);
      if (b) Object.assign(b, { pausa: p.pausa, casulo: p.casulo > 0, uivo: p.uivo });
    }
  }

  const flutuar = (b: Boneco, texto: string, cor: string, grande = false) =>
    numeros.push({ texto, cor, grande, x: b.x, y: b.y, desde: relogio });

  /** O efeito do evento no que está desenhado. O golpe só pega no meio do movimento. */
  function comecar(e: EventoDoTabuleiro): void {
    const b = "peca" in e ? bonecos.get(e.peca) : undefined;
    atual = { e, desde: relogio, de: b ? { x: b.x, y: b.y } : { x: 0, y: 0 }, bateu: false };
    o.aoContar?.(e);
    if (e.tipo === "rodada") faixa = { texto: `Rodada ${e.rodada}`, desde: relogio };
    if (e.tipo === "vez") vez = e.peca;
    if (e.tipo === "poder" && b) {
      faixa = { texto: HEROIS[b.peca.especie].poder, desde: relogio };
      area = { casas: e.casas, desde: relogio };
    }
    if (e.tipo === "cura" && b) {
      b.vida = e.vida;
      flutuar(b, `+${e.pontos}`, "#b9f27c");
    }
    if (e.tipo === "efeito" && b) {
      if (e.efeito === "casulo") b.casulo = true;
      else if (e.efeito === "uivo") b.uivo = true;
      else b.pausa = e.efeito;
    }
    if (e.tipo === "perdeuVez" && b) {
      b.pausa = null;
      flutuar(b, NOME_DA_PAUSA[e.motivo], "#ffe27a");
      if (e.motivo === "mel") {
        const pote = mel.reduce<number | null>((perto, casa) => {
          const d = (c: number) => Math.hypot(lugar(c).x - b.x, lugar(c).y - b.y);
          return perto === null || d(casa) < d(perto) ? casa : perto;
        }, null);
        mel = mel.filter((casa) => casa !== pote);
      }
    }
    if (e.tipo === "caiu" && b) b.caiu = relogio;
    if (e.tipo === "golpe" && b) {
      const alvo = bonecos.get(e.alvo);
      if (alvo && Math.abs(alvo.x - b.x) > 4) b.virado = alvo.x < b.x;
    }
    if (e.tipo === "fim") {
      venceu = e.fim.venceu;
      vez = null;
      faixa = { texto: e.fim.venceu ? "Vitória!" : "Ai, ai, ai…", desde: relogio };
    }
  }

  /** Leva o evento até `k` (0 a 1). */
  function andarEvento(k: number): void {
    const { e, de } = atual!;
    const b = "peca" in e ? bonecos.get(e.peca) : undefined;
    if (e.tipo === "anda" && b) {
      const total = e.caminho.length;
      const i = Math.min(total - 1, Math.floor(k * total));
      const f = k >= 1 ? 1 : k * total - i;
      const antes = i === 0 ? de : lugar(e.caminho[i - 1]!);
      const ate = lugar(e.caminho[i]!);
      if (Math.abs(ate.x - antes.x) > 4 && !e.voando) b.virado = ate.x < antes.x;
      b.x = antes.x + (ate.x - antes.x) * f;
      b.y = antes.y + (ate.y - antes.y) * f;
      if (k >= 1) {
        b.casa = e.caminho[total - 1]!;
        b.virado = b.peca.time === "inimigo";
      } else if (f > 0.5) b.casa = e.caminho[i]!;
    }
    if (e.tipo === "empurrado" && b) {
      const ate = lugar(e.casa);
      b.x = de.x + (ate.x - de.x) * k;
      b.y = de.y + (ate.y - de.y) * k;
      if (k >= 1) b.casa = e.casa;
    }
    if (e.tipo === "golpe" && !atual!.bateu && k >= 0.42) {
      atual!.bateu = true;
      const alvo = bonecos.get(e.alvo);
      if (b) b.uivo = false;
      if (!alvo) return;
      alvo.vida = e.vida;
      alvo.apanhou = relogio;
      if (e.motivos.includes("casulo")) {
        alvo.casulo = false;
        flutuar(alvo, "fofo!", "#fffdf4");
      } else flutuar(alvo, `${e.dano}`, alvo.peca.time === "jogador" ? "#ffb0a0" : "#ffe27a", e.motivos.some((m) => m === "fregues" || m === "costas" || m === "abraco" || m === "voo" || m === "investida"));
    }
  }

  function tocarFila(dt: number): void {
    relogio += dt * vel;
    for (;;) {
      if (!atual) {
        const proximo = fila.shift();
        if (!proximo) {
          const pronto = avisar;
          avisar = null;
          pronto?.();
          return;
        }
        comecar(proximo);
      }
      const dura = duracao(atual!.e);
      const k = Math.min(1, (relogio - atual!.desde) / dura);
      andarEvento(k);
      if (k < 1) return;
      atual = null;
    }
  }

  // ── Chão ──

  function hexagono(g: CanvasRenderingContext2D, v: Vista, casa: number, raio: number, sobe = 0): void {
    const c = lugar(casa);
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const p = paraTela(v, c.x + Math.cos(a) * raio, c.y + Math.sin(a) * raio * ACHATA);
      g.lineTo(p.x, p.y - sobe * v.escala);
    }
    g.closePath();
  }

  function pintarChao(v: Vista, w: number, h: number, densidade: number): HTMLCanvasElement {
    const im = document.createElement("canvas");
    im.width = Math.round(w * densidade);
    im.height = Math.round(h * densidade);
    const g = im.getContext("2d")!;
    const c = tintas(false);
    const e = v.escala;
    g.scale(densidade, densidade);
    const fundo = g.createLinearGradient(0, 0, 0, h);
    fundo.addColorStop(0, c.grama[1]!);
    fundo.addColorStop(1, c.grama[2]!);
    g.fillStyle = fundo;
    g.fillRect(0, 0, w, h);
    pinceladas(g, 0, 0, w, h, Math.round((w * h) / 520), c.grama, 11, 8, 0.32);

    // O barranco embaixo do campo.
    g.fillStyle = "#4a2f1a";
    for (let casa = 0; casa < CASAS; casa++) {
      hexagono(g, v, casa, RAIO + 4, -9);
      g.fill();
    }
    for (let casa = 0; casa < CASAS; casa++) {
      const alto = altoDe(casa);
      const lama = terra.lama.includes(casa);
      const r = sorteio(casa * 13 + 5);
      if (alto) {
        g.fillStyle = "#6f6355";
        for (let s = -4; s < alto; s += 2) {
          hexagono(g, v, casa, RAIO - 1, s);
          g.fill();
        }
      }
      hexagono(g, v, casa, RAIO - 1, alto);
      g.fillStyle = lama ? "#7d5c3c" : alto ? "#c3d982" : terra.mata.includes(casa) ? "#5f9440" : ["#8cc04a", "#93c651", "#86b946"][Math.floor(r() * 3)]!;
      g.fill();
      if (casaDoJogador(terra, casa)) {
        g.fillStyle = "#3b7dd866";
        g.fill();
      }
      g.strokeStyle = "#2c4a1855";
      g.lineWidth = Math.max(1, 2.4 * e);
      g.stroke();
      const p = lugar(casa);
      const t = paraTela(v, p.x, p.y);
      const y = t.y - alto * e;
      if (lama) for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(t.x + (r() - 0.5) * 44 * e, y + (r() - 0.5) * 34 * e, 13 * e, 6 * e, 0, 0, Math.PI * 2);
        g.fillStyle = i ? "#5c412a" : "#a9c3b8";
        g.fill();
      } else if (!terra.pedra.includes(casa) && r() > 0.45) tufo(g, t.x + (r() - 0.5) * 46 * e, y + (r() - 0.3) * 30 * e, 0.9 * e, c, casa);
    }
    return im;
  }

  /** Pedra, mata e mel ficam na mesma fila de profundidade dos bichos. */
  function enfeites(g: CanvasRenderingContext2D, v: Vista): Array<{ y: number; pintar(): void }> {
    const c = tintas(false);
    const e = v.escala;
    const em = (casa: number) => {
      const p = lugar(casa);
      const t = paraTela(v, p.x, p.y);
      return { x: t.x, y: t.y - altoDe(casa) * e };
    };
    return [
      ...terra.pedra.map((casa) => ({ ...em(casa), pintar: (x: number, y: number) => {
        rocha(g, x - 6 * e, y + 14 * e, 2.5 * e, c, casa);
        rocha(g, x + 22 * e, y + 20 * e, 1.3 * e, c, casa + 1);
      } })),
      ...terra.mata.map((casa) => ({ ...em(casa), fundo: true, pintar: (x: number, y: number) => {
        pinheiro(g, x - 24 * e, y - 12 * e, 0.62 * e, c, casa);
        pinheiro(g, x + 25 * e, y - 9 * e, 0.55 * e, c, casa + 1);
      } })),
      ...mel.map((casa) => ({ ...em(casa), pintar: (x: number, y: number) => poteDeMel(g, x + 18 * e, y + 14 * e, 11 * e) })),
    ].map((i) => ({ y: i.y - ("fundo" in i ? 12 * e : 0), pintar: () => i.pintar(i.x, i.y) }));
  }

  // ── Bichos ──

  function pose(b: Boneco): { quadro: QuadroId; m: Movimento; alfa: number; pulo: number } {
    const id = b.peca.especie;
    const semente = b.peca.capitao ? 7 : id.length;
    const e = atual?.e;
    const k = atual ? Math.min(1, (relogio - atual.desde) / duracao(atual.e)) : 0;
    const meu = e && "peca" in e && e.peca === b.peca.id;
    if (b.caiu !== null) {
      const q = Math.min(1, (relogio - b.caiu) / 1_100);
      const { alfa, ...m } = cair(q);
      return { quadro: "tonto", m, alfa, pulo: 0 };
    }
    if (venceu !== null) {
      return venceu === (b.peca.time === "jogador")
        ? { quadro: "festa", m: festejar(id, relogio, semente), alfa: 1, pulo: 0 }
        : { quadro: "tonto", m: balancar(relogio, semente), alfa: 1, pulo: 0 };
    }
    if (meu && e.tipo === "anda") {
      return e.voando
        ? { quadro: "poder", m: PARADO, alfa: 1, pulo: Math.sin(k * Math.PI) * 90 }
        : { quadro: "correndo", m: andar(id, k * e.caminho.length * 0.9), alfa: 1, pulo: 0 };
    }
    if (meu && e.tipo === "golpe") return { quadro: k < 0.5 ? "golpe" : "golpe2", m: golpear(id, k), alfa: 1, pulo: 0 };
    if (meu && e.tipo === "poder") return { quadro: "poder", m: festejar(id, relogio, semente), alfa: 1, pulo: 0 };
    const levou = (relogio - b.apanhou) / VISUAL.batalha.trancoMs;
    if (levou < 1) return { quadro: "defesa", m: apanhar(1 - levou), alfa: 1, pulo: 0 };
    if (b.pausa) return { quadro: "tonto", m: balancar(relogio, semente), alfa: 1, pulo: 0 };
    return { quadro: "parado", m: respirar(id, relogio, semente), alfa: 1, pulo: 0 };
  }

  function pintarBoneco(q: Tique, v: Vista, b: Boneco): void {
    const g = q.ctx;
    const e = v.escala;
    const p = pose(b);
    if (p.alfa <= 0) return;
    const chaoDele = paraTela(v, b.x, b.y);
    const x = chaoDele.x;
    const y = chaoDele.y + 12 * e - altoDe(b.casa) * e;
    const altura = SPRITES[b.peca.especie].tamanho * TAMANHO * e;
    const meu = b.peca.time === "jogador";
    const m = q.calmo ? PARADO : p.m;
    // Peão embaixo do pé: a cor diz de que lado ele está.
    g.beginPath();
    g.ellipse(x, y + 2 * e, 30 * e, 12 * e, 0, 0, Math.PI * 2);
    g.fillStyle = meu ? "#4d93e8" : "#e05a45";
    g.globalAlpha = p.alfa;
    g.fill();
    g.lineWidth = Math.max(1.5, 3 * e);
    g.strokeStyle = vez === b.peca.id ? "#fff3a0" : b.peca.capitao ? "#ffd34d" : VISUAL.tinta;
    g.stroke();
    g.globalAlpha = 1;
    sombra(g, x, y + 2 * e, 22 * e, 7 * e, 0.35 * p.alfa);
    const lado = b.virado ? -1 : 1;
    desenharBicho(g, b.peca.especie, p.quadro, x + m.dx * altura * lado, y + m.dy * altura - p.pulo * e, {
      altura, densidade: q.densidade, virado: b.virado, angulo: m.angulo * lado, esticaX: m.esticaX, esticaY: m.esticaY,
      curva: m.curva, pernas: m.pernas, alfa: p.alfa, clarao: Math.max(0, 0.7 - (relogio - b.apanhou) / 160),
    });
    if (b.caiu !== null) return;
    if (b.casulo) {
      g.beginPath();
      g.ellipse(x, y - altura * 0.42, altura * 0.52, altura * 0.58, 0, 0, Math.PI * 2);
      g.fillStyle = "#ffffff4d";
      g.fill();
      g.strokeStyle = "#fffdf4";
      g.lineWidth = Math.max(1.5, 3.5 * e);
      g.setLineDash([9 * e, 6 * e]);
      g.stroke();
      g.setLineDash([]);
    }
    if (venceu !== null) return;
    // Vida: a barra nunca fica menor que o dedo lê.
    const w = Math.max(26, 50 * e);
    const h = Math.max(5, 8 * e);
    const topo = y - altura - h - 5 * e;
    g.fillStyle = VISUAL.tinta;
    g.beginPath();
    g.roundRect(x - w / 2 - 1.5, topo - 1.5, w + 3, h + 3, h / 2 + 1.5);
    g.fill();
    const parte = Math.max(0, b.vida / b.peca.vidaMax);
    if (parte > 0) {
      g.fillStyle = meu ? "#7bcf46" : "#ef6a54";
      g.beginPath();
      g.roundRect(x - w / 2, topo, w * parte, h, h / 2);
      g.fill();
    }
    if (b.peca.capitao) estrela(g, x, topo - 9 * Math.max(0.7, e), 8 * Math.max(0.8, e), "#ffd34d");
    if (b.pausa || b.uivo) letreiro(g, b.pausa ? NOME_DA_PAUSA[b.pausa] : "auu!", x, topo - (b.peca.capitao ? 26 : 11) * Math.max(0.75, e), Math.max(11, 15 * e), "#ffe27a");
  }

  function seta(g: CanvasRenderingContext2D, v: Vista, s: Seta): void {
    const a = lugar(s.de);
    const b = lugar(s.para);
    const de = paraTela(v, a.x, a.y);
    const para = paraTela(v, b.x, b.y);
    const e = v.escala;
    const mx = (de.x + para.x) / 2;
    const my = Math.min(de.y, para.y) - 34 * e;
    const ang = Math.atan2(para.y - my, para.x - mx);
    const fim = { x: para.x - Math.cos(ang) * 24 * e, y: para.y - Math.sin(ang) * 24 * e };
    g.save();
    g.lineCap = "round";
    g.globalAlpha = s.bate ? 0.95 : 0.6;
    for (const [cor, l] of [["#2a180d", 8], ["#ff7a5c", 4.5]] as const) {
      if (l < 8) {
        g.setLineDash([9 * e, 9 * e]);
        g.lineDashOffset = -relogio / 40;
      }
      g.strokeStyle = cor;
      g.lineWidth = Math.max(l / 3, l * e);
      g.beginPath();
      g.moveTo(de.x, de.y - 10 * e);
      g.quadraticCurveTo(mx, my, fim.x, fim.y);
      g.stroke();
    }
    g.setLineDash([]);
    g.translate(fim.x, fim.y);
    g.rotate(ang);
    const t = Math.max(7, 15 * e);
    g.beginPath();
    g.moveTo(t, 0);
    g.lineTo(-t * 0.6, -t * 0.7);
    g.lineTo(-t * 0.6, t * 0.7);
    g.closePath();
    g.fillStyle = "#ff7a5c";
    g.fill();
    g.strokeStyle = "#2a180d";
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  /** A flecha da coruja: aparece só no golpe de longe. */
  function flecha(g: CanvasRenderingContext2D, v: Vista): void {
    if (atual?.e.tipo !== "golpe" || !atual.e.deLonge) return;
    const k = (relogio - atual.desde) / DURA.golpe / 0.42;
    const de = bonecos.get(atual.e.peca);
    const para = bonecos.get(atual.e.alvo);
    if (!de || !para || k <= 0.35 || k > 1) return;
    const f = (k - 0.35) / 0.65;
    const a = paraTela(v, de.x, de.y - 24);
    const b = paraTela(v, para.x, para.y - 24);
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * 26 * v.escala;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.lineCap = "round";
    for (const [cor, l] of [["#2a180d", 6], ["#f3dca6", 3]] as const) {
      g.strokeStyle = cor;
      g.lineWidth = Math.max(l / 3, l * v.escala);
      g.beginPath();
      g.moveTo(-16 * v.escala, 0);
      g.lineTo(12 * v.escala, 0);
      g.stroke();
    }
    g.restore();
  }

  const palco = criarPalco(canvas, {
    aoTocar(x, y) {
      const casa = vista && casaNoPonto(paraMundo(vista, x, y));
      if (casa !== null) o.aoTocar?.(casa);
    },
    temAlgo: (x, y) => Boolean(o.aoTocar && vista && casaNoPonto(paraMundo(vista, x, y)) !== null),
    desenhar(q) {
      tocarFila(q.dt);
      const { ctx: g, largura, altura } = q;
      const v = encaixar(largura, altura, { mundo: MUNDO, folga: { cima: 58, baixo: 14, lados: 6 }, podeGirar: true });
      vista = v;
      const chave = `${largura}x${altura}x${q.densidade}`;
      if (chao?.chave !== chave) chao = { imagem: pintarChao(v, largura, altura, q.densidade), chave };
      g.drawImage(chao.imagem, 0, 0, largura, altura);

      const pintarCasas = (casas: readonly number[], cor: string, traco = 0) => {
        for (const casa of casas) {
          hexagono(g, v, casa, RAIO - 5, altoDe(casa));
          if (traco) {
            g.strokeStyle = cor;
            g.lineWidth = Math.max(2, traco * v.escala);
            g.stroke();
          } else {
            g.fillStyle = cor;
            g.fill();
          }
        }
      };
      if (arrumando.alcance) pintarCasas(arrumando.alcance, "#fff6b04d");
      if (arrumando.escolhida != null) pintarCasas([arrumando.escolhida], "#ffe066", 6);
      if (area && relogio - area.desde < DURA.poder) {
        const k = (relogio - area.desde) / DURA.poder;
        pintarCasas(area.casas, `rgba(255, 224, 102, ${0.55 * (1 - k)})`);
      }

      const camadas = [
        ...enfeites(g, v),
        ...[...bonecos.values()].map((b) => ({ y: paraTela(v, b.x, b.y).y + 6, pintar: () => pintarBoneco(q, v, b) })),
      ].sort((a, b) => a.y - b.y);
      for (const c of camadas) c.pintar();
      for (const s of arrumando.setas ?? []) seta(g, v, s);
      flecha(g, v);

      numeros = numeros.filter((n) => relogio - n.desde < 950);
      for (const n of numeros) {
        const k = (relogio - n.desde) / 950;
        const p = paraTela(v, n.x, n.y);
        g.globalAlpha = Math.min(1, (1 - k) * 2.5);
        letreiro(g, n.texto, p.x, p.y - (58 + 34 * k) * v.escala, (n.grande ? 32 : 23) * Math.max(0.72, v.escala), n.cor);
        g.globalAlpha = 1;
      }
      if (faixa) {
        const k = (relogio - faixa.desde) / 1_150;
        if (k < 1 || venceu !== null) {
          const tam = Math.min(46, largura * 0.085);
          g.globalAlpha = venceu !== null ? 1 : Math.min(1, k * 8, (1 - k) * 4);
          letreiro(g, faixa.texto, largura / 2, Math.max(tam, altura * 0.11), tam, "#fff3c4");
          g.globalAlpha = 1;
        }
      }
    },
  });

  mostrar(inicial);
  return {
    mostrar,
    contar(eventos, luta) {
      fila.push(...eventos);
      return new Promise((pronto) => {
        const antes = avisar;
        avisar = () => { antes?.(); acertar(luta); pronto(); };
      });
    },
    velocidade(vezes) { vel = vezes; },
    destruir() {
      palco.destruir();
      fila = [];
      avisar?.();
      avisar = null;
    },
  };
}
