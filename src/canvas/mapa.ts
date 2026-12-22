/**
 * Cena do mapa de territórios. Só lê o mundo; quem age é ai.ts e diplomacy.ts.
 *
 *   const cena = criarCenaMapa(canvas, state, { aoEscolher: (id) => abrirFicha(id) });
 *   cena.atualizar(novoState);   // depois de cada advanceWorld ou ação
 *
 * Toque escolhe; arrasto anda; pinça ou roda do mouse aproxima.
 */
import { attackStatus } from "../core/ai";
import type { GameWithWorld } from "../core/diplomacy";
import { SPECIES_IDS, type SpeciesId } from "../core/game";
import {
  dayOrNight, getTerritory, ILHA, JOGADOR, MAPA, mapCells, pactBetween, relation,
  type Marcha, type PlayerId, type Territorio, type WorldState,
} from "../core/world";
import { acaso, bandeira, elipse, letreiro, plaquinha, poteDeMel } from "./desenho";
import { carvalho, estradas, feno, florzinha, moitaRica, nuvemRica, pinceladas, pinheiro, rocha, sombra, sorteio, tintas, tufo } from "./pintura";
import { criarPalco, type Tique } from "./palco";
import { respirar, andar } from "./animacao";
import { imagemDoPredio, PROPORCAO } from "./predios";
import { carregarSprites, desenharBicho } from "./sprites";
import { VISUAL } from "./visual";
import { aplicarCamera, dentro, encaixar, paraMundo, paraTela, prenderCamera, zoomNoPonto, type Camera, type Ponto, type Vista } from "./vista";

export interface OpcoesCenaMapa {
  /** null = tocou no mar: feche a ficha. */
  aoEscolher?(territorioId: string | null): void;
}

export interface CenaMapa {
  atualizar(state: GameWithWorld): void;
  escolher(territorioId: string | null): void;
  /** Leva a câmera até um território. */
  focar(territorioId: string): void;
  destruir(): void;
}

/** Cor de um dono no mapa. */
export function corDoDono(w: WorldState, dono: PlayerId | null): string {
  if (dono === null) return VISUAL.cor.neutro;
  return dono === JOGADOR ? VISUAL.cor.jogador : (w.ias.find((ia) => ia.id === dono)?.cor ?? VISUAL.cor.neutro);
}

/** O bicho mais forte da guarnição vira o retrato do território. */
export function retrato(t: Territorio): SpeciesId | null {
  return [...SPECIES_IDS].reverse().find((id) => (t.guarnicao[id] ?? 0) > 0) ?? null;
}

/** Quebra o nome em até duas linhas parecidas. */
export function duasLinhas(nome: string): string[] {
  const palavras = nome.split(" ");
  if (nome.length <= 12 || palavras.length === 1) return [nome];
  let melhor = [nome];
  let maior = Infinity;
  for (let i = 1; i < palavras.length; i++) {
    const linhas = [palavras.slice(0, i).join(" "), palavras.slice(i).join(" ")];
    const tamanho = Math.max(...linhas.map((l) => l.length));
    if (tamanho < maior) {
      maior = tamanho;
      melhor = linhas;
    }
  }
  return melhor;
}

/** De onde a marcha sai: a terra da IA mais perto do alvo. */
export function origemDaMarcha(w: WorldState, m: Marcha): Territorio {
  const alvo = getTerritory(w, m.alvo);
  const d = (t: Territorio) => (t.x - alvo.x) ** 2 + (t.y - alvo.y) ** 2;
  return w.territorios.filter((t) => t.dono === m.ia).reduce((a, b) => (d(b) < d(a) ? b : a));
}

/** Pixels de pintura por unidade do mapa. O mapa é pintado uma vez, inteiro, e só escorrega quando a câmera anda. */
const DETALHE = 2;
/** Sobra de mar em volta, para a borda nunca aparecer. */
const SOBRA = 420;

/** Entorta a linha reta das divisas. Depende só do lugar, então dois vizinhos entortam a divisa igual. */
function torto(p: Ponto): Ponto {
  return {
    x: p.x + Math.sin(p.y * 0.061 + p.x * 0.017) * 5.5 + Math.sin(p.y * 0.17 + 1) * 2.4,
    y: p.y + Math.sin(p.x * 0.057 + p.y * 0.013 + 2) * 5.5 + Math.sin(p.x * 0.19) * 2.4,
  };
}
export function contorno(poli: readonly Ponto[]): Ponto[] {
  return poli.flatMap((a, i) => {
    const b = poli[(i + 1) % poli.length]!;
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 9));
    return Array.from({ length: n }, (_, k) => torto({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
  });
}

function morro(g: CanvasRenderingContext2D, x: number, y: number, s: number, c: ReturnType<typeof tintas>): void {
  sombra(g, x, y, 22 * s, 6 * s);
  const topo: ReadonlyArray<readonly [number, number]> = [[-22, 1], [-13, -14], [-8, -17], [-1, -31], [5, -25], [9, -15], [15, -12], [22, 1]];
  const traco = () => {
    g.beginPath();
    for (const [dx, dy] of topo) g.lineTo(x + dx * s, y + dy * s);
    g.quadraticCurveTo(x, y + 6 * s, x - 22 * s, y + s);
    g.closePath();
  };
  traco();
  g.fillStyle = c.pedra[0];
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = c.pedra[2];
  g.beginPath();
  for (const [dx, dy] of [[-1, -31], [3, -18], [-1, -9], [5, 6], [24, 6], [24, -20]] as const) g.lineTo(x + dx * s, y + dy * s);
  g.fill();
  g.fillStyle = "#f7fbff";
  g.beginPath();
  for (const [dx, dy] of [[-1, -33], [-7, -19], [-3, -21], [0, -16], [3, -22], [8, -18]] as const) g.lineTo(x + dx * s, y + dy * s);
  g.fill();
  g.restore();
  traco();
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 1.4;
  g.lineJoin = "round";
  g.stroke();
}

function lavoura(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.save();
  g.translate(x, y);
  g.transform(1, 0.12, -0.35, 0.62, 0, 0);
  g.fillStyle = "#8a5a2c";
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 1.4;
  g.beginPath();
  g.rect(-17, -13, 34, 26);
  g.fill();
  g.stroke();
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? "#f2d06a" : "#d9ac3c";
    g.fillRect(-15, -11 + i * 4.8, 30, 3.2);
  }
  g.restore();
}

function rosaDosVentos(g: CanvasRenderingContext2D, x: number, y: number, noite: boolean): void {
  g.save();
  g.translate(x, y);
  g.globalAlpha = 0.85;
  const claro = noite ? "#c9d4f2" : "#fff3d6";
  for (const [r, l] of [[46, 2.5], [38, 1.2]] as const) {
    g.strokeStyle = claro;
    g.lineWidth = l;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * Math.PI) / 4);
    const r = i % 2 ? 32 : 58;
    for (const lado of [-1, 1]) {
      g.fillStyle = lado > 0 ? "#b5362a" : claro;
      g.strokeStyle = VISUAL.tinta;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, -r);
      g.lineTo(lado * 9, -11);
      g.lineTo(0, 0);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.restore();
  }
  letreiro(g, "N", 0, -66, 19, claro);
  g.restore();
}

/** Todo mapa antigo tem um monstro no mar. Este é um pato. */
function monstrinho(g: CanvasRenderingContext2D, x: number, y: number, noite: boolean): void {
  g.save();
  g.translate(x, y);
  g.globalAlpha = noite ? 0.75 : 1;
  g.strokeStyle = VISUAL.tinta;
  g.lineWidth = 2.4;
  g.lineJoin = "round";
  for (const [dx, r] of [[74, 13], [42, 19]] as const) {
    g.fillStyle = "#5a9a5e";
    g.beginPath();
    g.arc(dx, 0, r, Math.PI, 0);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.fillStyle = "#6fb06a";
  g.beginPath();
  g.moveTo(-14, 0);
  g.quadraticCurveTo(-4, -20, -15, -36);
  g.quadraticCurveTo(-22, -58, 0, -60);
  g.quadraticCurveTo(20, -58, 16, -34);
  g.quadraticCurveTo(10, -18, 18, 0);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = "#f0962e";
  g.beginPath();
  g.moveTo(-14, -48);
  g.quadraticCurveTo(-34, -52, -40, -43);
  g.quadraticCurveTo(-30, -34, -13, -39);
  g.closePath();
  g.fill();
  g.stroke();
  elipse(g, -5, -49, 5, 5.6, "#fffdf3");
  elipse(g, -6.5, -48.5, 2.3, 2.8, VISUAL.tinta);
  g.strokeStyle = noite ? "#c9d4f2" : "#ffffff";
  g.lineWidth = 3;
  for (const dx of [-24, 4, 32, 62]) {
    g.beginPath();
    g.moveTo(dx, 3);
    g.quadraticCurveTo(dx + 14, -4, dx + 28, 3);
    g.stroke();
  }
  g.restore();
}

export function criarCenaMapa(canvas: HTMLCanvasElement, inicial: GameWithWorld, o: OpcoesCenaMapa = {}): CenaMapa {
  void carregarSprites();
  let terra: { chave: string; tela: HTMLCanvasElement } | null = null;
  let contornos: Record<string, Ponto[]> = {};
  let state = inicial;
  let celulas: Record<string, Ponto[]> = {};
  let seedDasCelulas: number | null = null;
  let atacaveis = new Set<string>();
  let escolhido: string | null = null;
  let camera: Camera | null = null;
  let base: Vista = encaixar(1, 1, { mundo: MAPA });
  let vista = base;
  let tela = { w: 1, h: 1 };

  function atualizar(novo: GameWithWorld): void {
    state = novo;
    if (seedDasCelulas !== novo.world.seed) {
      celulas = mapCells(novo.world); // os contornos só dependem da seed
      contornos = Object.fromEntries(Object.entries(celulas).map(([id, c]) => [id, contorno(c)]));
      seedDasCelulas = novo.world.seed;
      escolhido = null;
      camera = null;
    }
    atacaveis = new Set(novo.world.territorios.filter((t) => attackStatus(novo, t.id) === null).map((t) => t.id));
  }
  atualizar(inicial);

  const caminho = (ctx: CanvasRenderingContext2D, pontos: readonly Ponto[]) => {
    ctx.beginPath();
    for (const p of pontos) {
      const q = paraTela(vista, p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.closePath();
  };

  const forma = (g: CanvasRenderingContext2D, pontos: readonly Ponto[]) => {
    g.beginPath();
    for (const p of pontos) g.lineTo(p.x, p.y);
    g.closePath();
  };

  /** Relevo de cada terra. Fica em volta do centro, nunca embaixo do retrato e do nome. */
  function enfeites(g: CanvasRenderingContext2D, t: Territorio, c: ReturnType<typeof tintas>): void {
    const celula = celulas[t.id]!;
    const r = sorteio(Math.round(t.x * 7 + t.y));
    const itens: Array<{ y: number; pintar(): void }> = [];
    const quantos = t.terreno === "floresta" ? 34 : t.capital ? 22 : 26;
    for (let i = 0; i < quantos; i++) {
      const p = { x: t.x + (r() - 0.5) * 230, y: t.y + (r() - 0.5) * 200 };
      const [dx, dy] = [p.x - t.x, p.y - t.y];
      const perto = t.capital ? Math.abs(dx) < 62 && dy > -66 && dy < 46 : Math.abs(dx) < 48 && dy > -46 && dy < 44;
      // Com folga da divisa: árvore não pode parecer do vizinho.
      const cabe = [[11, 0], [-11, 0], [0, 9], [0, -14]].every(([a, b]) => dentro({ x: p.x + a!, y: p.y + b! }, celula));
      if (perto || !cabe || itens.some((o) => Math.hypot((o as { x?: number }).x! - p.x, o.y - p.y) < (t.terreno === "floresta" ? 11 : 17))) continue;
      const n = Math.round(p.x * 3 + p.y);
      const pintar = () => {
        if (t.terreno === "floresta") (i % 4 ? pinheiro : carvalho)(g, p.x, p.y, 0.5 + r() * 0.14, c, n, 1.5);
        else if (t.terreno === "forte") {
          if (i % 3 === 0) morro(g, p.x, p.y, 0.8 + acaso(n) * 0.5, c);
          else if (i % 3 === 1) rocha(g, p.x, p.y, 0.75, c, n);
          else pinheiro(g, p.x, p.y, 0.42, c, n);
        } else if (t.terreno === "mel") {
          if (i % 5 === 0) poteDeMel(g, p.x, p.y, 7);
          else if (i % 3 === 0) moitaRica(g, p.x, p.y, 0.5, c, 3);
          else for (const d of [-6, 0, 6]) florzinha(g, p.x + d, p.y + (d ? 2 : 0), 1, c.flor[(n + (d ? 1 : 0)) % 4]!);
        } else if (i % 4 === 0) lavoura(g, p.x, p.y);
        else if (i % 4 === 1) feno(g, p.x, p.y, 0.45);
        else if (i % 4 === 2) carvalho(g, p.x, p.y, 0.44, c, n);
        else tufo(g, p.x, p.y, 0.8, c, n);
      };
      itens.push({ x: p.x, y: p.y, pintar } as { y: number; pintar(): void });
    }
    itens.sort((a, b) => a.y - b.y);
    for (const i of itens) i.pintar();
  }

  function pintarTerra(g: CanvasRenderingContext2D): void {
    const mundo = state.world;
    const noite = dayOrNight(mundo) === "noite";
    const c = tintas(noite);
    const [w, h] = [MAPA.largura, MAPA.altura];
    const meio = { x: w / 2, y: h / 2 };
    const mar = g.createRadialGradient(meio.x, meio.y, 200, meio.x, meio.y, w * 1.05);
    mar.addColorStop(0, c.agua[1]);
    mar.addColorStop(0.45, c.agua[0]);
    mar.addColorStop(1, noite ? "#152750" : "#2f7ba6");
    g.fillStyle = mar;
    g.fillRect(-SOBRA, -SOBRA, w + SOBRA * 2, h + SOBRA * 2);
    // Ondinhas de mapa antigo.
    g.lineCap = "round";
    const r = sorteio(mundo.seed + 5);
    for (let i = 0; i < 520; i++) {
      const [x, y] = [-SOBRA + r() * (w + SOBRA * 2), -SOBRA + r() * (h + SOBRA * 2)];
      g.strokeStyle = noite ? "#9fb8ff2b" : "#ffffff4d";
      g.lineWidth = 2;
      g.beginPath();
      for (const d of [0, 11]) {
        g.moveTo(x + d, y);
        g.quadraticCurveTo(x + d + 5.5, y - 5.5, x + d + 11, y);
      }
      g.stroke();
    }
    g.lineJoin = "round";
    const costa = contorno(ILHA);
    forma(g, costa);
    for (const [praia, cor] of [[86, "#ffffff1c"], [62, "#ffffff2e"], [40, noite ? "#b9c8e85c" : "#ffffff8c"], [32, noite ? "#8d8468" : "#d9bd7c"], [24, noite ? "#a89c78" : "#f3dfa6"]] as const) {
      g.strokeStyle = cor;
      g.lineWidth = praia;
      g.stroke();
    }

    for (const t of mundo.territorios) {
      const borda = contornos[t.id]!;
      const dono = corDoDono(mundo, t.dono);
      forma(g, borda);
      g.fillStyle = t.terreno === "forte" ? (noite ? "#5d6158" : "#b3b277") : t.terreno === "mel" ? (noite ? "#5f6a4a" : "#b9c254") : t.terreno === "floresta" ? c.grama[2] : c.grama[1];
      g.fill();
      g.save();
      g.clip();
      pinceladas(g, t.x - 150, t.y - 140, 300, 280, 260, t.terreno === "forte" ? [c.grama[0], c.terra[0], c.terra[1], c.grama[3]] : c.grama, 6, Math.round(t.x), 0.32);
      if (t.dono !== null) {
        // O dono tinge a terra de leve e reforça a beirada, como aquarela.
        g.fillStyle = `${dono}4d`;
        forma(g, borda);
        g.fill();
        for (const [l, a] of [[44, "30"], [28, "48"], [14, "80"], [7, "ff"]] as const) {
          g.strokeStyle = `${dono}${a}`;
          g.lineWidth = l;
          forma(g, borda);
          g.stroke();
        }
      }
      g.restore();
    }
    for (const t of mundo.territorios) {
      forma(g, contornos[t.id]!);
      g.strokeStyle = noite ? "#141a30b0" : "#4a2c14c0";
      g.lineWidth = 2.6;
      g.setLineDash([9, 6]);
      g.stroke();
    }
    g.setLineDash([]);
    forma(g, costa);
    g.strokeStyle = noite ? "#1a1e30" : "#5f3d1c";
    g.lineWidth = 3;
    g.stroke();

    // Estradinhas da capital até as terras vizinhas dela.
    const trilhas = mundo.territorios.filter((t) => t.capital).flatMap((cap) =>
      mundo.territorios
        .filter((t) => t !== cap && !t.capital)
        .map((t) => ({ t, d: Math.hypot(t.x - cap.x, t.y - cap.y) }))
        .sort((a, b) => a.d - b.d).slice(0, 2)
        .map(({ t }) => ({
          largura: 7,
          pontos: [[cap.x, cap.y + 16], [(cap.x + t.x) / 2 + (t.y - cap.y) * 0.1, (cap.y + t.y) / 2 - (t.x - cap.x) * 0.1 + 10], [t.x, t.y + 8]] as const,
        })));
    estradas(g, trilhas, c);
    for (const t of [...mundo.territorios].sort((a, b) => a.y - b.y)) enfeites(g, t, c);
    rosaDosVentos(g, w + 40, h - 60, noite);
    monstrinho(g, -70, h * 0.86, noite);
  }

  /** A capital usa o mesmo desenho do Centro do Chefe, com a bandeira do dono. */
  function castelo(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, cor: string, t: number): void {
    const im = imagemDoPredio("commandCenter", 5);
    const l = 92 * s;
    const a = l / PROPORCAO;
    sombra(ctx, x, y, l * 0.55, l * 0.13, 0.45);
    if (im) ctx.drawImage(im, x - l / 2, y - a * 0.95, l, a);
    bandeira(ctx, x, y - a * 0.88, s * 1.05, cor, t);
  }

  const vivo = (id: SpeciesId, tempo: number, semente: number, o: { altura: number; densidade: number }) => {
    const m = respirar(id, tempo, Math.round(semente) % 13);
    return { ...o, esticaX: m.esticaX, esticaY: m.esticaY, curva: m.curva };
  };

  function rotulo(ctx: CanvasRenderingContext2D, t: Territorio, densidade: number, tempo: number): void {
    const mundo = state.world;
    const s = vista.escala;
    const p = paraTela(vista, t.x, t.y);
    if (p.x < -120 || p.y < -120 || p.x > tela.w + 120 || p.y > tela.h + 120) return;
    const letra = Math.min(16, Math.max(10.5, 15 * s));
    if (t.capital) {
      const eu = t.dono === JOGADOR;
      castelo(ctx, p.x, p.y + 12 * s, Math.max(0.55, s * 1.15), corDoDono(mundo, t.dono), tempo);
      const ia = mundo.ias.find((i) => i.id === t.dono);
      const larg = plaquinha(ctx, eu ? (state.villageName ?? "Sua vila") : (ia?.vila ?? t.nome), p.x, p.y + 16 * s, letra);
      if (ia) {
        desenharBicho(ctx, ia.especieFavorita, "parado", p.x - larg / 2 - Math.max(12, 20 * s), p.y + 18 * s + letra, { altura: Math.max(26, 48 * s), densidade });
        const pacto = pactBetween(mundo, JOGADOR, ia.id);
        const estado = pacto?.tipo === "tregua" ? "trégua" : relation(mundo, ia.id);
        if (estado !== "neutro") {
          const [texto, cor] = ({
            guerra: ["EM GUERRA", "#ff8a78"], alianca: ["ALIADO", "#8ff0c8"], amizade: ["AMIGO", "#c9f0a0"],
            hostil: ["DE CARA FEIA", "#ffc48a"], "trégua": ["TRÉGUA", "#ffffff"],
          } as const)[estado];
          letreiro(ctx, texto, p.x, p.y + 16 * s + letra + 16, letra * 0.8, cor, false);
        }
      }
      return;
    }
    const linhas = duasLinhas(t.nome);
    const bicho = retrato(t);
    if (t.dono !== null) bandeira(ctx, p.x + 16 * s, p.y - 4 * s, Math.max(0.5, s * 0.8), corDoDono(mundo, t.dono), tempo);
    if (bicho) sombra(ctx, p.x - 4 * s, p.y + 2 * s, 19 * s, 5 * s);
    if (bicho) desenharBicho(ctx, bicho, "parado", p.x - 4 * s, p.y + 2 * s, vivo(bicho, tempo, t.x, { altura: Math.max(26, 52 * s), densidade }));
    linhas.forEach((l, i) => letreiro(ctx, l, p.x, p.y + 4 * s + letra * (0.8 + i), letra, "#fff6d8", false));
    if (t.nivel > 0 && t.dono !== JOGADOR) {
      // Dificuldade em elmos: 1 a 5.
      const lado = Math.max(4.2, 6.5 * s);
      const y = p.y + 4 * s + letra * (linhas.length + 0.7) + lado;
      for (let i = 0; i < t.nivel; i++) {
        const x = p.x + (i - (t.nivel - 1) / 2) * lado * 2.4;
        ctx.fillStyle = "#c3c8cf";
        ctx.strokeStyle = VISUAL.tinta;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, lado, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function desenharMarcha(q: Tique, m: Marcha): void {
    const { ctx } = q;
    const de = origemDaMarcha(state.world, m);
    const a = paraTela(vista, de.x, de.y);
    const alvo = getTerritory(state.world, m.alvo);
    const b = paraTela(vista, alvo.x, alvo.y);
    const cor = corDoDono(state.world, m.ia);
    for (const [traco, largura] of [[VISUAL.tinta, 7], [cor, 4]] as const) {
      ctx.strokeStyle = traco;
      ctx.lineWidth = largura;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = q.calmo ? 0 : -q.t / 45;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const faltam = Math.max(0, m.chegaNoTurno - state.world.turno);
    const k = Math.min(0.85, Math.max(0.2, 1 - faltam / 4));
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k;
    const fila = SPECIES_IDS.filter((id) => (m.tropa[id] ?? 0) > 0).slice(-3);
    const altura = Math.max(30, 54 * vista.escala);
    fila.forEach((id, i) => {
      const m2 = andar(id, (q.calmo ? 0 : q.t / 620) + i * 0.3);
      desenharBicho(ctx, id, "correndo", x + (i - (fila.length - 1) / 2) * altura * 0.55, y + m2.dy * altura, {
        altura, densidade: q.densidade, virado: b.x < a.x, esticaX: m2.esticaX, esticaY: m2.esticaY, curva: m2.curva, pernas: m2.pernas,
      });
    });
    letreiro(ctx, faltam === 0 ? "CHEGOU!" : `chega em ${faltam} ${faltam === 1 ? "turno" : "turnos"}`, x, y + 11, 12, "#ffd0c4", false);
  }

  function desenhar(q: Tique): void {
    const { ctx, largura, altura } = q;
    tela = { w: largura, h: altura };
    base = encaixar(largura, altura, { mundo: MAPA, folga: { cima: 16, baixo: 16, lados: 16 } });
    if (!camera) {
      // Celular: abre perto da vila, com letra legível, em vez da ilha inteira miudinha.
      const vila = state.world.territorios.find((t) => t.capital && t.dono === JOGADOR);
      const zoom = Math.max(1, VISUAL.mapa.escalaLegivel / base.escala);
      camera = zoom > 1.05 && vila ? { zoom, x: vila.x + 90, y: vila.y } : { zoom: 1, x: MAPA.largura / 2, y: MAPA.altura / 2 };
    }
    const zoomMax = Math.max(VISUAL.mapa.zoomMax, (VISUAL.mapa.escalaLegivel / base.escala) * 1.6);
    camera = prenderCamera(base, camera, largura, altura, zoomMax);
    vista = aplicarCamera(base, camera, largura, altura);

    const mundo = state.world;
    const donos = mundo.territorios.map((t) => t.dono ?? "-").join(",");
    const chave = `${mundo.seed}|${donos}|${dayOrNight(mundo)}`;
    if (terra?.chave !== chave) {
      const tela = terra?.tela ?? document.createElement("canvas");
      tela.width = Math.round((MAPA.largura + SOBRA * 2) * DETALHE);
      tela.height = Math.round((MAPA.altura + SOBRA * 2) * DETALHE);
      const g = tela.getContext("2d")!;
      g.setTransform(DETALHE, 0, 0, DETALHE, SOBRA * DETALHE, SOBRA * DETALHE);
      pintarTerra(g);
      terra = { chave, tela };
    }
    ctx.fillStyle = dayOrNight(mundo) === "noite" ? "#1b3161" : "#3685b0";
    ctx.fillRect(0, 0, largura, altura);
    const canto = paraTela(vista, -SOBRA, -SOBRA);
    ctx.drawImage(terra.tela, canto.x, canto.y, (MAPA.largura + SOBRA * 2) * vista.escala, (MAPA.altura + SOBRA * 2) * vista.escala);

    ctx.lineJoin = "round";
    for (const t of mundo.territorios) {
      if (!atacaveis.has(t.id)) continue;
      caminho(ctx, contornos[t.id]!);
      for (const [cor, l] of [[VISUAL.tinta, 9], ["#ffe14d", 5]] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = Math.max(l * 0.6, l * vista.escala) + (q.calmo ? 0 : 0.8 + Math.sin(q.t / 380) * 0.8);
        ctx.stroke();
      }
    }
    if (escolhido && celulas[escolhido]) {
      caminho(ctx, contornos[escolhido]!);
      ctx.fillStyle = "#ffffff30";
      ctx.fill();
      for (const [cor, l] of [[VISUAL.tinta, 7], ["#ffffff", 4]] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = l;
        ctx.stroke();
      }
    }
    // Castelos primeiro: a bandeira de uma capital não pode cobrir o nome da terra de trás.
    for (const t of [...mundo.territorios].sort((a, b) => Number(b.capital) - Number(a.capital) || a.y - b.y)) rotulo(ctx, t, q.densidade, q.calmo ? 0 : q.t);
    for (const m of mundo.marchas) desenharMarcha(q, m);
    if (!q.calmo) {
      for (let i = 0; i < 3; i++) {
        const p = paraTela(vista, ((q.t / (90 + i * 30) + i * 430) % 1_300) - 150, 90 + i * 250);
        const c = tintas(dayOrNight(mundo) === "noite");
        elipse(ctx, p.x + 26 * vista.escala, p.y + 62 * vista.escala, 62 * vista.escala, 13 * vista.escala, "#1a24401c");
        // Em cima da ilha a nuvem quase some, para não tapar nome de terra.
        const m = paraMundo(vista, p.x, p.y);
        const longe = Math.min(1, Math.max(0, Math.hypot((m.x - 500) / 560, (m.y - 350) / 420) - 0.85) * 4);
        nuvemRica(ctx, p.x, p.y, vista.escala * 1.3, c, 0.12 + longe * 0.75);
      }
    }
  }

  const territorioEm = (px: number, py: number): string | null => {
    const p = paraMundo(vista, px, py);
    return state.world.territorios.find((t) => dentro(p, celulas[t.id]!))?.id ?? null;
  };

  const palco = criarPalco(canvas, {
    desenhar,
    aoTocar(x, y) {
      escolhido = territorioEm(x, y);
      o.aoEscolher?.(escolhido);
    },
    aoMover(dx, dy) {
      if (camera) camera = { ...camera, x: camera.x - dx / vista.escala, y: camera.y - dy / vista.escala };
    },
    aoAproximar(fator, x, y) {
      if (!camera) return;
      const zoomMax = Math.max(VISUAL.mapa.zoomMax, (VISUAL.mapa.escalaLegivel / base.escala) * 1.6);
      camera = zoomNoPonto(base, camera, fator, x, y, tela.w, tela.h, zoomMax);
    },
    temAlgo: (x, y) => territorioEm(x, y) !== null,
  });

  return {
    atualizar,
    escolher: (id) => void (escolhido = id),
    focar(id) {
      const t = getTerritory(state.world, id);
      escolhido = id;
      camera = { zoom: Math.max(camera?.zoom ?? 1, 0.9 / base.escala), x: t.x, y: t.y };
    },
    destruir: () => palco.destruir(),
  };
}
