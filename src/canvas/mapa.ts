/**
 * Cena do mapa de territórios. Só lê o mundo; quem age é ai.ts e diplomacy.ts.
 *
 *   const cena = criarCenaMapa(canvas, state, { aoEscolher: (id) => abrirFicha(id) });
 *   cena.atualizar(novoState);   // depois de cada turno ou ação
 *
 * Toque escolhe; arrasto anda; pinça ou roda do mouse aproxima.
 */
import { attackStatus } from "../core/ai";
import type { GameWithWorld } from "../core/diplomacy";
import {
  atePraia,
  dayOrNight,
  getTerritory,
  JOGADOR,
  mapaDe,
  mapCells,
  pactBetween,
  relation,
  type Marcha,
  type PlayerId,
  type Territorio,
  type WorldState,
} from "../core/world";
import { acaso, bandeira, elipse, letreiro, plaquinha, poteDeMel } from "./desenho";
import {
  carvalho,
  cerca,
  estradas,
  feno,
  florzinha,
  moitaRica,
  nuvemRica,
  pinceladas,
  pinheiro,
  rocha,
  sombra,
  sorteio,
  tintas,
  tufo,
} from "./pintura";
import { criarPalco, type Tique } from "./palco";
import { imagemDoPredio, PROPORCAO } from "./predios";
import { PINTADOS, type PintadoId } from "./pintados";
import { carregarSprites, desenharBicho, figuraDoChefe } from "./sprites";
import { VISUAL } from "./visual";
import { ajudantesDe, cercaDe, comFome, montesEm, previsao, terraDoLugar } from "../core/ajudantes";
import { AJUDANTE_IDS, type AjudanteId } from "../core/game";
import { servosDaTropa, vilaoDaTerra, vilaoDoChefe, type ServoId } from "../core/viloes";
import { montinho } from "./montes";
import { desenharMovimento, quadroEm } from "./movimentos";
import {
  aplicarCamera,
  dentro,
  encaixar,
  paraMundo,
  paraTela,
  prenderCamera,
  zoomNoPonto,
  type Camera,
  type Ponto,
  type Quadro,
  type Vista,
} from "./vista";

export interface FolgaDaTela { cima: number; baixo: number; esq: number; dir: number }
export interface OpcoesCenaMapa {
  /** Pedaço da tela coberto por barras e painel: o mapa se centra no que sobra. */
  folga?(): FolgaDaTela;
  aoPassar?(territorioId: string | null, x: number, y: number): void;
  /** null = tocou no mar: feche a ficha. */
  aoEscolher?(territorioId: string | null): void;
}

export interface CenaMapa {
  atualizar(state: GameWithWorld): void;
  escolher(territorioId: string | null): void;
  /** Leva a câmera até um território. */
  focar(territorioId: string): void;
  /** Anda pelo mapa, em pixels de tela. */
  andar(dx: number, dy: number): void;
  /** Mais de 1 chega perto; menos de 1 afasta. */
  aproximar(fator: number): void;
  destruir(): void;
}

/** Cor de um dono no mapa. */
export function corDoDono(w: WorldState, dono: PlayerId | null): string {
  if (dono === null) return VISUAL.cor.neutro;
  return dono === JOGADOR ? VISUAL.cor.jogador : (w.ias.find((ia) => ia.id === dono)?.cor ?? VISUAL.cor.neutro);
}

/** O servo que mais aparece na guarda vira o retrato da terra. */
export function retrato(w: WorldState, t: Territorio): ServoId | null {
  return servosDaTropa(vilaoDaTerra(w, t), t.guarnicao).sort((a, b) => b.n - a.n)[0]?.servo ?? null;
}

function quemNasTerras(state: GameWithWorld): Map<string, AjudanteId> {
  const { time } = ajudantesDe(state);
  return new Map(AJUDANTE_IDS.flatMap((id) => {
    const terra = time[id].lugar && terraDoLugar(time[id].lugar);
    return terra ? [[terra, id] as const] : [];
  }));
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
/** No celular e no tablet a pintura é um pouco menor: o mapa ficou maior e a memória da tela é curta. */
const DETALHE_NO_TOQUE = 1.6;
/** O castelo dos rivais no mapa é de pedra; o da pessoa é o que ela construiu. */
const NIVEL_DO_CASTELO_RIVAL = 6;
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
  const topo: ReadonlyArray<readonly [number, number]> = [
    [-22, 1],
    [-13, -14],
    [-8, -17],
    [-1, -31],
    [5, -25],
    [9, -15],
    [15, -12],
    [22, 1],
  ];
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
  for (const [dx, dy] of [
    [-1, -31],
    [3, -18],
    [-1, -9],
    [5, 6],
    [24, 6],
    [24, -20],
  ] as const)
    g.lineTo(x + dx * s, y + dy * s);
  g.fill();
  g.fillStyle = "#f7fbff";
  g.beginPath();
  for (const [dx, dy] of [
    [-1, -33],
    [-7, -19],
    [-3, -21],
    [0, -16],
    [3, -22],
    [8, -18],
  ] as const)
    g.lineTo(x + dx * s, y + dy * s);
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
  for (const [r, l] of [
    [46, 2.5],
    [38, 1.2],
  ] as const) {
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
  for (const [dx, r] of [
    [74, 13],
    [42, 19],
  ] as const) {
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

function base3d(g: CanvasRenderingContext2D, x: number, y: number, r: number, cor: string, s: number): void {
  sombra(g, x + 3 * s, y + 7 * s, r * 1.25, r * 0.5, 0.45);
  g.lineWidth = Math.max(1, 1.6 * s);
  g.strokeStyle = VISUAL.tinta;
  g.beginPath();
  g.ellipse(x, y + 6 * s, r, r * 0.42, 0, 0, Math.PI);
  g.lineTo(x - r, y);
  g.ellipse(x, y, r, r * 0.42, 0, Math.PI, 0, true);
  g.lineTo(x + r, y + 6 * s);
  g.fillStyle = cor;
  g.fill();
  g.fillStyle = "#1b0d0466";
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(x, y, r, r * 0.42, 0, 0, 7);
  g.fillStyle = cor;
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(x, y, r * 0.78, r * 0.3, 0, 0, 7);
  g.strokeStyle = "#ffffff80";
  g.lineWidth = Math.max(0.8, 1.2 * s);
  g.stroke();
}

export function criarCenaMapa(canvas: HTMLCanvasElement, inicial: GameWithWorld, o: OpcoesCenaMapa = {}): CenaMapa {
  void carregarSprites(Object.keys(PINTADOS) as PintadoId[]);
  let terra: { chave: string; tela: HTMLCanvasElement; detalhe: number } | null = null;
  let contornos: Record<string, Ponto[]> = {};
  /** Caixa de cada terra no mundo: quem está fora da tela nem constrói o caminho do contorno. */
  let caixas: Record<string, { x0: number; y0: number; x1: number; y1: number }> = {};
  let state = inicial;
  /** Que ajudante está em cada terra, colhendo ou cercando. */
  let naTerra = quemNasTerras(inicial);
  let celulas: Record<string, Ponto[]> = {};
  let mapa = mapaDe(inicial.world);
  let desenhoAtual: string | null = null;
  let atacaveis = new Set<string>();
  let escolhido: string | null = null;
  let camera: Camera | null = null;
  let base: Vista = encaixar(1, 1, { mundo: mapa });
  let vista = base;
  // Memórias de turno: o que só muda quando o estado muda não se refaz a cada quadro.
  let coresDosDonos = new Map<string, string>();
  let retratos = new Map<string, ServoId | null>();
  let iasPorDono = new Map<string, GameWithWorld["world"]["ias"][number]>();
  let ordemFiguras: Territorio[] = [];
  let etiquetas = new Map<string, string>();
  let donosDoMapa = "";
  const nomesEmLinhas = new Map<string, string[]>();
  const origensDasMarchas = new Map<string, Territorio>();
  const filasDasMarchas = new Map<number, Array<ServoId | ReturnType<typeof vilaoDoChefe>>>();

  const corDe = (dono: PlayerId | null): string =>
    dono === null ? VISUAL.cor.neutro : (coresDosDonos.get(dono) ?? VISUAL.cor.neutro);

  function atualizar(novo: GameWithWorld): void {
    state = novo;
    naTerra = quemNasTerras(novo);
    // O desenho só muda com o mapa. A costa entra na conta: a ilha antiga e o continente podem ter a mesma seed.
    const desenho = `${novo.world.seed}|${novo.world.costa?.length ?? 0}`;
    if (desenhoAtual !== desenho) {
      mapa = mapaDe(novo.world);
      celulas = mapCells(novo.world);
      contornos = Object.fromEntries(Object.entries(celulas).map(([id, c]) => [id, contorno(c)]));
      caixas = Object.fromEntries(
        Object.entries(contornos).map(([id, poli]) => {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (const p of poli) {
            if (p.x < x0) x0 = p.x;
            if (p.x > x1) x1 = p.x;
            if (p.y < y0) y0 = p.y;
            if (p.y > y1) y1 = p.y;
          }
          return [id, { x0, y0, x1, y1 }] as const;
        }),
      );
      desenhoAtual = desenho;
      escolhido = null;
      camera = null;
    }
    atacaveis = new Set(novo.world.territorios.filter((t) => attackStatus(novo, t.id) === null).map((t) => t.id));
    coresDosDonos = new Map(novo.world.ias.map((ia) => [ia.id, ia.cor] as const));
    iasPorDono = new Map(novo.world.ias.map((ia) => [ia.id, ia] as const));
    retratos = new Map(
      novo.world.territorios.map(
        (t) => [t.id, t.capital || t.dono === JOGADOR ? null : retrato(novo.world, t)] as const,
      ),
    );
    ordemFiguras = [...novo.world.territorios].sort(
      (a, b) => Number(b.capital) - Number(a.capital) || a.y - b.y,
    );
    donosDoMapa = novo.world.territorios.map((t) => t.dono ?? "-").join(",");
    origensDasMarchas.clear();
    filasDasMarchas.clear();
    // A plaquinha do ajudante (colheita/cerca) só muda com o turno: previsao() é conta demais para repetir a cada quadro.
    etiquetas = new Map();
    const tempoDosAjudantes = ajudantesDe(novo).time;
    const fatorFome = comFome(novo) ? 0.5 : 1;
    const nomesRecursos = { patacas: "Patacas", madeira: "Madeira", comida: "Comida" } as const;
    for (const [terraId, quem] of naTerra) {
      const lugarQuem = tempoDosAjudantes[quem].lugar;
      if (lugarQuem?.startsWith("cercar:")) {
        etiquetas.set(terraId, `cerca ${cercaDe(novo, terraId)}/3`);
      } else if (lugarQuem?.startsWith("colher:")) {
        const pColheita = previsao(novo, quem, lugarQuem, tempoDosAjudantes[quem].extra);
        const principal = (["patacas", "madeira", "comida"] as const)
          .map((r) => ({ r, v: Math.round(pColheita.recursos[r] * fatorFome) }))
          .filter((e) => e.v > 0)
          .sort((a, b) => b.v - a.v)[0];
        etiquetas.set(
          terraId,
          principal ? `colhe ${principal.v.toLocaleString("pt-BR")} ${nomesRecursos[principal.r]}` : "colhendo",
        );
      }
    }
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

  /** A caixa da terra aparece na tela? (com folga para o traço grosso do contorno) */
  const naTela = (id: string): boolean => {
    const caixa = caixas[id];
    if (!caixa) return true;
    const a = paraTela(vista, caixa.x0, caixa.y0);
    const b = paraTela(vista, caixa.x1, caixa.y1);
    const m = 40;
    return (
      Math.min(a.x, b.x) < quadro.largura + m &&
      Math.max(a.x, b.x) > -m &&
      Math.min(a.y, b.y) < quadro.altura + m &&
      Math.max(a.y, b.y) > -m
    );
  };

  // Desenhos parados (base, montinho, texto) viram carimbo: repintar caminhos, gradientes e
  // strokeText a cada quadro custa caro no celular. O carimbo é pintado pela própria função,
  // em baldes de tamanho (1/8), e colado no tamanho exato do quadro.
  const carimbos = new Map<string, HTMLCanvasElement>();

  function carimbo(
    chave: string,
    largura: number,
    altura: number,
    densidade: number,
    pintar: (g: CanvasRenderingContext2D) => void,
  ): HTMLCanvasElement {
    let tela = carimbos.get(chave);
    if (!tela) {
      if (carimbos.size >= 240) carimbos.clear();
      tela = document.createElement("canvas");
      tela.width = Math.max(1, Math.round(largura * densidade));
      tela.height = Math.max(1, Math.round(altura * densidade));
      const g = tela.getContext("2d")!;
      g.scale(densidade, densidade);
      pintar(g);
      carimbos.set(chave, tela);
    }
    return tela;
  }

  /** Base 3d de uma terra. Âncora no centro de cima, como em base3d(). */
  function basePronta(
    ctx: CanvasRenderingContext2D, x: number, y: number, cor: string, s: number, densidade: number,
  ): void {
    const balde = Math.max(1, Math.round(s * 8));
    const sb = balde / 8;
    const tela = carimbo(`base|${cor}|${balde}|${densidade}`, 76 * sb, 36 * sb, densidade, (g) => {
      g.translate(32 * sb, 14 * sb);
      base3d(g, 0, 0, 25 * sb, cor, sb);
    });
    ctx.drawImage(tela, x - 32 * s, y - 14 * s, 76 * s, 36 * s);
  }

  /** Montinho de terra da pessoa. Âncora no chão, como em montinho(). */
  function montinhoPronto(
    ctx: CanvasRenderingContext2D, x: number, y: number, s: number, quantos: number, densidade: number,
  ): void {
    const balde = Math.max(1, Math.round(s * 8));
    const sb = balde / 8;
    const tela = carimbo(`monte|${quantos}|${balde}|${densidade}`, 56 * sb, 48 * sb, densidade, (g) => {
      g.translate(28 * sb, 38 * sb);
      montinho(g, "terra", 0, 0, sb, quantos);
    });
    ctx.drawImage(tela, x - 28 * s, y - 38 * s, 56 * s, 48 * s);
  }

  const carimbosTexto = new Map<string, { tela: HTMLCanvasElement; largura: number; altura: number }>();
  // Carimbo pintado antes da fonte chegar sairia com a letra errada para sempre.
  if (document.fonts) void document.fonts.ready.then(() => carimbosTexto.clear());

  function textoCarimbado(
    chave: string, largura: number, altura: number, densidade: number,
    pintar: (g: CanvasRenderingContext2D) => void,
  ) {
    let item = carimbosTexto.get(chave);
    if (!item) {
      if (carimbosTexto.size >= 400) carimbosTexto.clear();
      const tela = document.createElement("canvas");
      tela.width = Math.max(1, Math.round(largura * densidade));
      tela.height = Math.max(1, Math.round(altura * densidade));
      const g = tela.getContext("2d")!;
      g.scale(densidade, densidade);
      pintar(g);
      item = { tela, largura, altura };
      carimbosTexto.set(chave, item);
    }
    return item;
  }

  /** letreiro() carimbado, centrado em (x, y) como o original. Baldes de 0,5px de tamanho. */
  function letreiroPronto(
    ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamanho: number, cor: string,
    titulo: boolean, densidade: number,
  ): void {
    const balde = Math.max(1, Math.round(tamanho * 2));
    const tb = balde / 2;
    const chave = `letra|${titulo ? 1 : 0}|${cor}|${balde}|${densidade}|${texto}`;
    let item = carimbosTexto.get(chave);
    if (!item) {
      const folga = Math.ceil(Math.max(3, tb * 0.24)) + 2;
      ctx.font = titulo ? `${tb}px ${VISUAL.fonteTitulo}` : `800 ${tb}px ${VISUAL.fonte}`;
      const largura = Math.ceil(ctx.measureText(texto).width) + folga * 2;
      const altura = Math.ceil(tb) + folga * 2 + 4;
      item = textoCarimbado(chave, largura, altura, densidade, (g) =>
        letreiro(g, texto, largura / 2, altura / 2, tb, cor, titulo),
      );
    }
    const fator = tamanho / tb;
    ctx.drawImage(item.tela, x - (item.largura * fator) / 2, y - (item.altura * fator) / 2, item.largura * fator, item.altura * fator);
  }

  /** plaquinha() carimbada, com o topo no meio como a original. Devolve a largura colada. */
  function plaquinhaPronta(
    ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamanho: number, densidade: number,
  ): number {
    const balde = Math.max(1, Math.round(tamanho * 2));
    const tb = balde / 2;
    const chave = `placa|${balde}|${densidade}|${texto}`;
    let item = carimbosTexto.get(chave);
    if (!item) {
      ctx.font = `800 ${tb}px ${VISUAL.fonte}`;
      const largura = Math.ceil(ctx.measureText(texto).width) + 12;
      const altura = tb + 6;
      item = textoCarimbado(chave, largura, altura, densidade, (g) =>
        plaquinha(g, texto, largura / 2, 0, tb),
      );
    }
    const fator = tamanho / tb;
    ctx.drawImage(item.tela, x - (item.largura * fator) / 2, y, item.largura * fator, item.altura * fator);
    return item.largura * fator;
  }

  /** Rios correm pelas divisas, da serra até o mar. */
  function rios(): Ponto[][] {
    const pts = new Map<string, Ponto>(),
      viz = new Map<string, Set<string>>();
    const ch = (p: Ponto) => `${Math.round(p.x / 3)},${Math.round(p.y / 3)}`;
    for (const c of Object.values(celulas))
      c.forEach((p, i) => {
        const q = c[(i + 1) % c.length]!,
          a = ch(p),
          b = ch(q);
        if (a === b) return;
        pts.set(a, p);
        pts.set(b, q);
        (viz.get(a) ?? viz.set(a, new Set()).get(a)!).add(b);
        (viz.get(b) ?? viz.set(b, new Set()).get(b)!).add(a);
      });
    const longe = new Map([...pts].map(([k, p]) => [k, atePraia(p, mapa.costa)] as const)),
      feitos: Ponto[][] = [],
      usado = new Set<string>();
    for (const alvo of [
      [0.43, 0.46],
      [0.69, 0.46],
      [0.58, 0.62],
      [0.25, 0.62],
    ].map(([x, y]) => ({ x: mapa.largura * x!, y: mapa.altura * y! }))) {
      const ini = [...pts]
        .filter(([k]) => longe.get(k)! > 110 && !usado.has(k))
        .sort((a, b) => Math.hypot(a[1].x - alvo.x, a[1].y - alvo.y) - Math.hypot(b[1].x - alvo.x, b[1].y - alvo.y))[0]?.[0];
      if (!ini) continue;
      const d = new Map([[ini, 0]]),
        de = new Map<string, string>(),
        ab = new Set([ini]);
      let fim = "";
      while (ab.size) {
        const k = [...ab].sort((a, b) => d.get(a)! - d.get(b)!)[0]!;
        ab.delete(k);
        if (longe.get(k)! < 4) {
          fim = k;
          break;
        }
        for (const n of viz.get(k) ?? []) {
          const p = pts.get(k)!,
            q = pts.get(n)!,
            v = d.get(k)! + Math.hypot(p.x - q.x, p.y - q.y) + (usado.has(n) ? 900 : 0);
          if (v < (d.get(n) ?? 1e9)) {
            d.set(n, v);
            de.set(n, k);
            ab.add(n);
          }
        }
      }
      if (!fim) continue;
      const r: Ponto[] = [];
      for (let k: string | undefined = fim; k; k = de.get(k)) {
        r.push(pts.get(k)!);
        usado.add(k);
      }
      r.reverse();
      const a = r[r.length - 2]!,
        b = r[r.length - 1]!,
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      r.push({ x: b.x + ((b.x - a.x) / l) * 14, y: b.y + ((b.y - a.y) / l) * 14 });
      feitos.push(r);
    }
    return feitos;
  }

  function serrinha(g: CanvasRenderingContext2D, x: number, y: number, s: number, c: ReturnType<typeof tintas>, n: number): void {
    const a = (i: number) => acaso(n + i) - 0.5;
    sombra(g, x + 6 * s, y, 34 * s, 9 * s, 0.4);
    const topo = [
      [-30, 2],
      [-20, -13 + a(1) * 6],
      [-13, -17 + a(2) * 6],
      [-3, -40 + a(3) * 8],
      [3, -36],
      [10, -21 + a(4) * 6],
      [17, -24 + a(5) * 6],
      [30, 2],
    ] as const;
    const f = () => {
      g.beginPath();
      for (const [dx, dy] of topo) g.lineTo(x + dx * s, y + dy * s);
      g.quadraticCurveTo(x, y + 9 * s, x - 30 * s, y + 2 * s);
      g.closePath();
    };
    f();
    const luz = g.createLinearGradient(x - 26 * s, y - 30 * s, x + 26 * s, y);
    luz.addColorStop(0, "#d9cdb4");
    luz.addColorStop(0.5, "#a3967f");
    luz.addColorStop(1, "#6d6253");
    g.fillStyle = luz;
    g.fill();
    g.save();
    f();
    g.clip();
    g.fillStyle = "#4b4238a8";
    g.beginPath();
    for (const [dx, dy] of [
      [-3, -42],
      [1, -26],
      [-3, -16],
      [5, -7],
      [1, 8],
      [34, 8],
      [34, -40],
    ] as const)
      g.lineTo(x + dx * s, y + dy * s);
    g.fill();
    g.fillStyle = "#fbfdff";
    g.beginPath();
    for (const [dx, dy] of [
      [-3, -46],
      [-12, -23],
      [-7, -25],
      [-4, -20],
      [0, -26],
      [4, -21],
      [9, -26],
    ] as const)
      g.lineTo(x + dx * s, y + dy * s);
    g.fill();
    g.fillStyle = "#b9cbe2";
    g.beginPath();
    for (const [dx, dy] of [
      [-3, -46],
      [0, -26],
      [4, -21],
      [9, -26],
    ] as const)
      g.lineTo(x + dx * s, y + dy * s);
    g.fill();
    g.fillStyle = c.folha[1];
    g.globalAlpha = 0.55;
    g.beginPath();
    g.ellipse(x - 12 * s, y + 3 * s, 22 * s, 6 * s, 0, 0, 7);
    g.fill();
    g.restore();
    f();
    g.strokeStyle = VISUAL.tinta;
    g.lineWidth = 1.5;
    g.lineJoin = "round";
    g.stroke();
  }

  function casinha(g: CanvasRenderingContext2D, x: number, y: number, s: number, telha: string): void {
    sombra(g, x + 3 * s, y, 11 * s, 4 * s, 0.4);
    g.lineWidth = 1.2;
    g.strokeStyle = VISUAL.tinta;
    g.lineJoin = "round";
    g.fillStyle = "#efe0bd";
    g.beginPath();
    g.rect(x - 7 * s, y - 9 * s, 14 * s, 9 * s);
    g.fill();
    g.stroke();
    g.fillStyle = "#6b4325";
    g.fillRect(x - 2 * s, y - 6 * s, 4 * s, 6 * s);
    g.fillStyle = telha;
    g.beginPath();
    g.moveTo(x - 10 * s, y - 8 * s);
    g.lineTo(x, y - 18 * s);
    g.lineTo(x + 10 * s, y - 8 * s);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#00000030";
    g.beginPath();
    g.moveTo(x, y - 18 * s);
    g.lineTo(x + 10 * s, y - 8 * s);
    g.lineTo(x + 2 * s, y - 8 * s);
    g.closePath();
    g.fill();
  }

  /** Relevo de cada terra. Fica em volta do centro, nunca embaixo do retrato e do nome. */
  function enfeites(
    t: Territorio,
    c: ReturnType<typeof tintas>,
    rio: readonly Ponto[],
    lista: Array<{ y: number; pintar(g: CanvasRenderingContext2D): void }>,
  ): void {
    const celula = celulas[t.id]!,
      r = sorteio(Math.round(t.x * 7 + t.y)),
      postos: Array<{ x: number; y: number; r: number }> = [];
    const cabe = (x: number, y: number, raio: number) => {
      const [dx, dy] = [x - t.x, y - t.y];
      if (t.capital ? Math.abs(dx) < 66 && dy > -78 && dy < 52 : (dx / 47) ** 2 + ((dy - 6) / 56) ** 2 < 1) return false;
      if (
        ![
          [raio, 0],
          [-raio, 0],
          [0, raio * 0.6],
          [0, -raio * 1.4],
        ].every(([a, b]) => dentro({ x: x + a!, y: y + b! }, celula))
      )
        return false;
      return (
        !postos.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.35) < o.r + raio) &&
        !rio.some((p) => Math.hypot(p.x - x, p.y - y) < raio + 9)
      );
    };
    const semear = (
      tentativas: number,
      raio: number,
      f: (g: CanvasRenderingContext2D, x: number, y: number, n: number) => void,
    ) => {
      for (let i = 0; i < tentativas; i++) {
        const x = t.x + (r() - 0.5) * 240,
          y = t.y + (r() - 0.5) * 210;
        if (!cabe(x, y, raio)) continue;
        postos.push({ x, y, r: raio });
        const n = Math.round(x * 3 + y);
        lista.push({ y, pintar: (g) => f(g, x, y, n) });
      }
    };
    if (t.capital) {
      const tel = corDoDono(state.world, t.dono);
      semear(60, 11, (g, x, y) => casinha(g, x, y, 0.9, tel));
      semear(20, 8, (g, x, y, n) => carvalho(g, x, y, 0.34, c, n, 1.4));
    } else if (t.terreno === "floresta") {
      semear(700, 5.6, (g, x, y, n) => (n % 5 ? pinheiro : carvalho)(g, x, y, (n % 5 ? 0.5 : 0.42) + acaso(n) * 0.12, c, n, 1.4));
    } else if (t.terreno === "forte") {
      semear(160, 18, (g, x, y, n) => serrinha(g, x, y, 0.78 + acaso(n) * 0.3, c, n));
      semear(160, 9, (g, x, y, n) => serrinha(g, x, y, 0.42, c, n));
      semear(60, 6, (g, x, y, n) => (n % 3 ? pinheiro : rocha)(g, x, y, 0.42, c, n, 1.4));
    } else if (t.terreno === "mel") {
      semear(8, 12, (g, x, y) => {
        sombra(g, x, y + 5, 11, 4);
        poteDeMel(g, x, y, 8.5);
      });
      semear(20, 11, (g, x, y, n) => moitaRica(g, x, y, 0.5, c, n, 1.4));
      semear(120, 5, (g, x, y, n) => {
        for (const d of [-5, 0, 5]) florzinha(g, x + d, y + (d ? 2 : 0), 1.05, c.flor[(n + (d ? 1 : 0)) % 4]!);
      });
    } else {
      semear(90, 15, (g, x, y, n) => (n % 4 === 0 ? casinha(g, x, y, 0.85, "#b5532f") : lavoura(g, x, y)));
      semear(24, 9, (g, x, y, n) => (n % 2 ? feno(g, x, y, 0.46) : carvalho(g, x, y, 0.4, c, n, 1.4)));
      semear(40, 5, (g, x, y, n) => tufo(g, x, y, 0.8, c, n));
    }
  }

  function pintarTerra(g: CanvasRenderingContext2D): void {
    const mundo = state.world,
      noite = dayOrNight(mundo) === "noite",
      c = tintas(noite),
      [w, h] = [mapa.largura, mapa.altura],
      S = SOBRA;
    const costa = contorno(mapa.costa),
      r = sorteio(mundo.seed + 5);
    // Mar: fundo escuro, raso turquesa perto da praia.
    const mar = g.createRadialGradient(w / 2, h / 2, 260, w / 2, h / 2, w * 0.95);
    for (const [k, cor] of noite
      ? ([
          [0, "#33608f"],
          [0.5, "#1f3f70"],
          [1, "#0f1f45"],
        ] as const)
      : ([
          [0, "#48b3c4"],
          [0.42, "#2b8fb4"],
          [1, "#125480"],
        ] as const))
      mar.addColorStop(k, cor);
    g.fillStyle = mar;
    g.fillRect(-S, -S, w + S * 2, h + S * 2);
    pinceladas(g, -S, -S, w + S * 2, h + S * 2, 520, ["#ffffff", "#0c3f66", "#1c6f97"], 26, mundo.seed + 2, 0.1);
    g.save();
    g.lineJoin = "round";
    g.translate(0, 14);
    forma(g, costa);
    for (const [l, cor] of [
      [170, "#6fe0d61a"],
      [130, "#7be6da26"],
      [96, "#8ff0e038"],
      [66, "#b4f7ea55"],
    ] as const) {
      g.strokeStyle = cor;
      g.lineWidth = l;
      g.stroke();
    }
    g.restore();
    g.lineCap = "round";
    const fora = (x: number, y: number) => !dentro({ x, y }, costa) && !dentro({ x: x + 14, y: y - 30 }, costa);
    for (let i = 0; i < 340; i++) {
      const [x, y] = [-S + r() * (w + S * 2), -S + r() * (h + S * 2)];
      if (!fora(x, y)) continue;
      const k = 0.6 + r() * 0.9;
      g.strokeStyle = noite ? "#a9c4ff2e" : "#ffffff52";
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 7 * k, y - 5 * k, x + 14 * k, y);
      g.quadraticCurveTo(x + 21 * k, y - 5 * k, x + 28 * k, y);
      g.stroke();
    }
    // Barranco: a ilha ganha altura.
    const falesia = 24;
    g.save();
    g.translate(0, falesia + 3);
    forma(g, costa);
    g.strokeStyle = noite ? "#b9c8e855" : "#ffffffb0";
    g.lineWidth = 17;
    g.stroke();
    g.strokeStyle = "#ffffff";
    g.globalAlpha = 0.65;
    g.lineWidth = 9;
    g.setLineDash([26, 9, 8, 12]);
    g.stroke();
    g.restore();
    for (let d = falesia; d > 0; d -= 1) {
      g.save();
      g.translate(0, d);
      forma(g, costa);
      const u = d / falesia;
      g.fillStyle = noite
        ? u > 0.5
          ? "#3f3a48"
          : "#5a5360"
        : u > 0.8
          ? "#6b4526"
          : u > 0.55
            ? "#8f6138"
            : u > 0.35
              ? "#a87848"
              : "#c39a63";
      g.fill();
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 14;
      g.stroke();
      g.restore();
    }
    for (const p of costa.filter((_, i) => i % 3 === 0)) {
      if (!dentro({ x: p.x, y: p.y - 14 }, costa)) continue;
      g.strokeStyle = "#3c220f66";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(p.x, p.y + 9);
      g.lineTo(p.x + (acaso(p.x) - 0.5) * 5, p.y + 13 + acaso(p.y) * 14);
      g.stroke();
    }
    forma(g, costa);
    g.strokeStyle = noite ? "#a89c78" : "#f6e3ab";
    g.lineWidth = 16;
    g.stroke();
    g.strokeStyle = noite ? "#8d8468" : "#dcc07e";
    g.lineWidth = 7;
    g.stroke();
    // Chão: cada terreno se mistura com o vizinho, sem corte seco.
    const K = 0.5,
      chao = document.createElement("canvas");
    chao.width = w * K;
    chao.height = h * K;
    const q = chao.getContext("2d")!;
    q.scale(K, K);
    q.filter = "blur(9px)";
    const cor = {
      floresta: noite ? "#24493c" : "#4f8a35",
      campo: noite ? "#3d6e58" : "#9cc750",
      mel: noite ? "#5f6a4a" : "#c9c552",
      forte: noite ? "#5d6158" : "#b0a27c",
    } as Record<string, string>;
    for (const passada of [22, 0])
      for (const t of mundo.territorios) {
        forma(q, contornos[t.id]!);
        q.fillStyle = q.strokeStyle = cor[t.terreno] ?? c.grama[1];
        q.lineWidth = passada;
        q.lineJoin = "round";
        if (passada) q.stroke();
        q.fill();
      }
    g.save();
    forma(g, costa);
    g.clip();
    g.fillStyle = c.grama[1];
    g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = "high";
    g.drawImage(chao, 0, 0, w, h);
    pinceladas(g, 0, 0, w, h, 5200, ["#ffffff", "#e9f2a0", "#2d5220", "#3f6b28", "#fff0b0"], 5.5, mundo.seed + 9, 0.13);
    pinceladas(g, 0, 0, w, h, 90, ["#1d3a16", "#fff2b8"], 46, mundo.seed + 11, 0.1);
    // Dono: tinta leve e faixa por dentro da divisa.
    for (const t of mundo.territorios) {
      if (t.dono === null) continue;
      const d = corDoDono(mundo, t.dono);
      g.save();
      forma(g, contornos[t.id]!);
      g.clip();
      g.fillStyle = `${d}30`;
      g.fillRect(t.x - 200, t.y - 200, 400, 400);
      for (const [l, a] of [
        [46, "1c"],
        [34, "2c"],
        [22, "50"],
        [11, "b8"],
      ] as const) {
        g.strokeStyle = `${d}${a}`;
        g.lineWidth = l;
        forma(g, contornos[t.id]!);
        g.stroke();
      }
      g.restore();
    }
    // Grade de casas bem leve: a ilha também é um tabuleiro.
    g.strokeStyle = noite ? "#c9d4f21a" : "#ffffff2b";
    g.lineWidth = 1;
    const R = 15;
    for (let j = 0; j * R * 1.5 < h + R; j++)
      for (let i = 0; i * R * 1.732 < w + R; i++) {
        const x = i * R * 1.732 + (j % 2 ? R * 0.866 : 0),
          y = j * R * 1.5;
        g.beginPath();
        for (let k = 0; k < 4; k++)
          g.lineTo(x + Math.cos((Math.PI / 3) * k + Math.PI / 6) * R, y + Math.sin((Math.PI / 3) * k + Math.PI / 6) * R);
        g.stroke();
      }
    for (const t of mundo.territorios) {
      forma(g, contornos[t.id]!);
      g.strokeStyle = noite ? "#0c1024a0" : "#3a230f8f";
      g.lineWidth = 3.4;
      g.stroke();
      g.strokeStyle = noite ? "#c9d4f240" : "#fff6d280";
      g.lineWidth = 1;
      g.stroke();
    }
    g.restore();
    // Rios e pontes.
    const aguas = rios(),
      pontos: Ponto[] = [],
      curso = aguas.map((a) =>
        contorno(a).slice(
          0,
          -Math.max(1, Math.round(Math.hypot(a[0]!.x - a[a.length - 1]!.x, a[0]!.y - a[a.length - 1]!.y) / 9)),
        ),
      );
    curso.forEach((a) => pontos.push(...a));
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const [mais, cr] of [
      [7, "#4d6a2c88"],
      [4, noite ? "#8d8468" : "#e6d093"],
      [0, noite ? "#2b5a92" : "#3f9fc2"],
      [-4, noite ? "#4a7ab5" : "#7fd3e2"],
    ] as const)
      for (const a of curso) {
        g.strokeStyle = cr;
        for (let i = 1; i < a.length; i++) {
          const l = 4 + (i / a.length) * 7 + mais;
          if (l <= 0) continue;
          g.lineWidth = l;
          g.beginPath();
          g.moveTo(a[i - 1]!.x, a[i - 1]!.y);
          g.lineTo(a[i]!.x, a[i]!.y);
          g.stroke();
        }
      }
    // Foz: cachoeira no barranco do sul, espuma no resto.
    for (const a of curso) {
      const p = a[a.length - 1]!;
      if (p.y > h * 0.55) {
        const f = g.createLinearGradient(0, p.y, 0, p.y + falesia + 8);
        f.addColorStop(0, "#7fd3e2");
        f.addColorStop(1, "#ffffff");
        g.fillStyle = f;
        g.beginPath();
        g.moveTo(p.x - 7, p.y);
        g.lineTo(p.x + 7, p.y);
        g.lineTo(p.x + 9, p.y + falesia + 8);
        g.lineTo(p.x - 9, p.y + falesia + 8);
        g.closePath();
        g.fill();
        elipse(g, p.x, p.y + falesia + 9, 19, 6, "#ffffffc0");
      } else elipse(g, p.x, p.y - 2, 13, 5, "#d8fbf6b0");
    }
    const trilhas = mundo.territorios
      .filter((t) => t.capital)
      .flatMap((cap) =>
        mundo.territorios
          .filter((t) => t !== cap && !t.capital)
          .map((t) => ({ t, d: Math.hypot(t.x - cap.x, t.y - cap.y) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, 3)
          .map(({ t }) => ({
            largura: 6,
            pontos: [
              [cap.x, cap.y + 16],
              [(cap.x + t.x) / 2 + (t.y - cap.y) * 0.1, (cap.y + t.y) / 2 - (t.x - cap.x) * 0.1 + 10],
              [t.x, t.y + 8],
            ] as const,
          })),
      );
    estradas(g, trilhas, c);
    const lista: Array<{ y: number; pintar(g: CanvasRenderingContext2D): void }> = [];
    for (const t of mundo.territorios) enfeites(t, c, pontos, lista);
    lista.sort((a, b) => a.y - b.y);
    for (const i of lista) i.pintar(g);
    // Ilhotas sem dono, só enfeite: quebram a borda do mar.
    for (const [ix, iy, ir, n] of [
      [700, 88, 26, 3],
      [1_235, 300, 30, 5],
      [585, 800, 32, 8],
      [1_120, 822, 40, 12],
      [112, 235, 28, 15],
      [70, 720, 36, 21],
      [1_045, 885, 18, 30],
    ] as const) {
      // Cada temporada mexe na praia: ilhota que encostaria no continente ou cairia fora do mapa não aparece.
      if (dentro({ x: ix, y: iy }, mapa.costa) || atePraia({ x: ix, y: iy }, mapa.costa) < ir * 1.6 + 14 || ix > w || iy > h)
        continue;
      const beira = contorno(
        Array.from({ length: 9 }, (_, k) => {
          const a = (k / 9) * Math.PI * 2,
            m = ir * (0.75 + acaso(n + k) * 0.5);
          return { x: ix + Math.cos(a) * m * 1.25, y: iy + Math.sin(a) * m * 0.72 };
        }),
      );
      g.lineJoin = "round";
      for (const [l, cr] of [
        [46, "#8ff0e02e"],
        [26, "#b4f7ea66"],
      ] as const) {
        forma(g, beira);
        g.strokeStyle = cr;
        g.lineWidth = l;
        g.stroke();
      }
      for (let d = 10; d >= 0; d -= 1) {
        g.save();
        g.translate(0, d);
        forma(g, beira);
        g.fillStyle = d > 6 ? "#8f6138" : d > 0 ? "#c39a63" : cor.campo!;
        g.fill();
        if (!d) {
          g.strokeStyle = noite ? "#a89c78" : "#f6e3ab";
          g.lineWidth = 6;
          g.stroke();
        }
        g.restore();
      }
      for (let k = 0; k < 3; k++)
        (k % 2 ? carvalho : pinheiro)(
          g,
          ix - ir * 0.6 + k * ir * 0.55,
          iy + (k % 2) * 7 - 2,
          0.42 + acaso(n * k) * 0.14,
          c,
          n + k,
          1.4,
        );
      if (n % 5 === 0) rocha(g, ix + ir * 0.7, iy + 6, 0.5, c, n, 1.4);
    }
    // Pedras no raso, luz de fim de tarde e bordas escuras.
    for (const p of costa.filter((_, i) => i % 23 === 7)) {
      const x = p.x + (p.x - w / 2) * 0.12,
        y = p.y + (p.y - h / 2) * 0.14 + 14;
      elipse(g, x, y + 3, 16, 5, "#ffffff80");
      rocha(g, x, y, 0.8 + acaso(p.x) * 0.5, c, Math.round(p.x), 1.4);
    }
    if (!noite) {
      const l = g.createLinearGradient(0, 0, w, h);
      l.addColorStop(0, "#fff3c02e");
      l.addColorStop(0.55, "#fff3c000");
      l.addColorStop(1, "#1a2a5a30");
      g.fillStyle = l;
      g.fillRect(-S, -S, w + 2 * S, h + 2 * S);
    }
    rosaDosVentos(g, w + 40, h - 60, noite);
    monstrinho(g, -70, h * 0.86, noite);
  }

  /** A capital usa o mesmo desenho do Centro do Chefe, com a bandeira do dono. */
  function castelo(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, cor: string, t: number, nivel: number): void {
    const im = imagemDoPredio("commandCenter", nivel);
    const l = 92 * s;
    const a = l / PROPORCAO;
    sombra(ctx, x, y, l * 0.55, l * 0.13, 0.45);
    if (im) ctx.drawImage(im, x - l / 2, y - a * 0.95, l, a);
    bandeira(ctx, x, y - a * 0.88, s * 1.05, cor, t);
  }

  /** A cerca em volta da base: um pedaço por degrau. Só aparece quando o jumento e os outros já levantaram alguma. */
  function cercado(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, degraus: number): void {
    const [l, a, k] = [36 * s, 13 * s, Math.max(0.42, 0.55 * s)];
    if (degraus > 0) cerca(ctx, x - l, y - a * 0.3, x, y - a * 1.35, k);
    if (degraus > 1) cerca(ctx, x, y - a * 1.35, x + l, y - a * 0.3, k);
    if (degraus > 2) { cerca(ctx, x - l, y - a * 0.3, x - l * 0.72, y + a * 0.75, k); cerca(ctx, x + l * 0.72, y + a * 0.75, x + l, y - a * 0.3, k); }
  }

  /** Castelo da capital, ou base, bandeira e bicho de uma terra comum. */
  function figura(ctx: CanvasRenderingContext2D, t: Territorio, densidade: number, tempo: number): void {
    const mundo = state.world;
    const s = vista.escala;
    const p = paraTela(vista, t.x, t.y);
    if (p.x < -120 || p.y < -120 || p.x > quadro.largura + 120 || p.y > quadro.altura + 120) return;
    const letra = Math.min(16, Math.max(10.5, 15 * s));
    if (t.capital) {
      const eu = t.dono === JOGADOR;
      castelo(ctx, p.x, p.y + 12 * s, Math.max(0.55, s * 1.15), corDe(t.dono), tempo, eu ? state.buildings.commandCenter : NIVEL_DO_CASTELO_RIVAL);
      const ia = t.dono !== null ? iasPorDono.get(t.dono) : undefined;
      const larg = plaquinhaPronta(ctx, eu ? (state.villageName ?? "Sua vila") : (ia?.vila ?? t.nome), p.x, p.y + 16 * s, letra, densidade);
      if (ia) {
        desenharBicho(ctx, figuraDoChefe(ia), "parado", p.x - larg / 2 - Math.max(12, 20 * s), p.y + 18 * s + letra, {
          altura: Math.max(26, 48 * s),
          densidade,
        });
        const pacto = pactBetween(mundo, JOGADOR, ia.id);
        const estado = pacto?.tipo === "tregua" ? "trégua" : relation(mundo, ia.id);
        if (estado !== "neutro") {
          const [texto, cor] = (
            {
              guerra: ["EM GUERRA", "#ff8a78"],
              alianca: ["ALIADO", "#8ff0c8"],
              amizade: ["AMIGO", "#c9f0a0"],
              hostil: ["DE CARA FEIA", "#ffc48a"],
              trégua: ["TRÉGUA", "#ffffff"],
            } as const
          )[estado];
          letreiroPronto(ctx, texto, p.x, p.y + 16 * s + letra + 16, letra * 0.8, cor, false, densidade);
        }
      }
      return;
    }
    const minha = t.dono === JOGADOR;
    const bicho = minha ? null : (retratos.get(t.id) ?? null);
    if (minha) cercado(ctx, p.x, p.y, s, cercaDe(state, t.id));
    const cor = t.dono === null ? "#cdbb93" : corDe(t.dono);
    basePronta(ctx, p.x, p.y + 1 * s, cor, s, densidade);
    if (t.dono !== null) bandeira(ctx, p.x + 21 * s, p.y - 1 * s, Math.max(0.45, s * 0.72), cor, tempo);
    if (bicho) desenharMovimento(ctx, bicho, "parado", quadroEm(bicho, "parado", tempo + t.x * 7), p.x - 2 * s, p.y + 3 * s, Math.max(28, 52 * s), { densidade });
    if (!minha) return;
    // Nas terras da pessoa mandam os ajudantes: quem está lá aparece, e o que ninguém colheu fica em montes.
    montinhoPronto(ctx, p.x - 15 * s, p.y + 5 * s, Math.max(0.5, 0.72 * s), montesEm(state, `colher:${t.id}`), densidade);
    const quem = naTerra.get(t.id);
    if (quem) {
      const t2 = tempo + t.x * 7;
      const batendo = tempo > 0 && t2 % 1_900 < 620;
      desenharMovimento(ctx, quem, batendo ? "bater" : "parado", quadroEm(quem, batendo ? "bater" : "parado", batendo ? t2 % 1_900 : t2), p.x + 3 * s, p.y + 6 * s, Math.max(30, 54 * s), { densidade });
      // O que ele está fazendo aqui, legível sem clicar: o texto vem pronto de atualizar().
      const etiqueta = etiquetas.get(t.id);
      if (etiqueta) {
        const letraColheita = Math.min(13, Math.max(9.5, 12 * s));
        plaquinhaPronta(ctx, etiqueta, p.x + 3 * s, p.y - 52 * s - letraColheita, letraColheita, densidade);
      }
    }
  }

  /** Nome e dificuldade. Vai por cima de todas as figuras, para o bicho da terra da frente não tapar a letra. */
  function rotulo(ctx: CanvasRenderingContext2D, t: Territorio, densidade: number): void {
    if (t.capital) return; // a plaquinha já sai junto com o castelo
    const s = vista.escala;
    const p = paraTela(vista, t.x, t.y);
    if (p.x < -120 || p.y < -120 || p.x > quadro.largura + 120 || p.y > quadro.altura + 120) return;
    const letra = Math.min(16, Math.max(10.5, 15 * s));
    let linhas = nomesEmLinhas.get(t.nome);
    if (!linhas) {
      linhas = duasLinhas(t.nome);
      nomesEmLinhas.set(t.nome, linhas);
    }
    linhas.forEach((l, i) => letreiroPronto(ctx, l, p.x, p.y + 14 * s + letra * (0.8 + i), letra, "#fff6d8", false, densidade));
    if (t.nivel > 0 && t.dono !== JOGADOR) {
      // Dificuldade em elmos: 1 a 5.
      const lado = Math.max(4.2, 6.5 * s);
      const y = p.y + 14 * s + letra * (linhas.length + 0.7) + lado;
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

  /** Onde cada marcha foi desenhada: tocar nela abre a terra ameaçada. */
  const marchasNaTela = new Map<number, { x: number; y: number; raio: number; alvo: string }>();

  function origemCacheada(m: Marcha): Territorio {
    const chave = `${m.ia}|${m.alvo}`;
    let de = origensDasMarchas.get(chave);
    if (!de) {
      de = origemDaMarcha(state.world, m);
      origensDasMarchas.set(chave, de);
    }
    return de;
  }

  function filaDaMarcha(m: Marcha) {
    let fila = filasDasMarchas.get(m.id);
    if (!fila) {
      const vilao = vilaoDoChefe(m.ia);
      fila = [...servosDaTropa(vilao, m.tropa).map((x) => x.servo), vilao];
      filasDasMarchas.set(m.id, fila);
    }
    return fila;
  }

  function desenharMarcha(q: Tique, m: Marcha): void {
    const { ctx } = q;
    const de = origemCacheada(m);
    const a = paraTela(vista, de.x, de.y);
    const alvo = getTerritory(state.world, m.alvo);
    const b = paraTela(vista, alvo.x, alvo.y);
    const cor = corDe(m.ia);
    for (const [traco, largura] of [
      [VISUAL.tinta, 7],
      [cor, 4],
    ] as const) {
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
    // Na frente vai o vilão, e atrás os servos dele.
    const vilao = vilaoDoChefe(m.ia);
    const fila = filaDaMarcha(m);
    const altura = Math.max(38, 84 * vista.escala);
    marchasNaTela.set(m.id, { x, y: y - altura * 0.4, raio: Math.max(30, altura * 0.8), alvo: m.alvo });
    elipse(ctx, x, y, altura * (0.3 + fila.length * 0.24), altura * 0.15, "#a8281caa");
    fila.forEach((id, i) => {
      const lado = b.x < a.x ? -1 : 1;
      const onde = x + (i - (fila.length - 1) / 2) * altura * 0.6 * lado;
      desenharMovimento(ctx, id, "andar", quadroEm(id, "andar", q.calmo ? 0 : q.t + i * 170), onde, y, altura * (id === vilao ? 1 : 0.8), { densidade: q.densidade, virado: lado < 0 });
    });
    letreiroPronto(
      ctx,
      faltam === 0 ? "CHEGOU!" : `chega em ${faltam} ${faltam === 1 ? "turno" : "turnos"}`,
      x,
      y + altura * 0.24 + 12,
      14,
      "#ffd0c4",
      false,
      q.densidade,
    );
  }

  let folga: FolgaDaTela | null = null;
  let quadro: Quadro = { largura: 0, altura: 0, meioX: 0, meioY: 0 };
  let emCima: string | null = null;

  function desenhar(q: Tique): void {
    const { ctx, largura, altura } = q;
    const quer = o.folga?.() ?? { cima: 0, baixo: 0, esq: 0, dir: 0 };
    const k = folga && !q.calmo ? Math.min(1, q.dt / 110) : 1;
    folga ??= quer;
    folga = { cima: folga.cima + (quer.cima - folga.cima) * k, baixo: folga.baixo + (quer.baixo - folga.baixo) * k, esq: folga.esq + (quer.esq - folga.esq) * k, dir: folga.dir + (quer.dir - folga.dir) * k };
    quadro = {
      largura, altura,
      meioX: folga.esq + (largura - folga.esq - folga.dir) / 2,
      meioY: folga.cima + (altura - folga.cima - folga.baixo) / 2,
    };
    // A escala do mapa inteiro não muda quando o painel abre: só o centro anda.
    base = encaixar(largura, altura - 70, { mundo: mapa, folga: { cima: 6, baixo: 6, lados: 6 } });
    if (!camera) {
      // Celular: abre perto da vila, com letra legível, em vez da ilha inteira miudinha.
      const vila = state.world.territorios.find((t) => t.capital && t.dono === JOGADOR);
      const zoom = Math.max(1, VISUAL.mapa.escalaLegivel / base.escala);
      camera = zoom > 1.05 && vila ? { zoom, x: vila.x + 90, y: vila.y } : { zoom: 1, x: mapa.largura / 2, y: mapa.altura / 2 };
    }
    const zoomMax = Math.max(VISUAL.mapa.zoomMax, (VISUAL.mapa.escalaLegivel / base.escala) * 1.6);
    camera = prenderCamera(base, camera, quadro, zoomMax, SOBRA);
    vista = aplicarCamera(base, camera, quadro);

    const mundo = state.world;
    const noite = dayOrNight(mundo) === "noite";
    const chave = `${desenhoAtual}|${donosDoMapa}|${noite}`;
    if (terra?.chave !== chave) {
      const tela = terra?.tela ?? document.createElement("canvas");
      const detalhe = window.matchMedia?.("(pointer: coarse)").matches ? DETALHE_NO_TOQUE : DETALHE;
      tela.width = Math.round((mapa.largura + SOBRA * 2) * detalhe);
      tela.height = Math.round((mapa.altura + SOBRA * 2) * detalhe);
      const g = tela.getContext("2d")!;
      g.setTransform(detalhe, 0, 0, detalhe, SOBRA * detalhe, SOBRA * detalhe);
      pintarTerra(g);
      terra = { chave, tela, detalhe };
    }
    ctx.fillStyle = noite ? "#1b3161" : "#3685b0";
    ctx.fillRect(0, 0, largura, altura);
    const canto = paraTela(vista, -SOBRA, -SOBRA);
    // Só o pedaço visível da pintura: colar o mapa inteiro a cada quadro custa banda de memória no celular.
    const visA = paraMundo(vista, -4, -4);
    const visB = paraMundo(vista, largura + 4, altura + 4);
    const wx0 = Math.max(-SOBRA, Math.min(visA.x, visB.x));
    const wy0 = Math.max(-SOBRA, Math.min(visA.y, visB.y));
    const wx1 = Math.min(mapa.largura + SOBRA, Math.max(visA.x, visB.x));
    const wy1 = Math.min(mapa.altura + SOBRA, Math.max(visA.y, visB.y));
    if (wx1 > wx0 && wy1 > wy0) {
      ctx.drawImage(
        terra.tela,
        (wx0 + SOBRA) * terra.detalhe,
        (wy0 + SOBRA) * terra.detalhe,
        (wx1 - wx0) * terra.detalhe,
        (wy1 - wy0) * terra.detalhe,
        canto.x + (wx0 + SOBRA) * vista.escala,
        canto.y + (wy0 + SOBRA) * vista.escala,
        (wx1 - wx0) * vista.escala,
        (wy1 - wy0) * vista.escala,
      );
    } else {
      ctx.drawImage(
        terra.tela,
        canto.x,
        canto.y,
        (mapa.largura + SOBRA * 2) * vista.escala,
        (mapa.altura + SOBRA * 2) * vista.escala,
      );
    }

    ctx.lineJoin = "round";
    for (const t of mundo.territorios) {
      if (!atacaveis.has(t.id) || !naTela(t.id)) continue;
      caminho(ctx, contornos[t.id]!);
      for (const [cor, l] of [
        ["#ffe14d40", 16],
        ["#3a2206", 6.5],
        ["#ffe14d", 3.6],
      ] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = Math.max(l * 0.6, l * vista.escala) + (q.calmo ? 0 : 0.8 + Math.sin(q.t / 380) * 0.8);
        ctx.stroke();
      }
    }
    // Terra minha com marcha a caminho: contorno vermelho que pulsa.
    for (const { alvo } of mundo.marchas) {
      if (!naTela(alvo)) continue;
      caminho(ctx, contornos[alvo]!);
      for (const [cor, l] of [["#e0301e55", 18], ["#4a0d06", 8], ["#ff4a34", 4.6]] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = Math.max(l * 0.6, l * vista.escala) + (q.calmo ? 0 : 1.2 + Math.sin(q.t / 240) * 1.2);
        ctx.stroke();
      }
    }
    if (emCima && emCima !== escolhido && celulas[emCima] && naTela(emCima)) {
      caminho(ctx, contornos[emCima]!);
      ctx.fillStyle = "#ffffff26";
      ctx.fill();
      ctx.strokeStyle = "#ffffffaa";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (escolhido && celulas[escolhido] && naTela(escolhido)) {
      caminho(ctx, contornos[escolhido]!);
      ctx.fillStyle = "#ffffff30";
      ctx.fill();
      for (const [cor, l] of [
        [VISUAL.tinta, 7],
        ["#ffffff", 4],
      ] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = l;
        ctx.stroke();
      }
    }
    // Castelos primeiro: a bandeira de uma capital não pode cobrir o nome da terra de trás.
    for (const t of ordemFiguras) figura(ctx, t, q.densidade, q.calmo ? 0 : q.t);
    for (const t of mundo.territorios) rotulo(ctx, t, q.densidade);
    marchasNaTela.clear();
    for (const m of mundo.marchas) desenharMarcha(q, m);
    if (!q.calmo) {
      const c = tintas(noite);
      for (let i = 0; i < 3; i++) {
        const p = paraTela(vista, ((q.t / (90 + i * 30) + i * 430) % (mapa.largura + 300)) - 150, 90 + i * mapa.altura * 0.36);
        elipse(ctx, p.x + 26 * vista.escala, p.y + 62 * vista.escala, 62 * vista.escala, 13 * vista.escala, "#1a24401c");
        // Em cima da ilha a nuvem quase some, para não tapar nome de terra.
        const m = paraMundo(vista, p.x, p.y);
        const longe = Math.min(
          1,
          Math.max(0, Math.hypot((m.x / mapa.largura - 0.5) / 0.56, (m.y / mapa.altura - 0.5) / 0.6) - 0.85) * 4,
        );
        nuvemRica(ctx, p.x, p.y, vista.escala * 1.3, c, 0.12 + longe * 0.75);
      }
    }
  }

  const territorioEm = (px: number, py: number): string | null => {
    for (const m of marchasNaTela.values()) if (Math.hypot(px - m.x, py - m.y) < m.raio) return m.alvo;
    const p = paraMundo(vista, px, py);
    return state.world.territorios.find((t) => dentro(p, celulas[t.id]!))?.id ?? null;
  };

  const aproximar = (fator: number, x: number, y: number) => {
    if (!camera) return;
    const zoomMax = Math.max(VISUAL.mapa.zoomMax, (VISUAL.mapa.escalaLegivel / base.escala) * 1.6);
    camera = zoomNoPonto(base, camera, fator, x, y, quadro, zoomMax, SOBRA);
  };
  const andarPeloMapa = (dx: number, dy: number) => {
    if (camera) camera = { ...camera, x: camera.x - dx / vista.escala, y: camera.y - dy / vista.escala };
  };
  const palco = criarPalco(canvas, {
    desenhar,
    aoTocar(x, y) {
      escolhido = territorioEm(x, y);
      o.aoEscolher?.(escolhido);
    },
    aoMover: andarPeloMapa,
    aoAproximar: aproximar,
    temAlgo: (x, y) => {
      const id = territorioEm(x, y);
      if (id !== emCima) emCima = id;
      o.aoPassar?.(id, x, y);
      return id !== null;
    },
  });

  const saiu = () => { emCima = null; o.aoPassar?.(null, 0, 0); };
  canvas.addEventListener("pointerleave", saiu);
  return {
    atualizar,
    escolher: (id) => void (escolhido = id),
    focar(id) {
      const t = getTerritory(state.world, id);
      escolhido = id;
      camera = { zoom: Math.max(camera?.zoom ?? 1, 0.9 / base.escala), x: t.x, y: t.y };
    },
    andar: andarPeloMapa,
    aproximar: (fator) => aproximar(fator, quadro.meioX, quadro.meioY),
    destruir: () => { canvas.removeEventListener("pointerleave", saiu); palco.destruir(); },
  };
}
