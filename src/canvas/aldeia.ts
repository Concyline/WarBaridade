/**
 * Cena da aldeia: prédios que crescem com o nível, obra com andaime e barra, os heróis na praça, cada ajudante no
 * lugar para onde foi mandado e os montes esperando onde ninguém trabalhou. Só lê o GameState.
 *
 *   const cena = criarCenaAldeia(canvas, state, { aoTocarPredio: (id) => abrirPredio(id) });
 *   cena.atualizar(novoState);   // toda vez que o state mudar; ela percebe obra pronta, colheita e gente nova
 */
import { AJUDANTES, ajudantesDe, comFome, moradoresDaVila, montesEm, podeHoraExtra, previsao, quemEstaEm } from "../core/ajudantes";
import { BUILDING_IDS, BUILDINGS, getQueues, SPECIES_IDS, type AjudanteId, type BuildingId, type GameState, type Resources, type SpeciesId } from "../core/game";
import { HEROIS } from "../core/herois";
import { comHerois, nivelDoHeroi } from "../core/base";
import { jobProgress, villageOverview } from "../core/village";
import { dayOrNight } from "../core/world";
import type { DiaOuNoite } from "../core/tropa";
import { audio } from "../audio/audio";
import { balancar, festejar, respirar } from "./animacao";
import { acaso, barra, criarCache, elipse, estrela, letreiro, plaquinha } from "./desenho";
import { desenharMovimento, duraMovimento, quadroEm, type Movendo } from "./movimentos";
import { montinho } from "./montes";
import { criarPalco, type Tique } from "./palco";
import {
  barrilzinho, carvalho, cerca, clareira, estradas, feno, florzinha, mata, moitaRica, nuvemRica, pinceladas, pinheiro, poco, rocha, serra, sombra,
  tintas, tufo, vinheta,
} from "./pintura";
import { imagemDoPredio, pecasDo, PROPORCAO } from "./predios";
import { carregarSprites, desenharBicho, SPRITES, type QuadroId } from "./sprites";
import { formatoDe, type Formato } from "./vista";
import { VISUAL } from "./visual";

/** Um pedaço clicável do desenho, em pixels CSS. */
export interface Lugar { id: string; nome: string; /** O que acontece ao tocar, em poucas palavras. */ dica: string; x: number; y: number; w: number; h: number }

export interface OpcoesCenaAldeia {
  aoTocarPredio?(id: BuildingId): void;
  /** Com isto, os seis heróis ficam na frente da vila, cada um no seu posto. */
  aoTocarHeroi?(id: SpeciesId): void;
  /** Com isto, a caixa do presente do dia aparece na praça quando `temPresente` diz que sim. */
  aoTocarPresente?(): void;
  temPresente?(): boolean;
  /** Tocou no chão: feche a janela. */
  aoTocarNada?(): void;
  /** O que está embaixo do mouse, para a dica. */
  aoPassar?(lugar: Lugar | null): void;
  /** Onde ficou cada prédio e herói, para o teclado e o leitor de tela. */
  aoMedir?(lugares: Lugar[]): void;
  /** Sem isto, segue o mundo (dayOrNight) ou fica de dia. */
  diaOuNoite?: DiaOuNoite;
  /** Sem o nome dos prédios: a vila vira paisagem, atrás do menu. */
  semPlacas?: boolean;
  /** Relógio para as barras de obra. Use o do servidor se ele for diferente. */
  agora?(): Date;
}

export interface CenaAldeia {
  atualizar(state: GameState): void;
  /** Luz no chão embaixo do herói ou do prédio com a janela aberta. */
  escolher(id: SpeciesId | BuildingId | null): void;
  destruir(): void;
}

/** Onde fica a caixa do presente do dia. */
const PRESENTE: Record<Formato, readonly [number, number]> = { largo: [0.598, 0.65], pe: [0.76, 0.375], baixo: [0.598, 0.65] };

/** Lugar de cada prédio: x e y da base (0 a 1 da tela) e tamanho relativo. Deixam livres a barra de cima e os botões de baixo. */
type Lotes = Record<BuildingId, readonly [number, number, number]>;
export const LOTES_DEITADO: Lotes = {
  farm: [0.12, 0.68, 0.98], sawmill: [0.3, 0.545, 0.82], commandCenter: [0.5, 0.6, 1.22],
  barracks: [0.7, 0.545, 0.88], mint: [0.885, 0.68, 0.95], housing: [0.315, 0.86, 0.88],
};
export const LOTES_EM_PE: Lotes = {
  commandCenter: [0.5, 0.375, 1.15], sawmill: [0.19, 0.475, 0.8], barracks: [0.81, 0.475, 0.84],
  farm: [0.21, 0.655, 0.92], mint: [0.79, 0.655, 0.9], housing: [0.5, 0.585, 0.82],
};
/** Celular deitado: os botões ficam em coluna na esquerda, então a vila anda para a direita. */
export const LOTES_BAIXO: Lotes = {
  farm: [0.2, 0.7, 0.95], sawmill: [0.345, 0.56, 0.8], commandCenter: [0.53, 0.61, 1.2],
  barracks: [0.71, 0.56, 0.86], mint: [0.885, 0.66, 0.9], housing: [0.35, 0.89, 0.85],
};
/** Posto de cada herói na praça: x, y (0 a 1 da tela) e se olha para a esquerda. */
type Postos = Record<SpeciesId, readonly [number, number, boolean]>;
const POSTOS_DEITADO: Postos = {
  ovelha: [0.47, 0.9, false], galinha: [0.515, 0.79, false], coruja: [0.575, 0.915, false],
  lobo: [0.655, 0.78, true], javali: [0.7, 0.9, true], urso: [0.775, 0.85, true],
};
const POSTOS_BAIXO: Postos = {
  ovelha: [0.49, 0.92, false], galinha: [0.54, 0.77, false], coruja: [0.585, 0.935, false],
  lobo: [0.645, 0.77, true], javali: [0.68, 0.925, true], urso: [0.755, 0.79, true],
};
const POSTOS_EM_PE: Postos = {
  ovelha: [0.14, 0.765, false], galinha: [0.4, 0.735, false], lobo: [0.68, 0.755, true],
  coruja: [0.2, 0.875, false], javali: [0.52, 0.865, true], urso: [0.84, 0.88, true],
};

export const LOTES: Record<Formato, Lotes> = { largo: LOTES_DEITADO, pe: LOTES_EM_PE, baixo: LOTES_BAIXO };
const POSTOS: Record<Formato, Postos> = { largo: POSTOS_DEITADO, pe: POSTOS_EM_PE, baixo: POSTOS_BAIXO };
const lotesDe = (w: number, h: number): Lotes => LOTES[formatoDe(w, h)];

/** Até onde o andaime sobe em cada prédio, em partes do desenho. */
const ALTURA_DO_ANDAIME: Record<BuildingId, number> = { commandCenter: 0.95, mint: 0.9, farm: 0.8, sawmill: 0.68, barracks: 0.68, housing: 0.68 };

export interface Morador {
  id: AjudanteId;
  faz: "trabalha" | "folga" | "cansado";
  /** Onde aparece: no prédio em que trabalha, ou no Alojamento. */
  predio: BuildingId;
  extra: boolean;
}

/** Os ajudantes que estão na vila agora. Quem foi colher ou cercar uma terra aparece no mapa. */
export function moradores(state: GameState): Morador[] {
  const { time } = ajudantesDe(state);
  return moradoresDaVila(state).flatMap((id): Morador[] => {
    const { lugar, cansado, extra } = time[id];
    if (lugar === null) return [{ id, faz: cansado ? "cansado" : "folga", predio: "housing", extra: false }];
    return lugar in state.buildings ? [{ id, faz: "trabalha", predio: lugar as BuildingId, extra }] : [];
  });
}

/** Os prédios que já dá para evoluir agora: ganham a seta verde. */
export const prontosParaEvoluir = (state: GameState): Set<string> =>
  new Set(villageOverview(state).buildings.filter((b) => b.blocked === null).map((b) => b.id));

export interface Mudancas {
  prontos: BuildingId[];
  /** Ajudantes que o Alojamento acabou de chamar. */
  chegou: AjudanteId[];
  /** O que cada um trouxe no turno que passou. `recursos` null = se enrolou na hora extra. */
  colheita: Array<{ id: AjudanteId; predio: BuildingId; recursos: Resources | null }>;
}

/** O que mudou de um state para o outro, para festejar na tela. */
export function mudancas(antes: GameState, depois: GameState): Mudancas {
  const moravam = new Set(moradoresDaVila(antes));
  const passou = (depois.world?.turno ?? 0) > (antes.world?.turno ?? 0);
  const parte = comFome(antes) ? 0.5 : 1;
  return {
    prontos: BUILDING_IDS.filter((id) => depois.buildings[id] > antes.buildings[id]),
    chegou: moradoresDaVila(depois).filter((id) => !moravam.has(id)),
    colheita: passou ? moradores(antes).filter((m) => m.faz === "trabalha" && podeHoraExtra(m.predio)).map(({ id, predio, extra }) => {
      const { patacas, madeira, comida } = previsao(antes, id, predio, extra).recursos;
      const enrolou = ajudantesDe(depois).time[id].cansado;
      return { id, predio, recursos: enrolou ? null : { patacas: Math.round(patacas * parte), madeira: Math.round(madeira * parte), comida: Math.round(comida * parte) } };
    }) : [],
  };
}

const AJUDANTE = "Escolher onde ele trabalha";

const nomeDo = (id: BuildingId) => BUILDINGS.find((b) => b.id === id)!.name;

function caixaDePresente(ctx: CanvasRenderingContext2D, x: number, y: number, lado: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;
  ctx.strokeStyle = VISUAL.tinta;
  const partes = [["#d8372a", -0.45, -0.62, 0.9, 0.62], ["#f2b632", -0.1, -0.62, 0.2, 0.62], ["#e8573f", -0.52, -0.8, 1.04, 0.22], ["#f2b632", -0.1, -0.8, 0.2, 0.22]] as const;
  for (const [cor, bx, by, bw, bh] of partes) {
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.rect(bx * lado, by * lado, bw * lado, bh * lado);
    ctx.fill();
    ctx.stroke();
  }
  for (const s of [-1, 1]) { // o laço
    ctx.beginPath();
    ctx.ellipse(s * lado * 0.17, -lado * 0.92, lado * 0.17, lado * 0.1, s * -0.5, 0, Math.PI * 2);
    ctx.fillStyle = "#f2b632";
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Bolinha verde com seta para cima: já dá para evoluir. */
function setaDeEvoluir(ctx: CanvasRenderingContext2D, x: number, y: number, raio: number): void {
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = VISUAL.tinta;
  elipse(ctx, x, y, raio, raio, "#6fb63a");
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (const [dx, dy] of [[0, -0.62], [0.58, 0.02], [0.24, 0.02], [0.24, 0.56], [-0.24, 0.56], [-0.24, 0.02], [-0.58, 0.02]] as const) ctx.lineTo(x + dx * raio, y + dy * raio);
  ctx.closePath();
  ctx.fillStyle = "#fffdf3";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/** Tábua com o nome da vila. */
function placaDaVila(ctx: CanvasRenderingContext2D, nome: string, x: number, y: number, tamanho: number): void {
  ctx.font = `${tamanho}px ${VISUAL.fonteTitulo}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const [w, h] = [ctx.measureText(nome).width + tamanho * 1.4, tamanho + 11];
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, h, 7);
  ctx.fillStyle = "#8a5429";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = VISUAL.tinta;
  ctx.stroke();
  for (const s of [-1, 1]) elipse(ctx, x + s * (w / 2 - tamanho * 0.32), y + h / 2, 1.8, 1.8, "#f2c14e");
  ctx.fillStyle = "#ffe9a6";
  ctx.fillText(nome, x, y + h / 2 + 1);
}

export function criarCenaAldeia(canvas: HTMLCanvasElement, inicial: GameState, o: OpcoesCenaAldeia = {}): CenaAldeia {
  void carregarSprites();
  const fundo = criarCache();
  let state = inicial;
  let gente = moradores(inicial);
  let fome = comFome(inicial);
  let escolhido: SpeciesId | BuildingId | null = null;
  /** O `id` do lugar embaixo do mouse. */
  let emCima: string | null = null;
  let medido = "";
  const alegrias = new Map<SpeciesId, number>();
  let podeEvoluir = prontosParaEvoluir(inicial);
  let festas: Array<{ predio: BuildingId; t: number }> = [];
  /** A colheita do turno subindo de cada prédio. */
  let subindo: Array<{ predio: BuildingId; textos: Array<readonly [string, string]>; t: number }> = [];
  let alvos: Array<Lugar & { tocar(): void }> = [];
  /** Deslocamento do campo limitado em tela em pé: o toque precisa descontá-lo. */
  let campoOffX = 0;
  let campoOffY = 0;

  const unidadeDe = (w: number, h: number, emPe: boolean) => (emPe ? Math.min(w / 2.75, h * 0.19) : Math.min(w / 4.7, h * 0.37));

  function atualizar(novo: GameState): void {
    const { prontos, chegou, colheita } = mudancas(state, novo);
    const antes = comHerois(state).herois;
    const depois = comHerois(novo).herois;
    for (const id of SPECIES_IDS) if (nivelDoHeroi(depois[id]) > nivelDoHeroi(antes[id]) || depois[id].classe !== antes[id].classe) alegrias.set(id, 1_300);
    const obrasNovas = getQueues(novo).build.length > getQueues(state).build.length;
    state = novo;
    gente = moradores(novo);
    podeEvoluir = prontosParaEvoluir(novo);
    fome = comFome(novo);
    if (obrasNovas) audio.efeito("construcao");
    if (chegou.length) audio.efeito("treinoPronto");
    if (prontos.length) {
      audio.efeito("obraPronta");
      audio.toque("obra");
    }
    festas.push(...prontos.map((predio) => ({ predio, t: 0 })));
    subindo = colheita.map(({ id, predio, recursos: q }, i) => ({
      predio, t: -i * 180,
      textos: q === null ? [[`${AJUDANTES[id].nome} se enrolou!`, "#ffb09a"]]
        : ([["patacas", "#ffe27a"], ["madeira", "#ffd0a0"], ["comida", "#ffc48f"]] as const).filter(([r]) => q[r] > 0).map(([r, cor]) => [`+${q[r].toLocaleString("pt-BR")} ${r}`, cor] as const),
    }));
  }

  function pintarFundo(g: CanvasRenderingContext2D, w: number, h: number, noite: boolean, emPe: boolean): void {
    const c = tintas(noite);
    const lotes = lotesDe(w, h);
    const s = Math.max(0.7, Math.min(1.5, h / 440));
    const horizonte = h * (emPe ? 0.2 : 0.31);
    const ceu = g.createLinearGradient(0, 0, 0, horizonte * 1.1);
    ceu.addColorStop(0, c.ceu[0]);
    ceu.addColorStop(0.6, c.ceu[1]);
    ceu.addColorStop(1, c.ceu[2]);
    g.fillStyle = ceu;
    g.fillRect(0, 0, w, h);
    const [sx, sy] = [w * 0.86, h * (emPe ? 0.14 : 0.18)];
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
    const praca: readonly [number, number] = [w * (emPe ? 0.5 : 0.6), h * (emPe ? 0.79 : 0.82)];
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
      [0.96, () => poco(g, w * 0.93, h * 0.725, s * 0.8, c)], [0.94, () => feno(g, w * 0.05, h * 0.69, s * 0.8)],
    ] : [
      [0.5, () => pinheiro(g, w * 0.012, h * 0.53, s * 1.25, c, 1)], [0.49, () => carvalho(g, w * 0.2, h * 0.5, s * 1.05, c, 2)],
      [0.49, () => pinheiro(g, w * 0.385, h * 0.5, s * 1.1, c, 3)], [0.49, () => carvalho(g, w * 0.615, h * 0.5, s * 1.05, c, 5)],
      [0.5, () => pinheiro(g, w * 0.8, h * 0.52, s * 1.2, c, 6)], [0.53, () => pinheiro(g, w * 0.985, h * 0.55, s * 1.35, c, 8)],
      [0.6, () => cerca(g, w * 0.172, h * 0.585, w * 0.215, h * 0.57, s * 0.9)], [0.6, () => cerca(g, w * 0.785, h * 0.575, w * 0.825, h * 0.59, s * 0.9)],
      [0.74, () => feno(g, w * 0.025, h * 0.78, s * un * 1.3)], [0.72, () => poco(g, w * 0.415, h * 0.75, s * 1.05, c)],
      [0.7, () => { barrilzinho(g, w * 0.79, h * 0.66, s); barrilzinho(g, w * 0.805, h * 0.675, s * 0.9); }],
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
      letreiro(ctx, "na fila", x, y - alt * 0.82 - 14, 12, "#ffe9b0", false);
      return;
    }
    if (!q.calmo) {
      const bate = (q.t / 420) % 1;
      if (bate < 0.35) estrela(ctx, x + larg * 0.3, y - alt * 0.5, 5 + bate * 16, "#ffe27a", bate * 3);
    }
    barra(ctx, x, y - alt * 0.82 - 18, larg * 0.8, parte, "#f2b632", 7);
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
    const { ctx } = q;
    let { largura: w, altura: h } = q;
    const larguraTotal = w;
    const alturaTotal = h;
    const emPe = formatoDe(w, h) === "pe";
    const noite = (o.diaOuNoite ?? (state.world ? dayOrNight(state.world) : "dia")) === "noite";
    const agora = o.agora?.() ?? new Date();
    fundo(ctx, `${noite}|${emPe}`, w, h, q.densidade, (g) => pintarFundo(g, w, h, noite, emPe));
    const t = q.calmo ? 0 : q.t / 1_000;
    const c = tintas(noite);
    nuvemRica(ctx, ((t * 6 + w * 0.12) % (w + 200)) - 100, h * 0.12, h / 420, c, noite ? 0.6 : 0.95);
    nuvemRica(ctx, ((t * 4 + w * 0.6) % (w + 200)) - 100, h * 0.2, h / 640, c, noite ? 0.5 : 0.85);

    // Celular alto (ex.: 1080×2340): o campo não estica na vertical inteira.
    // O fundo já pintou a tela toda; daqui em diante o desenho usa um campo
    // limitado (proporção de 0,78) centrado — prédios e caminhos sem esticar.
    ctx.save();
    campoOffX = 0;
    campoOffY = 0;
    if (emPe) {
      const campoW = Math.min(larguraTotal, alturaTotal * 0.78);
      const campoH = Math.min(alturaTotal, campoW / 0.78);
      campoOffX = (larguraTotal - campoW) / 2;
      campoOffY = (alturaTotal - campoH) / 2;
      ctx.translate(campoOffX, campoOffY);
      w = campoW;
      h = campoH;
    }

    alvos = [];
    const lotes = lotesDe(w, h);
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
      const larg = unidade * tam * (0.84 + Math.min(nivel, 10) * 0.026) * (emCima === id ? 1.05 : 1);
      const alt = (larg / PROPORCAO) * pula;
      itens.push({
        y,
        pintar: () => {
          sombra(ctx, x, y - larg * 0.03, larg * 0.6, larg * 0.13, 0.42);
          if (emCima === id || escolhido === id) {
            const luz = ctx.createRadialGradient(x, y - larg * 0.1, larg * 0.2, x, y - larg * 0.1, larg * 0.75);
            luz.addColorStop(0, "#fff3a0cc");
            luz.addColorStop(1, "#fff3a000");
            elipse(ctx, x, y - larg * 0.1, larg * 0.75, larg * 0.5, luz);
          }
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
            desenharObra(q, x, y, larg, alt * ALTURA_DO_ANDAIME[id], Math.max(0.06, progress), waiting);
          }
        },
      });
      const montes = podeHoraExtra(id) ? montesEm(state, id) : 0;
      if (montes > 0) itens.push({ y: y + 6, pintar: () => montinho(ctx, id, x + larg * 0.43, y + larg * 0.05, larg / 150, montes) });
      const aqui = quemEstaEm(state, id);
      alvos.push({ x: x - larg / 2, y: y - alt, w: larg, h: alt + 20, id,
        nome: `${nomeDo(id)}, nível ${nivel}`,
        dica: [
          obras.some((j) => j.building === id) ? "Em obra" : podeEvoluir.has(id) ? "Já dá para evoluir" : "",
          aqui ? `${AJUDANTES[aqui].nome} trabalha aqui` : montes > 1 ? `${montes} montes esperando ajudante` : "",
        ].filter(Boolean).join(". ") || "Abrir",
        tocar: () => o.aoTocarPredio?.(id),
      });
    }

    const placasDosHerois: Array<() => void> = [];
    let folgados = 0;
    const deFolga = gente.filter((m) => m.faz === "folga").length;
    const primeiroDeFolga = gente.find((m) => m.faz === "folga")?.id;
    gente.forEach((m, i) => {
      const [lx, ly, tam] = lotes[m.predio];
      const raio = unidade * tam * 0.5;
      const altura = Math.max(emPe ? 46 : 38, unidade * 0.32) * (SPRITES[m.id].tamanho / 74);
      const t2 = (q.calmo ? 0 : q.t) + i * 1_370;
      let [x, y, virado] = [0, 0, false];
      let faz: Movendo = "parado";
      if (m.faz === "trabalha") { // três serviços e uma volta: vai trabalhando ao longo do prédio
        const fase = q.calmo ? 0.5 : (t2 / 9_600) % 1;
        const largo = raio * (emPe ? 0.5 : 0.62);
        const vai = fase < 0.6 ? Math.min(1, Math.floor(fase / 0.2) * 0.5 + Math.min(0.5, Math.max(0, (fase % 0.2) - 0.14) / 0.06 * 0.5)) : 1 - (fase - 0.6) / 0.4;
        const batendo = fase < 0.6 && fase % 0.2 < 0.14;
        x = lx * w - largo + vai * largo * 2;
        y = ly * h + 3;
        virado = fase >= 0.6;
        faz = q.calmo ? "parado" : batendo ? "bater" : "andar";
      } else { // de folga, na grama do lado do Alojamento: três à esquerda, onde não há herói nem botão, e o resto na frente
        const n = folgados++;
        if (emPe) [x, y] = [lx * w + ((n % 3) - 1) * altura * 1.02, ly * h + altura * (0.62 + Math.floor(n / 3) * 0.7)];
        else if (n < 3) [x, y] = [lx * w - raio * 1.08 - n * altura * 0.92, Math.min(ly * h, h * 0.835 + (h < 540 ? h * 0.05 : 0))];
        else [x, y] = [lx * w + raio * 0.8 + (n - 3) * altura * 0.9, h * 0.97];
        faz = m.faz === "cansado" ? "tonto" : "parado";
      }
      if (fome) faz = "tonto"; // com fome, senta e reclama
      // O golpe para um instante entre um e outro.
      const quadro = quadroEm(m.id, faz, faz === "bater" ? t2 % (duraMovimento(m.id, "bater") + 160) : t2);
      itens.push({
        y,
        pintar: () => {
          sombra(ctx, x, y, altura * 0.34, altura * 0.09, 0.3);
          desenharMovimento(ctx, m.id, faz, quadro, x, y, altura, { virado, densidade: q.densidade });
          const letra = Math.max(12, altura * 0.24);
          if (m.faz === "cansado") letreiro(ctx, "z", x + altura * (0.36 + Math.sin(t2 / 600) * 0.06), y - altura * (0.8 + ((t2 / 2_400) % 1) * 0.3), letra * 1.2, "#fff6df");
          else if (m.id === primeiroDeFolga && !o.semPlacas) letreiro(ctx, deFolga > 1 ? `${deFolga} de folga` : "de folga", x, y - altura * 1.06 - Math.abs(Math.sin(t2 / 480)) * 4, letra, "#ffe27a");
          else if (m.extra) letreiro(ctx, "hora extra!", x, y - altura * 1.06, letra, "#ffd0a0");
        },
      });
      // Tocar no ajudante abre o prédio em que ele está.
      const predio = alvos.find((a) => a.id === m.predio)!;
      alvos.push({ ...predio, nome: AJUDANTES[m.id].nome, x: x - Math.max(22, altura * 0.5), y: y - Math.max(44, altura), w: Math.max(44, altura), h: Math.max(44, altura), dica: AJUDANTE });
    });

    if (o.aoTocarHeroi) {
      const { herois } = comHerois(state);
      const postos = POSTOS[formatoDe(w, h)];
      for (const id of SPECIES_IDS) {
        const [px, py, virado] = postos[id];
        const [x, y] = [px * w, py * h];
        const altura = Math.max(emPe ? 62 : 46, unidade * (emPe ? 0.5 : 0.47)) * (0.6 + (SPRITES[id].tamanho / 80) * 0.4) * (emCima === id ? 1.08 : 1);
        const alegria = alegrias.get(id) ?? 0;
        if (alegria > 0) alegrias.set(id, alegria - q.dt);
        const quadro: QuadroId = alegria > 0 ? "festa" : fome ? "tonto" : "parado";
        const t2 = q.calmo ? 0 : q.t;
        const mov = quadro === "festa" ? festejar(id, t2, px * 97) : quadro === "tonto" ? balancar(t2, px * 97) : respirar(id, t2, px * 97);
        itens.push({
          y,
          pintar: () => {
            sombra(ctx, x, y, altura * 0.4, altura * 0.11, 0.36);
            if (id === escolhido || emCima === id) {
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
        placasDosHerois.push(() => plaquinha(ctx, `Nv ${nivelDoHeroi(herois[id])}`, x, y + 2, w < 520 ? 11 : w >= 1600 ? 16 : 12));
        alvos.push({
          x: x - Math.max(24, altura * 0.5), y: y - altura, w: Math.max(48, altura), h: altura + 18,
          id, nome: `${HEROIS[id].nome}, nível ${nivelDoHeroi(herois[id])}`, dica: "Ver a ficha",
          tocar: () => {
            alegrias.set(id, 850);
            audio.especie(id);
            o.aoTocarHeroi?.(id);
          },
        });
      }
    }

    if (o.aoTocarPresente && o.temPresente?.()) {
      const [px, py] = PRESENTE[formatoDe(w, h)];
      const [x, y, lado] = [px * w, py * h, Math.max(26, unidade * 0.17)];
      const pulo = q.calmo ? 0 : Math.abs(Math.sin(q.t / 420)) * lado * 0.14;
      itens.push({
        y,
        pintar: () => {
          sombra(ctx, x, y, lado * 0.6, lado * 0.16, 0.35);
          caixaDePresente(ctx, x, y - pulo, lado);
        },
      });
      alvos.push({
        id: "presente", nome: "Presente do dia", dica: "Abrir", x: x - Math.max(22, lado * 0.6), y: y - Math.max(44, lado * 1.1), w: Math.max(44, lado * 1.2), h: Math.max(48, lado * 1.2),
        tocar: () => o.aoTocarPresente?.(),
      });
    }

    if (o.aoMedir) {
      // Os ajudantes andam: o Tab para só no que fica parado.
      const parados = alvos.filter((a) => a.dica !== AJUDANTE);
      const chave = `${w}x${h}|${parados.map((a) => a.nome + a.dica).join()}`;
      if (chave !== medido) {
        medido = chave;
        o.aoMedir(parados.map(({ tocar: _, ...lugar }) => lugar));
      }
    }
    itens.sort((a, b) => a.y - b.y);
    for (const item of itens) item.pintar();

    if (noite) {
      ctx.fillStyle = "#141a4a2e";
      ctx.fillRect(0, 0, w, h);
    }
    const letra = w < 520 ? 11 : w >= 1600 ? 17 : 13;
    for (const id of o.semPlacas ? [] : BUILDING_IDS) {
      const [lx, ly] = lotes[id];
      const y = ly * h + 2;
      // A placa da vila é pregada no pé do Centro do Chefe.
      if (id === "commandCenter" && state.villageName) placaDaVila(ctx, state.villageName, lx * w, y - letra * 1.35 - 14, letra * 1.35);
      const larguraDaPlaca = plaquinha(ctx, `${nomeDo(id)} ${state.buildings[id]}`, lx * w, y, letra);
      if (podeEvoluir.has(id)) {
        const raio = letra + 1;
        setaDeEvoluir(ctx, lx * w + larguraDaPlaca / 2 + raio * 0.8, y + (letra + 6) / 2 - (q.calmo ? 0 : Math.abs(Math.sin(q.t / 480 + lx * 5)) * 4), raio);
      }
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
    for (const c of subindo) {
      c.t += q.dt;
      if (c.t < 0) continue;
      const [lx, ly] = lotes[c.predio];
      const k = c.t / 2_200;
      ctx.globalAlpha = Math.max(0, 1 - k ** 3);
      c.textos.forEach(([texto, cor], i) => letreiro(ctx, texto, lx * w, ly * h - unidade * (0.42 + (q.calmo ? 0.2 : k * 0.34)) - i * letra * 1.7, letra * 1.55, cor));
      ctx.globalAlpha = 1;
    }
    subindo = subindo.filter((c) => c.t < 2_200);
    if (fome) letreiro(ctx, "A vila está com fome!", w / 2, h * 0.24, Math.min(24, w / 16), "#ffb09a");
    ctx.restore();
  }

  /** O que foi desenhado por último está na frente: procura de trás para a frente da lista. */
  const alvoEm = (x: number, y: number) => {
    const localX = x - campoOffX;
    const localY = y - campoOffY;
    for (let i = alvos.length - 1; i >= 0; i--) {
      const a = alvos[i]!;
      if (localX >= a.x && localX <= a.x + a.w && localY >= a.y && localY <= a.y + a.h) return a;
    }
    return null;
  };

  const palco = criarPalco(canvas, {
    desenhar,
    aoTocar: (x, y) => (alvoEm(x, y) ?? { tocar: () => o.aoTocarNada?.() }).tocar(),
    temAlgo: (x, y) => {
      const a = alvoEm(x, y);
      if ((a?.id ?? null) !== emCima) {
        emCima = a?.id ?? null;
        o.aoPassar?.(a);
      }
      return a !== null;
    },
  });
  const saiu = () => {
    emCima = null;
    o.aoPassar?.(null);
  };
  canvas.addEventListener("pointerleave", saiu);
  return {
    atualizar,
    escolher: (id) => { escolhido = id; },
    destruir: () => {
      canvas.removeEventListener("pointerleave", saiu);
      palco.destruir();
    },
  };
}
