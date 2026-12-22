/**
 * Cena da aldeia: prédios que crescem com o nível, obra com andaime e barra, tropa trabalhando,
 * de guarda ou com fome. Só lê o GameState.
 *
 *   const cena = criarCenaAldeia(canvas, state, { aoTocarPredio: (id) => abrirPredio(id) });
 *   cena.atualizar(novoState);   // toda vez que o state mudar; ela percebe obra e treino prontos
 */
import { calculateRates, BUILDING_IDS, BUILDINGS, getQueues, SPECIES_IDS, type BuildingId, type GameState, type SpeciesId } from "../core/game";
import { jobProgress } from "../core/village";
import { dayOrNight } from "../core/world";
import type { DiaOuNoite } from "../core/battle";
import { audio } from "../audio/audio";
import { acaso, arvore, barra, criarCache, elipse, estrela, letreiro, nuvem, pedra, plaquinha } from "./desenho";
import { criarPalco, type Tique } from "./palco";
import { imagemDoPredio, PROPORCAO } from "./predios";
import { carregarSprites, desenharBicho, SPRITES, type QuadroId } from "./sprites";
import { VISUAL } from "./visual";

export interface OpcoesCenaAldeia {
  aoTocarPredio?(id: BuildingId): void;
  aoTocarBicho?(id: SpeciesId): void;
  /** Sem isto, segue o mundo (dayOrNight) ou fica de dia. */
  diaOuNoite?: DiaOuNoite;
  /** Relógio para as barras de obra. Use o do servidor se ele for diferente. */
  agora?(): Date;
}

export interface CenaAldeia {
  atualizar(state: GameState): void;
  destruir(): void;
}

/** Lugar de cada prédio: x e y da base (0 a 1 da tela) e tamanho relativo. */
type Lotes = Record<BuildingId, readonly [number, number, number]>;
export const LOTES_DEITADO: Lotes = {
  farm: [0.11, 0.72, 0.95], sawmill: [0.29, 0.6, 0.82], commandCenter: [0.5, 0.66, 1.25],
  barracks: [0.71, 0.6, 0.88], mint: [0.89, 0.72, 0.92], housing: [0.31, 0.9, 0.88],
};
export const LOTES_EM_PE: Lotes = {
  commandCenter: [0.5, 0.47, 1.2], sawmill: [0.18, 0.55, 0.8], barracks: [0.82, 0.55, 0.85],
  farm: [0.2, 0.76, 0.92], mint: [0.8, 0.76, 0.9], housing: [0.5, 0.92, 0.88],
};

interface Morador { especie: SpeciesId; tipo: "trabalha" | "guarda" }

/** Quem aparece passeando. O resto da tropa conta nos números da tela, não no desenho. */
export function moradores(state: GameState): Morador[] {
  const { bichosPorEspecie, guardasPorEspecie } = VISUAL.aldeia;
  return SPECIES_IDS.flatMap((especie): Morador[] => {
    const g = state.troops[especie];
    const varios = (n: number, tipo: Morador["tipo"]) => Array.from({ length: n }, () => ({ especie, tipo }));
    return [
      ...varios(Math.min(bichosPorEspecie, g.working), "trabalha"),
      ...varios(g.standbyMode === "ready" ? Math.min(guardasPorEspecie, g.count - g.working) : 0, "guarda"),
    ];
  });
}

export interface Mudancas { prontos: BuildingId[]; chegou: SpeciesId[] }

/** O que mudou de um state para o outro, para festejar na tela. */
export function mudancas(antes: GameState, depois: GameState): Mudancas {
  const treinando = new Set(getQueues(antes).train.map((j) => j.species));
  return {
    prontos: BUILDING_IDS.filter((id) => depois.buildings[id] > antes.buildings[id]),
    // Só festeja treino: bicho capturado chega pela tela de batalha.
    chegou: SPECIES_IDS.filter((id) => depois.troops[id].count > antes.troops[id].count && treinando.has(id)),
  };
}

/** Um bicho andando. Posição de 0 a 1 na rua. */
interface Passo { x: number; faixa: number; dir: 1 | -1; veloz: number; pausaMs: number; puloMs: number }

const nomeDo = (id: BuildingId) => BUILDINGS.find((b) => b.id === id)!.name;

export function criarCenaAldeia(canvas: HTMLCanvasElement, inicial: GameState, o: OpcoesCenaAldeia = {}): CenaAldeia {
  void carregarSprites();
  const fundo = criarCache();
  let state = inicial;
  let gente = moradores(inicial);
  let fome = calculateRates(inicial).hunger;
  const passos = new Map<string, Passo>();
  let festas: Array<{ predio: BuildingId; t: number }> = [];
  let alvos: Array<{ x: number; y: number; w: number; h: number; tocar(): void }> = [];

  function atualizar(novo: GameState): void {
    const { prontos, chegou } = mudancas(state, novo);
    const obrasNovas = getQueues(novo).build.length > getQueues(state).build.length;
    state = novo;
    gente = moradores(novo);
    fome = calculateRates(novo).hunger;
    if (obrasNovas) audio.efeito("construcao");
    if (chegou.length) audio.efeito("treinoPronto");
    if (prontos.length) audio.efeito("obraPronta");
    festas.push(...prontos.map((predio) => ({ predio, t: 0 })));
  }

  function pintarFundo(g: CanvasRenderingContext2D, w: number, h: number, noite: boolean, emPe: boolean): void {
    const horizonte = h * (emPe ? 0.3 : 0.42);
    const ceu = g.createLinearGradient(0, 0, 0, horizonte * 1.2);
    ceu.addColorStop(0, noite ? "#1d2750" : "#4fa9dc");
    ceu.addColorStop(1, noite ? "#5a4a80" : "#fbe3a6");
    g.fillStyle = ceu;
    g.fillRect(0, 0, w, h);
    if (noite) {
      for (let i = 0; i < 50; i++) elipse(g, acaso(i) * w, acaso(i + 90) * horizonte, 0.9, 0.9, "#fff6cf");
    }
    elipse(g, w * 0.86, h * 0.12, 21, 21, noite ? "#fff6cf" : "#fff3b8");
    if (noite) elipse(g, w * 0.86 - 8, h * 0.12 - 4, 18, 18, "#2b3160");
    const morro = (base: number, alto: number, f: number, fase: number, cor: string) => {
      g.fillStyle = cor;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, base + (Math.sin(x * f + fase) + Math.sin(x * f * 2.3 + fase) * 0.4) * alto);
      g.lineTo(w, h);
      g.fill();
    };
    morro(horizonte - 4, 16, 0.009, 1, noite ? "#3a4270" : "#9ec3a0");
    morro(horizonte + 18, 10, 0.013, 3, noite ? "#2f4a4a" : "#7fae5c");
    const mata = horizonte + h * 0.06;
    for (let i = 0; i < w / 24; i++) arvore(g, i * 24 + acaso(i) * 14, mata + acaso(i + 40) * 12, 0.75 + acaso(i + 70) * 0.35, noite, i);
    g.fillStyle = noite ? "#3a5a3a" : "#8cbf55";
    g.fillRect(0, mata + 10, w, h);
    const rua = noite ? "#6b5a4a" : "#d9b777";
    const meio = h * (emPe ? 0.66 : 0.8);
    elipse(g, w / 2, meio, w * 0.47, h * (emPe ? 0.16 : 0.12), rua);
    g.fillStyle = rua;
    g.fillRect(w * 0.46, meio, w * 0.08, h);
    for (let i = 0; i < 26; i++) {
      const x = acaso(i + 200) * w;
      const y = mata + 26 + acaso(i + 300) * (h - mata - 30);
      if (i % 6 === 0) pedra(g, x, y, 0.8);
      else for (const d of [-3, 0, 3]) elipse(g, x + d, y - Math.abs(d) * 0.4, 1.3, 1.3, i % 2 ? "#fff3cd" : noite ? "#8f7fb0" : "#f2a0a0");
    }
  }

  function desenharObra(q: Tique, x: number, y: number, larg: number, alt: number, parte: number, espera: boolean): void {
    const { ctx } = q;
    ctx.strokeStyle = "#8a5a2c";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const k of [-0.44, 0, 0.44]) {
      ctx.moveTo(x + larg * k, y);
      ctx.lineTo(x + larg * k, y - alt * 0.82);
    }
    for (const k of [0.28, 0.56, 0.8]) {
      ctx.moveTo(x - larg * 0.48, y - alt * k);
      ctx.lineTo(x + larg * 0.48, y - alt * k);
    }
    ctx.stroke();
    if (espera) {
      letreiro(ctx, "na fila", x, y - alt - 6, 12, "#ffe9b0", false);
      return;
    }
    if (!q.calmo) {
      const bate = (q.t / 420) % 1;
      if (bate < 0.35) estrela(ctx, x + larg * 0.3, y - alt * 0.5, 5 + bate * 16, "#ffe27a", bate * 3);
    }
    barra(ctx, x, y - alt - 8, larg * 0.8, parte, "#f2b632", 7);
  }

  function desenhar(q: Tique): void {
    const { ctx, largura: w, altura: h } = q;
    const emPe = h > w * 1.05;
    const noite = (o.diaOuNoite ?? (state.world ? dayOrNight(state.world) : "dia")) === "noite";
    const agora = o.agora?.() ?? new Date();
    fundo(ctx, `${noite}|${emPe}`, w, h, q.densidade, (g) => pintarFundo(g, w, h, noite, emPe));
    const t = q.calmo ? 0 : q.t / 1_000;
    const corNuvem = noite ? "#6f6a9c99" : "#ffffffcc";
    nuvem(ctx, ((t * 6) % (w + 160)) - 80, h * 0.1, 1, corNuvem);
    nuvem(ctx, ((t * 4 + w * 0.6) % (w + 160)) - 80, h * 0.2, 0.7, corNuvem);

    alvos = [];
    const lotes = emPe ? LOTES_EM_PE : LOTES_DEITADO;
    const unidade = emPe ? Math.min(w / 3, h * 0.2) : Math.min(w / 5.2, h * 0.46);
    const obras = getQueues(state).build;
    const itens: Array<{ y: number; pintar(): void }> = [];

    for (const id of BUILDING_IDS) {
      const [lx, ly, tam] = lotes[id];
      const x = lx * w;
      const y = ly * h;
      const nivel = state.buildings[id];
      const festa = festas.find((f) => f.predio === id);
      const pula = festa ? 1 + Math.sin(Math.min(1, festa.t / 450) * Math.PI) * 0.16 : 1;
      const larg = unidade * tam * (0.84 + Math.min(nivel, 10) * 0.026);
      const alt = (larg / PROPORCAO) * pula;
      itens.push({
        y,
        pintar: () => {
          elipse(ctx, x + larg * 0.05, y, larg * 0.52, larg * 0.1, "#0003");
          const im = imagemDoPredio(id, nivel);
          if (im) ctx.drawImage(im, x - larg / 2, y - alt * 0.95, larg, alt);
          if (noite) {
            const luz = ctx.createRadialGradient(x, y - alt * 0.2, 0, x, y - alt * 0.2, larg * 0.4);
            luz.addColorStop(0, "#ffdf7e80");
            luz.addColorStop(1, "#ffdf7e00");
            elipse(ctx, x, y - alt * 0.2, larg * 0.4, larg * 0.4, luz);
          }
          const obra = obras.find((j) => j.building === id);
          if (obra) {
            const { progress, waiting } = jobProgress(obra, agora);
            desenharObra(q, x, y, larg, alt * 0.95, progress, waiting);
          }
        },
      });
      alvos.push({ x: x - larg / 2, y: y - alt, w: larg, h: alt + 20, tocar: () => o.aoTocarPredio?.(id) });
    }

    const contagem = new Map<string, number>();
    const vivos = new Set<string>();
    let guardas = 0;
    for (const m of gente) {
      const n = contagem.get(m.especie + m.tipo) ?? 0;
      contagem.set(m.especie + m.tipo, n + 1);
      const chave = `${m.especie}:${m.tipo}:${n}`;
      vivos.add(chave);
      let p = passos.get(chave);
      if (!p) {
        const r = acaso(passos.size * 13 + n * 7 + m.especie.length);
        p = { x: 0.08 + r * 0.84, faixa: acaso(passos.size * 31 + n + 9), dir: r < 0.5 ? -1 : 1, veloz: 0.02 + acaso(n + m.especie.length * 5) * 0.022, pausaMs: r * 2_000, puloMs: 0 };
        passos.set(chave, p);
      }
      p.puloMs = Math.max(0, p.puloMs - q.dt);
      const altura = Math.max(30, unidade * 0.34) * (SPRITES[m.especie].tamanho / 80);
      let x: number;
      let y: number;
      let quadro: QuadroId;
      let virado = false;
      if (m.tipo === "guarda") {
        // Prontos para a guerra: em fila na frente do Quartel.
        const [qx, qy] = lotes.barracks;
        const i = guardas++;
        x = qx * w + ((i % 3) - (emPe ? 2.1 : 1)) * unidade * 0.3;
        y = qy * h + 24 + unidade * (0.22 + Math.floor(i / 3) * 0.24);
        quadro = fome ? "tonto" : "parado";
        virado = i % 3 === 2;
      } else {
        const anda = !q.calmo && !fome && p.pausaMs <= 0 && p.puloMs <= 0;
        if (anda) p.x += (p.dir * p.veloz * q.dt) / 1_000;
        else p.pausaMs -= q.dt;
        if (p.x < 0.06) p.dir = 1;
        if (p.x > 0.94) p.dir = -1;
        // De vez em quando alguém para no meio da rua. Ninguém é de ferro.
        if (anda && Math.random() < q.dt / 9_000) p.pausaMs = 900 + Math.random() * 1_600;
        x = p.x * w;
        y = h * (emPe ? 0.6 + p.faixa * 0.22 : 0.74 + p.faixa * 0.2);
        quadro = fome ? "tonto" : anda ? "correndo" : "parado";
        virado = p.dir < 0;
      }
      if (p.puloMs > 0) quadro = "festa";
      const passo = p;
      itens.push({
        y,
        pintar: () => {
          const pulo = passo.puloMs > 0 ? Math.abs(Math.sin(passo.puloMs / 130)) * 16 : quadro === "correndo" ? Math.abs(Math.sin(q.t / 150 + passo.faixa * 9)) * 3 : 0;
          desenharBicho(ctx, m.especie, quadro, x, y - pulo, { altura, densidade: q.densidade, virado });
        },
      });
      alvos.push({
        x: x - Math.max(22, altura * 0.45), y: y - Math.max(44, altura), w: Math.max(44, altura * 0.9), h: Math.max(44, altura),
        tocar: () => {
          passo.puloMs = 850;
          audio.especie(m.especie);
          o.aoTocarBicho?.(m.especie);
        },
      });
    }
    for (const chave of passos.keys()) if (!vivos.has(chave)) passos.delete(chave);

    itens.sort((a, b) => a.y - b.y);
    for (const item of itens) item.pintar();

    if (noite) {
      ctx.fillStyle = "#141a4a2e";
      ctx.fillRect(0, 0, w, h);
    }
    const letra = w < 520 ? 11 : 13;
    for (const id of BUILDING_IDS) {
      const [lx, ly] = lotes[id];
      plaquinha(ctx, `${nomeDo(id)} · ${state.buildings[id]}`, lx * w, ly * h + 2, letra);
    }
    for (const f of festas) {
      f.t += q.dt;
      const [lx, ly] = lotes[f.predio];
      const k = f.t / 1_700;
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const r = Math.min(1, f.t / 500) * unidade * 0.6;
        estrela(ctx, lx * w + Math.cos(a) * r, ly * h - unidade * 0.5 + Math.sin(a) * r * 0.7, 9, "#ffd84d", k * 4 + i);
      }
      letreiro(ctx, `Nível ${state.buildings[f.predio]}!`, lx * w, ly * h - unidade * (0.75 + k * 0.3), 24, "#ffe27a");
      ctx.globalAlpha = 1;
    }
    festas = festas.filter((f) => f.t < 1_700);
    if (fome) letreiro(ctx, "A tropa está com fome!", w / 2, h * 0.07 + 14, Math.min(24, w / 16), "#ffb09a");
  }

  /** O que foi desenhado por último está na frente: procura de trás para a frente da lista. */
  const alvoEm = (x: number, y: number) => {
    for (let i = alvos.length - 1; i >= 0; i--) {
      const a = alvos[i]!;
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) return a;
    }
    return null;
  };

  const palco = criarPalco(canvas, {
    desenhar,
    aoTocar: (x, y) => alvoEm(x, y)?.tocar(),
    temAlgo: (x, y) => alvoEm(x, y) !== null,
  });
  return { atualizar, destruir: () => palco.destruir() };
}
