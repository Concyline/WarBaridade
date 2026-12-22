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
import { acaso, arvore, bandeira, criarCache, elipse, letreiro, nuvem, pedra, plaquinha, poteDeMel } from "./desenho";
import { criarPalco, type Tique } from "./palco";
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

export function criarCenaMapa(canvas: HTMLCanvasElement, inicial: GameWithWorld, o: OpcoesCenaMapa = {}): CenaMapa {
  void carregarSprites();
  const terra = criarCache();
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

  function enfeites(ctx: CanvasRenderingContext2D, t: Territorio, noite: boolean): void {
    const s = vista.escala;
    const n = Math.round(t.x * 7 + t.y);
    // Em volta do centro, nunca em cima do retrato e do nome.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + acaso(n) * 6;
      const mundo = { x: t.x + Math.cos(a) * 64, y: t.y + Math.sin(a) * 52 };
      if (!dentro(mundo, celulas[t.id]!)) continue;
      const p = paraTela(vista, mundo.x, mundo.y);
      if (t.terreno === "floresta") arvore(ctx, p.x, p.y, s * 0.9, noite, i);
      else if (t.terreno === "forte") {
        if (i % 2) pedra(ctx, p.x, p.y, s * 1.3);
        else {
          ctx.fillStyle = "#8a5a2c";
          for (const d of [-9, 0, 9]) ctx.fillRect(p.x + (d - 3) * s, p.y - 15 * s, 6 * s, 16 * s);
        }
      } else if (t.terreno === "mel") {
        if (i % 2 === 0) poteDeMel(ctx, p.x, p.y, 9 * s);
      } else if (i % 2) {
        for (const d of [-7, 0, 7]) {
          ctx.fillStyle = "#e6c14f";
          ctx.fillRect(p.x + d * s, p.y - 10 * s, 2.5 * s, 10 * s);
          elipse(ctx, p.x + (d + 1.2) * s, p.y - 11 * s, 2.6 * s, 4.5 * s, "#f2d774");
        }
      }
    }
  }

  function pintarTerra(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const mundo = state.world;
    const noite = dayOrNight(mundo) === "noite";
    const mar = ctx.createLinearGradient(0, 0, 0, h);
    mar.addColorStop(0, noite ? "#1f3a63" : "#58b1cf");
    mar.addColorStop(1, noite ? "#17294c" : "#3b8db5");
    ctx.fillStyle = mar;
    ctx.fillRect(0, 0, w, h);
    ctx.lineJoin = "round";
    caminho(ctx, ILHA);
    for (const [praia, cor] of [[76, "#ffffff1f"], [52, "#ffffff38"], [26, noite ? "#a8976f" : "#ecd9a0"]] as const) {
      ctx.strokeStyle = cor;
      ctx.lineWidth = praia * vista.escala;
      ctx.stroke();
    }
    for (const t of mundo.territorios) {
      caminho(ctx, celulas[t.id]!);
      ctx.fillStyle = noite ? "#5d7a55" : "#a5c66b";
      ctx.fill();
      ctx.fillStyle = `${corDoDono(mundo, t.dono)}${t.dono === null ? "66" : "c4"}`;
      ctx.fill();
      ctx.strokeStyle = "#3b221499";
      ctx.lineWidth = Math.max(1.2, 3 * vista.escala);
      ctx.setLineDash([9 * vista.escala, 6 * vista.escala]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const t of mundo.territorios) if (!t.capital) enfeites(ctx, t, noite);
  }

  function castelo(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, cor: string, t: number): void {
    elipse(ctx, x, y + 2 * s, 38 * s, 10 * s, "#0003");
    ctx.strokeStyle = VISUAL.tinta;
    ctx.lineWidth = Math.max(1, 2.2 * s);
    const bloco = (dx: number, w: number, h: number, tom: string) => {
      ctx.fillStyle = tom;
      ctx.beginPath();
      ctx.moveTo(x + dx * s, y);
      ctx.lineTo(x + dx * s, y - h * s);
      const dente = w / 5;
      for (let i = 0; i < 5; i++) {
        const topo = y - (h + (i % 2 ? 0 : 6)) * s;
        ctx.lineTo(x + (dx + i * dente) * s, topo);
        ctx.lineTo(x + (dx + (i + 1) * dente) * s, topo);
      }
      ctx.lineTo(x + (dx + w) * s, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    bloco(-32, 18, 34, "#a89f8d");
    bloco(14, 18, 34, "#a89f8d");
    bloco(-17, 34, 46, "#bab09c");
    ctx.fillStyle = "#5a3519";
    ctx.beginPath();
    ctx.arc(x, y - 12 * s, 8 * s, Math.PI, 0);
    ctx.lineTo(x + 8 * s, y);
    ctx.lineTo(x - 8 * s, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    bandeira(ctx, x, y - 50 * s, s, cor, t);
  }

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
    if (bicho) desenharBicho(ctx, bicho, "parado", p.x - 4 * s, p.y + 2 * s, { altura: Math.max(24, 46 * s), densidade });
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
      const pulo = q.calmo ? 0 : Math.abs(Math.sin(q.t / 130 + i)) * 4;
      desenharBicho(ctx, id, "correndo", x + (i - (fila.length - 1) / 2) * altura * 0.55, y - pulo, { altura, densidade: q.densidade, virado: b.x < a.x });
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
    const chave = `${mundo.seed}|${donos}|${dayOrNight(mundo)}|${vista.escala.toFixed(4)}|${vista.dx.toFixed(1)}|${vista.dy.toFixed(1)}`;
    terra(ctx, chave, largura, altura, q.densidade, (g) => pintarTerra(g, largura, altura));

    ctx.lineJoin = "round";
    for (const t of mundo.territorios) {
      if (!atacaveis.has(t.id)) continue;
      caminho(ctx, celulas[t.id]!);
      for (const [cor, l] of [[VISUAL.tinta, 9], ["#ffe14d", 5]] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = Math.max(l * 0.6, l * vista.escala) + (q.calmo ? 0 : 0.8 + Math.sin(q.t / 380) * 0.8);
        ctx.stroke();
      }
    }
    if (escolhido && celulas[escolhido]) {
      caminho(ctx, celulas[escolhido]!);
      ctx.fillStyle = "#ffffff30";
      ctx.fill();
      for (const [cor, l] of [[VISUAL.tinta, 7], ["#ffffff", 4]] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = l;
        ctx.stroke();
      }
    }
    for (const t of [...mundo.territorios].sort((a, b) => a.y - b.y)) rotulo(ctx, t, q.densidade, q.calmo ? 0 : q.t);
    for (const m of mundo.marchas) desenharMarcha(q, m);
    if (!q.calmo) {
      for (let i = 0; i < 3; i++) {
        const p = paraTela(vista, ((q.t / (90 + i * 30) + i * 430) % 1_300) - 150, 90 + i * 250);
        nuvem(ctx, p.x, p.y, vista.escala * 1.5, dayOrNight(mundo) === "noite" ? "#8088b022" : "#ffffff33");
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
