/**
 * Cena da aldeia: prédios que crescem com o nível, obra com andaime e barra, tropa trabalhando,
 * de guarda ou com fome. Só lê o GameState.
 *
 *   const cena = criarCenaAldeia(canvas, state, { aoTocarPredio: (id) => abrirPredio(id) });
 *   cena.atualizar(novoState);   // toda vez que o state mudar; ela percebe obra e treino prontos
 */
import { calculateRates, BUILDING_IDS, BUILDINGS, getQueues, SPECIES_IDS, type BuildingId, type GameState, type SpeciesId } from "../core/game";
import { comHerois, nivelDoHeroi } from "../core/base";
import { jobProgress } from "../core/village";
import { dayOrNight } from "../core/world";
import type { DiaOuNoite } from "../core/battle";
import { audio } from "../audio/audio";
import { andar, balancar, festejar, respirar, trocar, type Movimento } from "./animacao";
import { acaso, barra, criarCache, elipse, estrela, letreiro, plaquinha } from "./desenho";
import { criarPalco, type Tique } from "./palco";
import {
  barrilzinho, carvalho, cerca, clareira, estradas, feno, florzinha, mata, moitaRica, nuvemRica, pinceladas, pinheiro, poco, rocha, serra, sombra,
  tintas, tufo, vinheta,
} from "./pintura";
import { imagemDoPredio, pecasDo, PROPORCAO } from "./predios";
import { carregarSprites, desenharBicho, SPRITES, type QuadroId } from "./sprites";
import { VISUAL } from "./visual";

export interface OpcoesCenaAldeia {
  aoTocarPredio?(id: BuildingId): void;
  aoTocarBicho?(id: SpeciesId): void;
  /** Com isto, os seis heróis ficam na frente da vila, cada um no seu posto. */
  aoTocarHeroi?(id: SpeciesId): void;
  /** Sem isto, segue o mundo (dayOrNight) ou fica de dia. */
  diaOuNoite?: DiaOuNoite;
  /** Sem o nome dos prédios: a vila vira paisagem, atrás do menu. */
  semPlacas?: boolean;
  /** Relógio para as barras de obra. Use o do servidor se ele for diferente. */
  agora?(): Date;
}

export interface CenaAldeia {
  atualizar(state: GameState): void;
  /** Anel no chão embaixo do herói com a ficha aberta. */
  escolher(id: SpeciesId | null): void;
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

/** Posto de cada herói, na beira de baixo da vila: x, y (0 a 1 da tela) e se olha para a esquerda. */
type Postos = Record<SpeciesId, readonly [number, number, boolean]>;
const POSTOS_DEITADO: Postos = {
  ovelha: [0.08, 0.95, false], coruja: [0.18, 0.93, false], galinha: [0.44, 0.95, false],
  lobo: [0.56, 0.95, true], javali: [0.69, 0.95, true], urso: [0.83, 0.96, true],
};
const POSTOS_EM_PE: Postos = {
  ovelha: [0.1, 0.87, false], coruja: [0.24, 0.93, false], galinha: [0.12, 0.975, false],
  lobo: [0.7, 0.975, true], javali: [0.93, 0.855, true], urso: [0.88, 0.98, true],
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
interface Passo { x: number; faixa: number; dir: 1 | -1; veloz: number; pausaMs: number; puloMs: number; quadro: QuadroId; trocaMs: number }

const nomeDo = (id: BuildingId) => BUILDINGS.find((b) => b.id === id)!.name;

export function criarCenaAldeia(canvas: HTMLCanvasElement, inicial: GameState, o: OpcoesCenaAldeia = {}): CenaAldeia {
  void carregarSprites();
  const fundo = criarCache();
  let state = inicial;
  let gente = moradores(inicial);
  let fome = calculateRates(inicial).hunger;
  let escolhido: SpeciesId | null = null;
  const alegrias = new Map<SpeciesId, number>();
  const passos = new Map<string, Passo>();
  let festas: Array<{ predio: BuildingId; t: number }> = [];
  let alvos: Array<{ x: number; y: number; w: number; h: number; tocar(): void }> = [];

  const unidadeDe = (w: number, h: number, emPe: boolean) => (emPe ? Math.min(w / 2.7, h * 0.23) : Math.min(w / 4.7, h * 0.5));

  function atualizar(novo: GameState): void {
    const { prontos, chegou } = mudancas(state, novo);
    const antes = comHerois(state).herois;
    const depois = comHerois(novo).herois;
    for (const id of SPECIES_IDS) if (nivelDoHeroi(depois[id]) > nivelDoHeroi(antes[id]) || depois[id].classe !== antes[id].classe) alegrias.set(id, 1_300);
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
    const c = tintas(noite);
    const lotes = emPe ? LOTES_EM_PE : LOTES_DEITADO;
    const s = Math.max(0.7, Math.min(1.5, h / 440));
    const horizonte = h * (emPe ? 0.27 : 0.36);
    const ceu = g.createLinearGradient(0, 0, 0, horizonte * 1.1);
    ceu.addColorStop(0, c.ceu[0]);
    ceu.addColorStop(0.6, c.ceu[1]);
    ceu.addColorStop(1, c.ceu[2]);
    g.fillStyle = ceu;
    g.fillRect(0, 0, w, h);
    const [sx, sy] = [w * 0.86, h * 0.13];
    if (noite) for (let i = 0; i < 90; i++) elipse(g, acaso(i) * w, acaso(i + 90) * horizonte, 0.5 + acaso(i + 7), 0.5 + acaso(i + 7), "#fff6cf");
    const brilho = g.createRadialGradient(sx, sy, 10, sx, sy, 260 * s);
    brilho.addColorStop(0, noite ? "#cfd8ff66" : "#fff6c8dd");
    brilho.addColorStop(0.3, noite ? "#cfd8ff2e" : "#fff6c866");
    brilho.addColorStop(0.65, noite ? "#cfd8ff0f" : "#fff6c81f");
    brilho.addColorStop(1, "#fff6c800");
    g.fillStyle = brilho;
    g.fillRect(0, 0, w, horizonte * 1.3);
    elipse(g, sx, sy, 20 * s, 20 * s, c.sol);
    if (noite) for (const [dx, dy, r] of [[-6, -4, 4], [5, 3, 5], [3, -8, 2.5]] as const) elipse(g, sx + dx * s, sy + dy * s, r * s, r * s, "#dcd3ac");

    serra(g, w, horizonte + 14 * s, h * 0.2, c, 4);
    mata(g, w, horizonte + 14 * s, 22 * s, c, 2, s * 0.62);
    const campo = horizonte + 30 * s;
    const grama = g.createLinearGradient(0, campo - 12, 0, h);
    grama.addColorStop(0, c.grama[1]);
    grama.addColorStop(0.5, c.grama[0]);
    grama.addColorStop(1, c.grama[2]);
    g.fillStyle = grama;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) g.lineTo(x, campo + Math.sin(x * 0.008 + 1) * 5 * s);
    g.lineTo(w, h);
    g.fill();
    pinceladas(g, 0, campo + 6, w, h - campo, Math.round((w * h) / 620), c.grama, 9 * s, 11, 0.32);

    // A praça fica no meio e cada prédio tem o seu caminho até ela.
    const praca: readonly [number, number] = [w * 0.5, h * (emPe ? 0.67 : 0.81)];
    const trilhas = BUILDING_IDS.map((id) => {
      const [lx, ly] = lotes[id];
      const de: readonly [number, number] = [lx * w - (id === "commandCenter" || id === "mint" ? 0 : unidadeDe(w, h, emPe) * 0.12), ly * h - 2];
      return { largura: 20 * s, pontos: [de, [de[0] * 0.75 + praca[0] * 0.25, de[1] + 14 * s], [de[0] * 0.35 + praca[0] * 0.65, praca[1] + (de[1] > praca[1] ? 6 : -4) * s], praca] as const };
    });
    estradas(g, [
      ...trilhas,
      { largura: 34 * s, pontos: [[-20, h * (emPe ? 0.7 : 0.86)], [w * 0.22, h * (emPe ? 0.68 : 0.83)], praca, [w * 0.78, h * (emPe ? 0.68 : 0.83)], [w + 20, h * (emPe ? 0.7 : 0.87)]] },
      { largura: 32 * s, pontos: [praca, [w * (emPe ? 0.62 : 0.56), h * 0.92], [w * (emPe ? 0.75 : 0.6), h + 20]] },
    ], c);
    clareira(g, praca[0], praca[1], w * (emPe ? 0.3 : 0.17), h * (emPe ? 0.055 : 0.085), c, 3);

    for (let i = 0; i < 70; i++) {
      const x = acaso(i + 200) * w;
      const y = campo + 22 * s + acaso(i + 300) * (h - campo - 26 * s);
      if (Math.abs(y - praca[1]) < h * 0.06) continue; // a rua fica limpa
      if (i % 11 === 0) rocha(g, x, y, s * 0.55, c, i);
      else if (i % 3 === 0) for (const d of [-5, 0, 5]) florzinha(g, x + d * s, y - Math.abs(d) * 0.5, s * 0.8, c.flor[i % c.flor.length]!);
      else tufo(g, x, y, s * (0.7 + acaso(i) * 0.4), c, i);
    }
    // Enfeites da aldeia, do fundo para a frente.
    const un = unidadeDe(w, h, emPe) / 200;
    const objetos: Array<readonly [number, () => void]> = emPe ? [
      [0.4, () => pinheiro(g, w * 0.04, h * 0.4, s * 1.2, c, 1)], [0.41, () => carvalho(g, w * 0.95, h * 0.41, s * 1.1, c, 2)],
      [0.62, () => barrilzinho(g, w * 0.94, h * 0.62, s)], [0.95, () => moitaRica(g, w * 0.06, h * 0.96, s * 1.2, c, 3)],
      [0.96, () => poco(g, w * 0.88, h * 0.93, s, c)], [0.94, () => feno(g, w * 0.12, h * 0.86, s)],
    ] : [
      [0.5, () => pinheiro(g, w * 0.012, h * 0.53, s * 1.25, c, 1)], [0.49, () => carvalho(g, w * 0.2, h * 0.5, s * 1.05, c, 2)],
      [0.49, () => pinheiro(g, w * 0.385, h * 0.5, s * 1.1, c, 3)], [0.49, () => carvalho(g, w * 0.615, h * 0.5, s * 1.05, c, 5)],
      [0.5, () => pinheiro(g, w * 0.8, h * 0.52, s * 1.2, c, 6)], [0.53, () => pinheiro(g, w * 0.985, h * 0.55, s * 1.35, c, 8)],
      [0.6, () => cerca(g, w * 0.172, h * 0.585, w * 0.215, h * 0.57, s * 0.9)], [0.6, () => cerca(g, w * 0.785, h * 0.575, w * 0.825, h * 0.59, s * 0.9)],
      [0.74, () => feno(g, w * 0.025, h * 0.78, s * un * 1.3)], [0.72, () => poco(g, w * 0.625, h * 0.735, s * 1.05, c)],
      [0.7, () => { barrilzinho(g, w * 0.395, h * 0.71, s); barrilzinho(g, w * 0.41, h * 0.725, s * 0.9); }],
      [0.95, () => cerca(g, w * 0.03, h * 0.965, w * 0.17, h * 0.985, s * 1.1)], [0.95, () => cerca(g, w * 0.72, h * 0.985, w * 0.95, h * 0.965, s * 1.1)],
      [0.97, () => moitaRica(g, w * 0.02, h * 0.99, s * 1.4, c, 3)], [0.97, () => moitaRica(g, w * 0.98, h * 0.995, s * 1.5, c, 4)],
    ];
    for (const [, pintar] of [...objetos].sort((a, b) => a[0] - b[0])) pintar();
    vinheta(g, w, h, noite);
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

  /** Pás do moinho, serra girando, fumaça e janela acesa: o que faz a vila parecer viva. */
  function pecasMoveis(q: Tique, id: BuildingId, nivel: number, x: number, y: number, larg: number, alt: number): void {
    const { ctx } = q;
    const t = q.calmo ? 0 : q.t;
    const { fumaca, moinho, serra: disco } = pecasDo(id, nivel);
    const u = larg / 120;
    const trabalhando = !fome;
    if (moinho) {
      ctx.save();
      ctx.translate(x + moinho[0] * larg, y + moinho[1] * alt);
      ctx.rotate(trabalhando ? t / 1_900 : 0.4);
      ctx.strokeStyle = VISUAL.tinta;
      ctx.lineJoin = "round";
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.lineWidth = 1.4 * u;
        ctx.fillStyle = i % 2 ? "#fff3d6" : "#e8573f";
        ctx.beginPath();
        ctx.moveTo(0, -5 * u);
        ctx.lineTo(8 * u, -7 * u);
        ctx.lineTo(9 * u, -30 * u);
        ctx.lineTo(0, -31 * u);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 2.6 * u;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -32 * u);
        ctx.stroke();
      }
      elipse(ctx, 0, 0, 3.6 * u, 3.6 * u, VISUAL.tinta);
      elipse(ctx, 0, 0, 2.2 * u, 2.2 * u, "#f2c14e");
      ctx.restore();
    }
    if (disco) {
      const [dx, dy] = [x + disco[0] * larg, y + disco[1] * alt];
      ctx.save();
      ctx.beginPath();
      ctx.rect(dx - 20 * u, dy - 24 * u, 40 * u, 24 * u); // metade fica dentro da bancada
      ctx.clip();
      ctx.translate(dx, dy);
      ctx.rotate(trabalhando ? t / 160 : 0);
      ctx.beginPath();
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const r = (i % 2 ? 11.2 : 13.6) * u;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = "#dfe5ea";
      ctx.strokeStyle = VISUAL.tinta;
      ctx.lineWidth = 1.4 * u;
      ctx.fill();
      ctx.stroke();
      elipse(ctx, 0, 0, 8 * u, 8 * u, "#b8c0c9");
      for (let i = 0; i < 3; i++) elipse(ctx, Math.cos(i * 2.1) * 5 * u, Math.sin(i * 2.1) * 5 * u, 1.3 * u, 1.3 * u, "#7d8792");
      ctx.restore();
    }
    if (fumaca) {
      for (let i = 0; i < 4; i++) {
        const k = q.calmo ? 0.2 + i * 0.2 : (t / 3_600 + i / 4) % 1;
        ctx.globalAlpha = 0.6 * (1 - k) * Math.min(1, k * 6);
        elipse(ctx, x + fumaca[0] * larg + (Math.sin(k * 5 + i) * 4 + k * 16) * u, y + fumaca[1] * alt - k * 36 * u, (3 + k * 8) * u, (2.6 + k * 7) * u, "#f4efe6");
      }
      ctx.globalAlpha = 1;
    }
  }

  function desenhar(q: Tique): void {
    const { ctx, largura: w, altura: h } = q;
    const emPe = h > w * 1.05;
    const noite = (o.diaOuNoite ?? (state.world ? dayOrNight(state.world) : "dia")) === "noite";
    const agora = o.agora?.() ?? new Date();
    fundo(ctx, `${noite}|${emPe}`, w, h, q.densidade, (g) => pintarFundo(g, w, h, noite, emPe));
    const t = q.calmo ? 0 : q.t / 1_000;
    const c = tintas(noite);
    nuvemRica(ctx, ((t * 6 + w * 0.12) % (w + 200)) - 100, h * 0.12, h / 420, c, noite ? 0.6 : 0.95);
    nuvemRica(ctx, ((t * 4 + w * 0.6) % (w + 200)) - 100, h * 0.2, h / 640, c, noite ? 0.5 : 0.85);

    alvos = [];
    const lotes = emPe ? LOTES_EM_PE : LOTES_DEITADO;
    const unidade = unidadeDe(w, h, emPe);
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
          sombra(ctx, x, y - larg * 0.03, larg * 0.6, larg * 0.13, 0.42);
          const im = imagemDoPredio(id, nivel);
          if (im) {
            ctx.drawImage(im, x - larg / 2, y - alt * 0.95, larg, alt);
            pecasMoveis(q, id, nivel, x - larg / 2, y - alt * 0.95, larg, alt);
          }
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
    const placasDosHerois: Array<() => void> = [];
    for (const m of gente) {
      const n = contagem.get(m.especie + m.tipo) ?? 0;
      contagem.set(m.especie + m.tipo, n + 1);
      const chave = `${m.especie}:${m.tipo}:${n}`;
      vivos.add(chave);
      let p = passos.get(chave);
      if (!p) {
        const r = acaso(passos.size * 13 + n * 7 + m.especie.length);
        p = { x: 0.08 + r * 0.84, faixa: acaso(passos.size * 31 + n + 9), dir: r < 0.5 ? -1 : 1, veloz: 0.02 + acaso(n + m.especie.length * 5) * 0.022, pausaMs: r * 2_000, puloMs: 0, quadro: "parado", trocaMs: 0 };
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
      if (passo.quadro !== quadro) {
        passo.quadro = quadro;
        passo.trocaMs = VISUAL.batalha.trocaMs;
      }
      passo.trocaMs = Math.max(0, passo.trocaMs - q.dt);
      const semente = Math.round(passo.faixa * 97);
      let mov: Movimento;
      if (quadro === "festa") mov = festejar(m.especie, q.t, semente);
      else if (quadro === "correndo") mov = andar(m.especie, (passo.x * w) / (altura * VISUAL.corpo[m.especie].passada) / 1.4 * passo.dir);
      else if (quadro === "tonto") mov = balancar(q.calmo ? 0 : q.t, semente);
      else mov = respirar(m.especie, q.calmo ? 0 : q.t, semente);
      mov = trocar(mov, passo.trocaMs / VISUAL.batalha.trocaMs);
      itens.push({
        y,
        pintar: () => {
          sombra(ctx, x, y, altura * 0.36, altura * 0.09, 0.3 + mov.dy);
          desenharBicho(ctx, m.especie, quadro, x, y + mov.dy * altura, {
            altura, densidade: q.densidade, virado, angulo: mov.angulo * (virado ? -1 : 1), esticaX: mov.esticaX, esticaY: mov.esticaY, curva: mov.curva, pernas: mov.pernas,
          });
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

    if (o.aoTocarHeroi) {
      const { herois } = comHerois(state);
      const postos = emPe ? POSTOS_EM_PE : POSTOS_DEITADO;
      for (const id of SPECIES_IDS) {
        const [px, py, virado] = postos[id];
        const [x, y] = [px * w, py * h - 12];
        const altura = Math.max(46, unidade * 0.52) * (SPRITES[id].tamanho / 80);
        const alegria = alegrias.get(id) ?? 0;
        if (alegria > 0) alegrias.set(id, alegria - q.dt);
        const quadro: QuadroId = alegria > 0 ? "festa" : fome ? "tonto" : "parado";
        const t2 = q.calmo ? 0 : q.t;
        const mov = quadro === "festa" ? festejar(id, t2, px * 97) : quadro === "tonto" ? balancar(t2, px * 97) : respirar(id, t2, px * 97);
        itens.push({
          y,
          pintar: () => {
            sombra(ctx, x, y, altura * 0.4, altura * 0.11, 0.36);
            if (id === escolhido) {
              ctx.beginPath();
              ctx.ellipse(x, y, altura * 0.5, altura * 0.16, 0, 0, Math.PI * 2);
              ctx.strokeStyle = "#fff3a0";
              ctx.lineWidth = Math.max(3, altura * 0.05);
              ctx.stroke();
            }
            desenharBicho(ctx, id, quadro, x, y + mov.dy * altura, {
              altura, densidade: q.densidade, virado, angulo: mov.angulo * (virado ? -1 : 1), esticaX: mov.esticaX, esticaY: mov.esticaY, curva: mov.curva, pernas: mov.pernas,
            });
          },
        });
        placasDosHerois.push(() => plaquinha(ctx, `Nv ${nivelDoHeroi(herois[id])}`, x, y + 2, w < 520 ? 10 : 12));
        alvos.push({
          x: x - Math.max(24, altura * 0.5), y: y - altura, w: Math.max(48, altura), h: altura + 18,
          tocar: () => {
            alegrias.set(id, 850);
            audio.especie(id);
            o.aoTocarHeroi?.(id);
          },
        });
      }
    }

    itens.sort((a, b) => a.y - b.y);
    for (const item of itens) item.pintar();

    if (noite) {
      ctx.fillStyle = "#141a4a2e";
      ctx.fillRect(0, 0, w, h);
    }
    const letra = w < 520 ? 11 : 13;
    for (const id of o.semPlacas ? [] : BUILDING_IDS) {
      const [lx, ly] = lotes[id];
      plaquinha(ctx, `${nomeDo(id)} · ${state.buildings[id]}`, lx * w, ly * h + 2, letra);
    }
    for (const placa of placasDosHerois) placa();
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
  return { atualizar, escolher: (id) => { escolhido = id; }, destruir: () => palco.destruir() };
}
