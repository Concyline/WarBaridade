/**
 * Cena da aldeia: prédios que crescem com o nível, obra com andaime e barra, os heróis na praça, cada ajudante no
 * lugar para onde foi mandado e os montes esperando onde ninguém trabalhou. Só lê o GameState.
 *
 *   const cena = criarCenaAldeia(canvas, state, { aoTocarPredio: (id) => abrirPredio(id) });
 *   cena.atualizar(novoState);   // toda vez que o state mudar; ela percebe obra pronta, colheita e gente nova
 */
import { AJUDANTES, ajudantesDe, comFome, moradoresDaVila, montesEm, podeHoraExtra, previsao, problemaDaOrdem } from "../core/ajudantes";
import { AJUDANTE_IDS, BUILDING_IDS, BUILDINGS, getQueues, SPECIES_IDS, type AjudanteId, type BuildingId, type GameState, type Herois, type Resources, type SpeciesId } from "../core/game";
import { HEROIS } from "../core/herois";
import { comHerois, nivelDoHeroi } from "../core/base";
import { jobProgress, villageOverview } from "../core/village";
import { dayOrNight } from "../core/world";
import type { DiaOuNoite } from "../core/tropa";
import { audio } from "../audio/audio";
import { andar, balancar, festejar, respirar } from "./animacao";
import { acaso, barra, criarCache, elipse, estrela, letreiro } from "./desenho";
import { desenharMovimento, duraMovimento, quadroEm, type Movendo } from "./movimentos";
import { montinho } from "./montes";
import { criarPalco, type Tique } from "./palco";
import {
  barrilzinho, carvalho, cerca, clareira, estradas, feno, florzinha, mata, moitaRica, nuvemRica, pinceladas, pinheiro, poco, rocha, serra, sombra,
  tintas, tufo, vinheta,
} from "./pintura";
import { imagemDoPredio, pecasDo, PROPORCAO } from "./predios";
import { carregarSprites, desenharBicho, SPRITES, type OpcoesDoBicho, type QuadroId } from "./sprites";
import {
  aplicarCamera, formatoDe, paraMundo, paraTela, prenderCamera, zoomNoPonto,
  type Camera, type Formato, type Quadro, type Vista,
} from "./vista";
import { VISUAL } from "./visual";

/** Um pedaço clicável do desenho, em pixels CSS. */
export interface Lugar { id: string; nome: string; /** O que acontece ao tocar, em poucas palavras. */ dica: string; x: number; y: number; w: number; h: number }

export interface OpcoesCenaAldeia {
  aoTocarPredio?(id: BuildingId): void;
  /** Soltou um ajudante de folga sobre um prédio válido, depois de arrastar: escalar (o core troca com quem estiver lá). */
  aoEscalarAjudante?(ajudante: AjudanteId, lugar: BuildingId): void;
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

/** Onde o poço é pintado no fundo, em pixels da tela toda (antes do campo limitado em pé): o alvo e a animação miram o mesmo lugar que `pintarFundo` desenha. */
const lugarDoPoco = (w: number, h: number, emPe: boolean) => {
  const s = Math.max(0.7, Math.min(1.5, h / 440));
  return emPe ? { x: w * 0.93, y: h * 0.725, s: s * 0.8 } : { x: w * 0.415, y: h * 0.75, s: s * 1.05 };
};

/** Quanto dura o balde subindo com o sapinho coaxando dentro, em ms. */
const DURACAO_DO_SAPO = 1_200;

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

/** Duração do desfile de subida de nível/classe: ~3s de arco pela praça e volta ao posto. */
const DESFILE_MS = 3_000;
/** Trechos do desfile `[atéMs, progressoDoCaminho]`: trecho parado (mesmo progresso) é o festejo no lugar. */
const TRECHOS_DO_DESFILE = [
  [550, 0.3], [850, 0.3], [1_400, 0.55], [1_700, 0.55], [2_200, 0.8], [2_500, 0.8], [DESFILE_MS, 1],
] as const;

/** Progresso `k` (0 no posto, 1 de volta nele) e pose do desfile em `ms` desde o começo (`q.t - desde`). */
function ritmoDoDesfile(ms: number): { k: number; festa: boolean } {
  let deMs = 0;
  let deK = 0;
  for (const [ateMs, ateK] of TRECHOS_DO_DESFILE) {
    if (ms <= ateMs) {
      const f = Math.min(1, Math.max(0, (ms - deMs) / (ateMs - deMs)));
      return { k: deK + (ateK - deK) * (f * f * (3 - 2 * f)), festa: ateK === deK };
    }
    deMs = ateMs;
    deK = ateK;
  }
  return { k: 1, festa: false };
}

/**
 * Deslocamento do desfile em pixels a partir do posto: arco para cima com zigue-zague,
 * saindo para um lado (`lado` -1/1) e voltando ao posto no fim (`k` 0 e 1 dão zero). */
function deslocamentoDoDesfile(k: number, lado: number, ampX: number, ampY: number, altura: number): readonly [number, number] {
  return [
    Math.sin(k * Math.PI * 2) * lado * ampX,
    -Math.sin(k * Math.PI) * ampY + Math.sin(k * Math.PI * 4) * altura * 0.045,
  ];
}

/** Até onde o andaime sobe em cada prédio, em partes do desenho. */
const ALTURA_DO_ANDAIME: Record<BuildingId, number> = { commandCenter: 0.95, mint: 0.9, farm: 0.8, sawmill: 0.68, barracks: 0.68, housing: 0.68 };

/** Andaime e remendos da bandeira do castelo: frações fixas, montadas uma vez em vez de a cada quadro. */
const ANDAIME_VERTICAIS = [-0.44, 0, 0.44] as const;
const ANDAIME_HORIZONTAIS = [0.28, 0.56, 0.8] as const;
const ESTANDARTES_DO_CASTELO = [35, 76] as const;
const ESTANDARTES_ALTOS_DO_CASTELO = [33, 76] as const;
/** Pontos da bandeirinha do castelo (mesma arte dos remendos laterais), em frações da largura/altura dela. */
const PONTOS_DA_BANDEIRA = [[0.05, 0.17], [0.467, -0.03], [0.967, 0.26], [0.8, 0.57], [1, 0.97], [0.467, 0.74], [0.05, 0.97]] as const;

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

/** Duração do quique da pilha de montes tocada, em ms de `q.t`. */
const QUIQUE_DA_PILHA_MS = 500;
/** Janela do segundo toque na pilha que abre o prédio, em ms de `q.t` desde o primeiro toque. */
const SEGUNDO_TOQUE_NA_PILHA_MS = 2_000;

/** Nomes montados uma vez: o `find` com closure rodava a cada quadro, em cada prédio. */
const NOMES_DOS_PREDIOS: Record<BuildingId, string> = Object.fromEntries(BUILDINGS.map((b) => [b.id, b.name])) as Record<BuildingId, string>;
const nomeDo = (id: BuildingId) => NOMES_DOS_PREDIOS[id];

const PARTES_DA_CAIXA = [["#d8372a", -0.45, -0.62, 0.9, 0.62], ["#f2b632", -0.1, -0.62, 0.2, 0.62], ["#e8573f", -0.52, -0.8, 1.04, 0.22], ["#f2b632", -0.1, -0.8, 0.2, 0.22]] as const;

function caixaDePresente(ctx: CanvasRenderingContext2D, x: number, y: number, lado: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;
  ctx.strokeStyle = VISUAL.tinta;
  for (const [cor, bx, by, bw, bh] of PARTES_DA_CAIXA) {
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

const PONTOS_DA_SETA = [[0, -0.62], [0.58, 0.02], [0.24, 0.02], [0.24, 0.56], [-0.24, 0.56], [-0.24, 0.02], [-0.58, 0.02]] as const;

/** Bolinha verde com seta para cima: já dá para evoluir. */
function setaDeEvoluir(ctx: CanvasRenderingContext2D, x: number, y: number, raio: number): void {
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = VISUAL.tinta;
  elipse(ctx, x, y, raio, raio, "#6fb63a");
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (const [dx, dy] of PONTOS_DA_SETA) ctx.lineTo(x + dx * raio, y + dy * raio);
  ctx.closePath();
  ctx.fillStyle = "#fffdf3";
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/** Coraçãozinho que sobe da cabeça do herói no primeiro toque: dois lobos em curva e a ponta embaixo. */
function coracao(ctx: CanvasRenderingContext2D, x: number, y: number, tam: number, cor: string, giro = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.beginPath();
  ctx.moveTo(0, tam * 0.55);
  ctx.bezierCurveTo(-tam * 1.05, -tam * 0.02, -tam * 0.62, -tam * 0.95, 0, -tam * 0.32);
  ctx.bezierCurveTo(tam * 0.62, -tam * 0.95, tam * 1.05, -tam * 0.02, 0, tam * 0.55);
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = Math.max(1, tam * 0.14);
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

/**
 * Larguras de texto medidas uma vez por (tamanho, texto): `measureText` é das chamadas de canvas mais caras e as
 * placas da vila repetiam as mesmas medidas a cada quadro. Se a fonte terminar de carregar, os caches se esvaziam.
 */
const largurasDePlaca = new Map<string, number>();
const baloesMedidos = new Map<string, { linhas: string[]; larguras: Map<number, number> }>();
let statusDaFonte = "";
function cachesDeTextoAtualizados(): void {
  const status = typeof document !== "undefined" ? document.fonts?.status ?? "" : "";
  if (status !== statusDaFonte) {
    statusDaFonte = status;
    largurasDePlaca.clear();
    baloesMedidos.clear();
  }
}

/** Igual a `plaquinha` de desenho.ts, mas a largura do texto vem do cache em vez de um `measureText` por quadro. */
function plaquinhaAldeia(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamanho = 13): number {
  cachesDeTextoAtualizados();
  ctx.font = `800 ${tamanho}px ${VISUAL.fonte}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chave = `${tamanho}|${texto}`;
  let w = largurasDePlaca.get(chave);
  if (w === undefined) {
    w = ctx.measureText(texto).width + 12;
    largurasDePlaca.set(chave, w);
  }
  const h = tamanho + 6;
  ctx.fillStyle = "#3b2214e0";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = "#ffe9b0";
  ctx.fillText(texto, x, y + h / 2 + 0.5);
  return w;
}

/** Fumacinha de fala do ajudante: balão claro com a frase quebrada em linhas curtas. `y` é a ponta, sobre a cabeça dele. */
function balaoDaFrase(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamanho: number, alfa: number): void {
  cachesDeTextoAtualizados();
  let balao = baloesMedidos.get(texto);
  if (!balao) {
    const linhas: string[] = [];
    let linha = "";
    for (const palavra of texto.split(" ")) {
      if (linha && linha.length + 1 + palavra.length > 20) {
        linhas.push(linha);
        linha = palavra;
      } else {
        linha = linha ? `${linha} ${palavra}` : palavra;
      }
    }
    if (linha) linhas.push(linha);
    balao = { linhas, larguras: new Map() };
    baloesMedidos.set(texto, balao);
  }
  const linhas = balao.linhas;
  ctx.save();
  ctx.font = `700 ${tamanho}px ${VISUAL.fonte}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let w = balao.larguras.get(tamanho);
  if (w === undefined) {
    w = Math.max(...linhas.map((l) => ctx.measureText(l).width)) + 18;
    balao.larguras.set(tamanho, w);
  }
  const h = linhas.length * (tamanho + 3) + 12;
  ctx.globalAlpha = Math.max(0, Math.min(1, alfa));
  ctx.beginPath();
  ctx.moveTo(x - 6, y - h + 8);
  ctx.lineTo(x + 6, y - h + 8);
  ctx.lineTo(x, y - 1);
  ctx.closePath();
  ctx.fillStyle = "#fff6df";
  ctx.fill();
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h, w, h, 9);
  ctx.fillStyle = "#fff6df";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3a2410";
  linhas.forEach((l, i) => ctx.fillText(l, x, y - h + 8 + i * (tamanho + 3)));
  ctx.restore();
}

/** Sapinho verde do poço, olhando para `dir`: corpo, barriga, patinhas, olhos bolhudos no topo e boca (aberta quando coaxa, com a linguinha para fora quando `lingua`). `u` é a escala do poço. */
function sapinho(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, dir: number, aberto: boolean, lingua = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * u, u);
  ctx.lineJoin = "round";
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.5;
  for (const lado of [-1, 1] as const) { // patas traseiras
    ctx.beginPath();
    ctx.ellipse(lado * 7.5, 4.5, 3.6, 2.2, lado * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = "#3e8f2e";
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath(); // corpo
  ctx.ellipse(0, 0, 9, 6.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#63b83e";
  ctx.fill();
  ctx.stroke();
  elipse(ctx, 1.5, 2, 5, 3.8, "#cdeaa8"); // barriga
  for (const lado of [-1, 1] as const) { // patinhas da frente
    ctx.beginPath();
    ctx.ellipse(5.5 + lado * 2.5, 5.2, 2.2, 1.3, lado * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = "#4da335";
    ctx.fill();
    ctx.stroke();
  }
  for (const lado of [-3.8, 3.8] as const) { // olhos bolhudos
    elipse(ctx, lado, -5.8, 3, 3, "#fffdf3");
    ctx.beginPath();
    ctx.arc(lado, -5.8, 3, 0, Math.PI * 2);
    ctx.stroke();
    elipse(ctx, lado + 0.8, -5.8, 1.35, 1.35, VISUAL.tinta);
    elipse(ctx, lado + 0.4, -6.3, 0.5, 0.5, "#ffffff");
  }
  elipse(ctx, -6.5, 1.2, 1.8, 1.2, "#f2a0a0"); // bochecha
  if (aberto) {
    ctx.beginPath();
    ctx.ellipse(6.8, -0.8, 2.4, 1.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#7a2e1d";
    ctx.fill();
    ctx.stroke();
    if (lingua) { // a linguinha para fora, comprida e virando para baixo
      ctx.beginPath();
      ctx.moveTo(8.4, -0.4);
      ctx.quadraticCurveTo(13.5, 0.6, 12.6, 4.6);
      ctx.strokeStyle = "#ef6b8a";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.stroke();
      elipse(ctx, 12.6, 4.8, 2.1, 1.5, "#ef6b8a");
      ctx.strokeStyle = VISUAL.tinta;
      ctx.lineWidth = 1.5;
    }
  } else {
    ctx.beginPath();
    ctx.arc(5, -1.5, 3.2, 0.15, Math.PI * 0.75);
    ctx.stroke();
  }
  ctx.restore();
}

/** Balde sobe com o sapinho dentro, ele coaxa com a linguinha para fora e o balde desce. `k` é a fração da animação (0 a 1) e (x, y) a base do poço no campo. */
function animacaoDoPoco(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, k: number, dir: number, pedra: readonly string[]): void {
  // O baldinho parado pintado no fundo (dentro de `poco`) sai de cena: repinta a boca do poço por cima dele antes de o animado subir.
  elipse(ctx, x, y - 12 * s, 15 * s, 4.6 * s, pedra[1]!);
  ctx.beginPath();
  ctx.ellipse(x, y - 12 * s, 15 * s, 4.6 * s, 0, 0, Math.PI * 2);
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
  elipse(ctx, x, y - 11.6 * s, 11 * s, 3 * s, "#1d3b52");

  // O balde sobe até a travessa, fica lá enquanto o sapo coaxa e desce de volta ao lugar do parado.
  const bruto = k < 0.35 ? k / 0.35 : k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
  const sobe = bruto * bruto * (3 - 2 * bruto);
  const cx = x + 2 * s;
  const topo = y - (17 + 7.5 * sobe) * s;
  ctx.beginPath(); // corda da travessa ao balde
  ctx.moveTo(cx, y - 26 * s);
  ctx.lineTo(cx, topo);
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.stroke();

  // O sapinho fica dentro do balde o tempo todo: desenhado antes, o balde cobre o corpinho
  // e sobram de fora a cabeça, os olhos e a linguinha coaxando.
  const coaxando = k >= 0.45 && k < 0.82;
  const fx = cx;
  let fy = topo + 1.2 * s;
  if (coaxando) fy -= Math.abs(Math.sin((k - 0.45) * 16)) * 1.1 * s;
  sapinho(ctx, fx, fy, s, dir, coaxando, coaxando);

  const bw = 9.5 * s;
  const bx = cx - bw / 2;
  ctx.beginPath();
  ctx.moveTo(bx, topo);
  ctx.lineTo(bx + bw, topo);
  ctx.lineTo(bx + bw * 0.82, topo + 7 * s);
  ctx.lineTo(bx + bw * 0.18, topo + 7 * s);
  ctx.closePath();
  ctx.fillStyle = "#b9834a";
  ctx.fill();
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.6 * s;
  ctx.lineJoin = "round";
  ctx.stroke();
  elipse(ctx, cx, topo, bw / 2, 1.8 * s, "#8a5a2c");
  ctx.beginPath();
  ctx.ellipse(cx, topo, bw / 2, 1.8 * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  const alfaBalao = k < 0.45 ? 0 : k < 0.55 ? (k - 0.45) / 0.1 : k > 0.74 ? 1 - (k - 0.74) / 0.1 : 1;
  if (alfaBalao > 0) balaoDaFrase(ctx, "coax!", fx, fy - 10 * s, Math.max(11, 11 * s), alfaBalao);
}

/** Lança do treino do Quartel: cabo e ponta em (lx, ly), girada por `angulo`. Função do módulo, não closure por quadro. */
function desenharLanca(ctx: CanvasRenderingContext2D, lx: number, ly: number, angulo: number, uSoldado: number): void {
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(angulo);
  ctx.beginPath();
  ctx.moveTo(-17 * uSoldado, 0);
  ctx.lineTo(11 * uSoldado, 0);
  ctx.strokeStyle = "#a8703a";
  ctx.lineWidth = 2.4 * uSoldado;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(11 * uSoldado, -3 * uSoldado);
  ctx.lineTo(19 * uSoldado, 0);
  ctx.lineTo(11 * uSoldado, 3 * uSoldado);
  ctx.closePath();
  ctx.fillStyle = "#dfe5ea";
  ctx.fill();
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.3 * uSoldado;
  ctx.stroke();
  ctx.restore();
}

/** Soldadinho de armadura do Quartel, desenhado na hora: elmo com pluma, peitoral, escudo e o braço do arremesso (`braco` em radianos). Pés em (x, y), altura ~44u. */
function soldadinho(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, braco: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.rotate(t ? Math.sin(t / 700) * 0.03 : 0);
  ctx.lineJoin = "round";
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.5;
  for (const lado of [-3.4, 3.4] as const) { // pernas e botas
    ctx.beginPath();
    ctx.roundRect(lado - 2, -10, 4, 9, 2);
    ctx.fillStyle = "#7a6a58";
    ctx.fill();
    ctx.stroke();
    elipse(ctx, lado + (lado > 0 ? 1.6 : 0), -1, 3.4, 1.7, "#4a2f18");
  }
  ctx.beginPath(); // túnica
  ctx.moveTo(-7, -9);
  ctx.lineTo(7, -9);
  ctx.lineTo(5.4, -21);
  ctx.lineTo(-5.4, -21);
  ctx.closePath();
  ctx.fillStyle = "#b03a2e";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); // peitoral de aço
  ctx.roundRect(-6, -29, 12, 10, 3);
  ctx.fillStyle = "#c9d1d9";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3, -26);
  ctx.lineTo(3, -26);
  ctx.strokeStyle = "#8a95a0";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = "#6b4a2b"; // cinto e fivela
  ctx.fillRect(-6, -19.5, 12, 3);
  ctx.strokeRect(-6, -19.5, 12, 3);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(-1.8, -19.2, 3.6, 2.4);
  ctx.beginPath(); // escudo redondo no braço esquerdo
  ctx.arc(-10.5, -19, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = "#aeb9c4";
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#f2c14e";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-10.5, -19, 4.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-13.5, -19);
  ctx.lineTo(-7.5, -19);
  ctx.moveTo(-10.5, -22);
  ctx.lineTo(-10.5, -16);
  ctx.stroke();
  const ombroX = 5;
  const ombroY = -27;
  const maoX = ombroX + Math.cos(braco) * 11;
  const maoY = ombroY + Math.sin(braco) * 11;
  ctx.beginPath(); // ombreira
  ctx.arc(ombroX, ombroY, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = "#c9d1d9";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); // braço do arremesso: manga até o meio, mãozinha no fim
  ctx.moveTo(ombroX, ombroY);
  ctx.lineTo((ombroX + maoX) / 2, (ombroY + maoY) / 2);
  ctx.strokeStyle = "#b03a2e";
  ctx.lineWidth = 4.4;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo((ombroX + maoX) / 2, (ombroY + maoY) / 2);
  ctx.lineTo(maoX, maoY);
  ctx.strokeStyle = "#f2c79b";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  elipse(ctx, maoX, maoY, 2.2, 2.2, "#f2c79b");
  ctx.beginPath(); // cabeça
  ctx.arc(1, -34, 5.6, 0, Math.PI * 2);
  ctx.fillStyle = "#f2c79b";
  ctx.fill();
  ctx.strokeStyle = VISUAL.tinta;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  elipse(ctx, 3.4, -34.6, 1, 1.3, VISUAL.tinta); // olho
  ctx.beginPath(); // sobrancelha decidida e boca
  ctx.moveTo(1.8, -36.4);
  ctx.lineTo(5, -35.6);
  ctx.moveTo(3.4, -30.8);
  ctx.lineTo(5.6, -31.2);
  ctx.stroke();
  ctx.beginPath(); // elmo: cúpula, aba, protetor de nariz e bochechas
  ctx.arc(1, -34.5, 6.4, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = "#c9d1d9";
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-5.6, -35.4, 13.2, 2);
  ctx.strokeRect(-5.6, -35.4, 13.2, 2);
  ctx.fillRect(4.4, -35.2, 2, 5.6);
  ctx.strokeRect(4.4, -35.2, 2, 5.6);
  const ondaPluma = t ? Math.sin(t / 180) * 1.6 : 0;
  ctx.beginPath(); // pluma vermelha tremulando
  ctx.moveTo(-2, -40);
  ctx.quadraticCurveTo(3, -48 + ondaPluma, 9 + ondaPluma, -44);
  ctx.quadraticCurveTo(4, -39.5, -1, -38.5);
  ctx.closePath();
  ctx.fillStyle = "#e8573f";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function criarCenaAldeia(canvas: HTMLCanvasElement, inicial: GameState, o: OpcoesCenaAldeia = {}): CenaAldeia {
  void carregarSprites([...SPECIES_IDS, ...moradores(inicial).map((m) => m.id)]);
  const fundo = criarCache();
  let state = inicial;
  let gente = moradores(inicial);
  let fome = comFome(inicial);
  let escolhido: SpeciesId | BuildingId | null = null;
  /** O `id` do lugar embaixo do mouse. */
  let emCima: string | null = null;
  let medido = "";
  const alegrias = new Map<SpeciesId, number>();
  /**
   * Fila do desfile de subida de nível/classe: só a cabeça desfila (~3s); quem sobe junto espera a vez e desfila
   * em seguida (com o seu festejo curto de `alegrias` enquanto espera). `desde` é o `q.t` em que o desfile dele
   * começa (carimbado no desenho, quando vira cabeça da fila) — `null` enquanto espera; em modo calmo nem começa.
   */
  let desfiles: Array<{ heroi: SpeciesId; desde: number | null }> = [];
  /** Ajudante acenando e falando depois do toque: ms que faltam e onde ele parou para acenar. */
  const acenos = new Map<AjudanteId, { ms: number; x: number; y: number }>();
  /** Ajudante de folga sendo arrastado até um prédio: posição do dedo em pixels CSS do canvas. */
  let arrastandoAjudante: { ajudante: AjudanteId; x: number; y: number } | null = null;
  let podeEvoluir = prontosParaEvoluir(inicial);
  /**
   * Leituras do state que o desenho fazia a cada quadro (quem trabalha onde, montes, a dica da Serraria com
   * `previsao`, níveis dos heróis, folga): recalculadas só no `atualizar`, em `recalcular*` logo abaixo.
   * `versaoEstado` sobe a cada `atualizar` para o `aoMedir` saber que nomes/dicas podem ter mudado.
   */
  let versaoEstado = 0;
  let heroisVistos: Herois = comHerois(inicial).herois;
  let nivelDosHerois: Record<SpeciesId, number> = Object.fromEntries(SPECIES_IDS.map((id) => [id, nivelDoHeroi(heroisVistos[id])])) as Record<SpeciesId, number>;
  let deFolga = 0;
  let primeiroDeFolga: AjudanteId | undefined;
  let montesDosPredios: Record<BuildingId, number> = {} as Record<BuildingId, number>;
  let falaDosPredios: Record<BuildingId, string> = {} as Record<BuildingId, string>;
  /** Itens do desenho (com `pintar`) reutilizados com `length = 0` a cada quadro, em vez de um array novo. */
  const itensDaCena: Array<{ y: number; pintar(): void }> = [];
  /** Opções de desenho de bicho reutilizadas: lidas na hora por `desenharMovimento`/`desenharBicho`, nunca guardadas. */
  const optsMovimento: { virado?: boolean; alfa?: number; densidade?: number } = { densidade: 1 };
  const optsBicho: OpcoesDoBicho = { altura: 0, densidade: 1 };
  /** Placas ("Nv …") dos heróis do último quadro, por posição em SPECIES_IDS: substitui uma closure por herói/quadro. */
  const placaHeroiX = new Float64Array(SPECIES_IDS.length);
  const placaHeroiY = new Float64Array(SPECIES_IDS.length);
  const placaHeroiNv = new Int32Array(SPECIES_IDS.length);
  let placasDeHerois = 0;
  /** Última chave do `aoMedir`, partida nas entradas que a formam: sem mudança, nem monta a chave inteira. */
  let medidoVersao = -1;
  let medidoW = 0;
  let medidoH = 0;
  let medidoEscala = "";
  let medidoDx = "";
  let medidoDy = "";
  /** Última câmera/tela já convertidas em `vista`: sem mudança, `prenderCamera`/`aplicarCamera` não rodam de novo. */
  let vistaTelaW = 0;
  let vistaTelaH = 0;
  let vistaZoom = Number.NaN;
  let vistaCamX = Number.NaN;
  let vistaCamY = Number.NaN;
  let festas: Array<{ predio: BuildingId; t: number }> = [];
  /** A colheita do turno subindo de cada prédio. */
  let subindo: Array<{ predio: BuildingId; textos: Array<readonly [string, string]>; t: number }> = [];
  /** Entrega da colheita: quem trabalhou num prédio caminha ao Centro do Chefe com um fardo e some lá. `t` negativo é a espera da vez (stagger); `de` é a fração [x/w, y/h] do campo onde ele estava. */
  let entregas: Array<{ id: AjudanteId; predio: BuildingId; t: number; de: readonly [number, number] | undefined; lado: number }> = [];
  /** Última posição (fração do campo) de cada ajudante trabalhando, para a entrega começar de onde o sprite está, sem salto. Dois mapas de números: nada de um array novo por ajudante a cada quadro. */
  const ondeEstavaX = new Map<AjudanteId, number>();
  const ondeEstavaY = new Map<AjudanteId, number>();
  /** Marteladas do toque em prédio em obra: quando começou, no relógio do palco (`q.t`). Dura ~900 ms. */
  let marteladas: Array<{ predio: BuildingId; desde: number }> = [];
  /**
   * Prédio em obra já martelado no toque seguido anterior: o primeiro toque só anima e faz som, sem abrir;
   * o segundo toque seguido no mesmo prédio em obra abre o painel como um prédio sem obra.
   */
  let martelado: BuildingId | null = null;
  /** Pilha de montes tocada: prédio -> `q.t` (guardado em `relogioMs`) em que o quique começou. */
  const quiques = new Map<BuildingId, number>();
  let alvos: Array<Lugar & { tocar(): void; pilha?: boolean; ajudante?: AjudanteId }> = [];
  /** Folha que cai girando ou passarinho que voa em arco depois do toque no fundo: coordenadas locais do campo e `t0` no relógio do palco (`q.t`). */
  type Particula =
    | { tipo: "folha"; x: number; y: number; vx: number; vy: number; giro: number; fase: number; tam: number; cor: string; t0: number; dura: number }
    | { tipo: "passaro"; x: number; y: number; vx: number; vy: number; fase: number; tam: number; cor: string; t0: number; dura: number };
  let particulas: Particula[] = [];
  /** Último relógio, modo calmo e tamanho do campo vistos no desenho: o toque não recebe o `q`. */
  let relogioMs = 0;
  let calmoAtual = false;
  let vistoW = 0;
  let vistoH = 0;
  /** Toque no poço: relógio do palco (`q.t`, guardado em `relogioMs`) em que o balde começou a subir. */
  let sapoEm = -10_000;
  /** Último herói tocado na praça e quando (relógio do palco): o 1º toque só festeja; o 2º no mesmo em até 4s abre a ficha. */
  let ultimoHeroi: { id: SpeciesId; em: number } | null = null;
  /** Quando o 1º toque soltou corações/estrelas sobre cada herói, no relógio do palco. */
  const coracoes = new Map<SpeciesId, number>();
  /** Deslocamento do campo limitado em tela em pé: o toque precisa descontá-lo. */
  let campoOffX = 0;
  let campoOffY = 0;
  /** Câmera livre (item 11), no mesmo padrão do mapa (vista.ts): o "mundo" é a tela inteira em px CSS no zoom 1, o campo limitado fica dentro dele e arrasto/pinça/roda do palco movem `camera`. */
  let camera: Camera | null = null;
  let base: Vista = { escala: 1, dx: 0, dy: 0, girado: false, mundo: { largura: 1, altura: 1 } };
  let vista: Vista = base;
  let quadro: Quadro = { largura: 0, altura: 0, meioX: 0, meioY: 0 };
  /** Tamanho da tela no último quadro: o mundo muda com ela, então o centro da câmera é reescalonado na hora. */
  let totalVistoW = 0;
  let totalVistoH = 0;
  const ZOOM_MAX = 2.5;
  /** Arrasto de bicho em curso (item 8 põe `true` ao pegar um herói): a câmera não anda junto. */
  let cameraTravada = false;

  /** Lugar do campo -> pixels CSS na tela, já com câmera e campo: é o que `aoMedir`/`aoPassar` prometem (botão da Tab e balão moram na tela). Os alvos internos ficam nas coordenadas do campo; só a saída é convertida. */
  function lugarNaTela(l: Lugar): Lugar {
    const p = paraTela(vista, l.x + campoOffX, l.y + campoOffY);
    return { ...l, x: p.x, y: p.y, w: l.w * vista.escala, h: l.h * vista.escala };
  }
  /**
   * Troca de postos por arrasto (item 8): quem está em cada posto, por formato (o `slot` é nomeado pelo
   * ocupante original). Só em memória nesta cena: não há campo no save e a cena não recebe o id da conta
   * (a chave `warbaridade:local:<contaId>` de servico.ts não é alcançável daqui). Dura a sessão e volta ao
   * padrão ao remontar; persistir pede campo no GameState ou uma opção com o contaId vinda de TelaAldeia.
   */
  const donosDosPostos = new Map<Formato, Map<SpeciesId, SpeciesId>>();
  const donoDoPosto = (formato: Formato): Map<SpeciesId, SpeciesId> => {
    let dono = donosDosPostos.get(formato);
    if (!dono) {
      dono = new Map(SPECIES_IDS.map((id) => [id, id] as const));
      donosDosPostos.set(formato, dono);
    }
    return dono;
  };
  /** Posto de cada herói (inverso de `donoDoPosto`), montado uma vez por formato e invalidado na troca. */
  const slotDosHerois = new Map<Formato, Map<SpeciesId, SpeciesId>>();
  const slotDe = (formato: Formato, id: SpeciesId): SpeciesId => {
    let inverso = slotDosHerois.get(formato);
    if (!inverso) {
      inverso = new Map();
      const dono = donoDoPosto(formato);
      for (const slot of SPECIES_IDS) inverso.set(dono.get(slot)!, slot);
      slotDosHerois.set(formato, inverso);
    }
    return inverso.get(id) ?? id;
  };
  const postoDe = (formato: Formato, id: SpeciesId) => {
    const slot = slotDe(formato, id);
    const [px, py, virado] = POSTOS[formato][slot];
    return { slot, px, py, virado };
  };
  /** Posto (slot) mais perto do ponto, fora o de origem e dentro do raio de troca; null se nenhum. */
  const slotMaisPerto = (formato: Formato, origem: SpeciesId, x: number, y: number): SpeciesId | null => {
    const raio = Math.max(52, Math.min(96, (vistoW || 480) * 0.16)) / (vista.escala || 1);
    let melhor: SpeciesId | null = null;
    let menor = raio * raio;
    for (const slot of SPECIES_IDS) {
      if (slot === origem) continue;
      const [px, py] = POSTOS[formato][slot];
      const d2 = (px * vistoW - x) ** 2 + (py * vistoH - y) ** 2;
      if (d2 < menor) { menor = d2; melhor = slot; }
    }
    return melhor;
  };
  /** Ponto da tela (px CSS do canvas) em coordenadas do campo, descontando câmera e campo limitado. */
  const campoDe = (x: number, y: number) => {
    const noMundo = paraMundo(vista, x, y);
    return { x: noMundo.x - campoOffX, y: noMundo.y - campoOffY };
  };
  /**
   * Herói sendo arrastado (item 8), pelos callbacks posicionais do palco (`aoComecarArrasto`/`aoArrastar`/
   * `aoSoltarArrasto`/`aoCancelarArrasto` do item 6/7, os mesmos do arrasto de ajudante): `ancora` são os pés
   * dele no campo ao pegar, `comeco` onde o dedo desceu; `x`/`y` seguem o dedo mantendo essa pegada.
   */
  let arrastandoHeroi: { id: SpeciesId; formato: Formato; slot: SpeciesId; ancoraX: number; ancoraY: number; comecoX: number; comecoY: number; x: number; y: number } | null = null;

  const unidadeDe = (w: number, h: number, emPe: boolean) => (emPe ? Math.min(w / 2.75, h * 0.19) : Math.min(w / 4.7, h * 0.37));

  function recalcularHerois(h: Herois): void {
    for (const id of SPECIES_IDS) nivelDosHerois[id] = nivelDoHeroi(h[id]);
  }

  function recalcularFolga(): void {
    deFolga = 0;
    primeiroDeFolga = undefined;
    for (const m of gente) {
      if (m.faz !== "folga") continue;
      deFolga++;
      if (primeiroDeFolga === undefined) primeiroDeFolga = m.id;
    }
  }

  /** Quem trabalha onde, montes e a segunda frase da dica de cada prédio: o desenho lia isso a cada quadro. */
  function recalcularPredios(s: GameState): void {
    const tempo = ajudantesDe(s).time;
    const quem: Partial<Record<BuildingId, AjudanteId>> = {};
    for (const id of AJUDANTE_IDS) {
      const lugar = tempo[id].lugar;
      if (lugar === null || !(lugar in s.buildings)) continue;
      const predio = lugar as BuildingId;
      if (!(predio in quem)) quem[predio] = id; // o primeiro de AJUDANTE_IDS, como o `quemEstaEm` de antes
    }
    for (const id of BUILDING_IDS) {
      const montes = podeHoraExtra(id) ? montesEm(s, id) : 0;
      montesDosPredios[id] = montes;
      const aqui = quem[id];
      falaDosPredios[id] = id === "sawmill" && aqui
        ? `${AJUDANTES[aqui].nome} colhe ${Math.round(previsao(s, aqui, id, tempo[aqui].extra).recursos.madeira * (fome ? 0.5 : 1)).toLocaleString("pt-BR")} Madeira por turno`
        : aqui ? `${AJUDANTES[aqui].nome} trabalha aqui` : montes > 1 ? `${montes} montes esperando ajudante` : "";
    }
  }

  recalcularFolga();
  recalcularPredios(inicial);

  function atualizar(novo: GameState): void {
    const passouTurno = (novo.world?.turno ?? 0) > (state.world?.turno ?? 0);
    const { prontos, chegou, colheita } = mudancas(state, novo);
    const antes = heroisVistos;
    const depois = comHerois(novo).herois;
    heroisVistos = depois;
    recalcularHerois(depois);
    versaoEstado++;
    for (const id of SPECIES_IDS) if (nivelDoHeroi(depois[id]) > nivelDoHeroi(antes[id]) || depois[id].classe !== antes[id].classe) {
      alegrias.set(id, 1_300);
      // Entra na fila do desfile (o `desde` em `q.t` é carimbado no desenho, ao virar cabeça da fila);
      // quem já desfila ou espera não enfileira de novo — um segundo level-up dele só renova o festejo parado.
      if (!desfiles.some((d) => d.heroi === id)) desfiles.push({ heroi: id, desde: null });
    }
    const filaDeObras = getQueues(novo).build;
    const obrasNovas = filaDeObras.length > getQueues(state).build.length;
    // Obra que acabou limpa a martelada e o "primeiro toque" daquele prédio.
    if (martelado && !filaDeObras.some((j) => j.building === martelado)) martelado = null;
    marteladas = marteladas.filter((m) => filaDeObras.some((j) => j.building === m.predio));
    state = novo;
    gente = moradores(novo);
    void carregarSprites(gente.map((m) => m.id));
    podeEvoluir = prontosParaEvoluir(novo);
    fome = comFome(novo);
    recalcularFolga();
    recalcularPredios(novo);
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
    // Virada de turno: quem trabalhou num prédio da aldeia (a `colheita` de `mudancas`) caminha ao Centro do Chefe
    // com o que rendeu e some lá. Quem se enrolou na hora extra (`recursos` null) ou rendeu zero fica onde está.
    if (passouTurno) {
      let vez = 0;
      entregas = colheita.flatMap(({ id, predio, recursos: q }) => {
        if (q === null || q.patacas + q.madeira + q.comida <= 0) return [];
        const entrega = { id, predio, t: -vez * 240, de: ondeEstavaX.has(id) ? [ondeEstavaX.get(id)!, ondeEstavaY.get(id)!] as readonly [number, number] : undefined, lado: (vez % 3) - 1 };
        vez++;
        return [entrega];
      });
    }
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
    const pocoPos = lugarDoPoco(w, h, emPe);
    const objetos: Array<readonly [number, () => void]> = emPe ? [
      [0.4, () => pinheiro(g, w * 0.04, h * 0.4, s * 1.2, c, 1)], [0.41, () => carvalho(g, w * 0.95, h * 0.41, s * 1.1, c, 2)],
      [0.62, () => barrilzinho(g, w * 0.94, h * 0.62, s)], [0.95, () => moitaRica(g, w * 0.06, h * 0.96, s * 1.2, c, 3)],
      [0.96, () => poco(g, pocoPos.x, pocoPos.y, pocoPos.s, c)], [0.94, () => feno(g, w * 0.05, h * 0.69, s * 0.8)],
    ] : [
      [0.5, () => pinheiro(g, w * 0.012, h * 0.53, s * 1.25, c, 1)], [0.49, () => carvalho(g, w * 0.2, h * 0.5, s * 1.05, c, 2)],
      [0.49, () => pinheiro(g, w * 0.385, h * 0.5, s * 1.1, c, 3)], [0.49, () => carvalho(g, w * 0.615, h * 0.5, s * 1.05, c, 5)],
      [0.5, () => pinheiro(g, w * 0.8, h * 0.52, s * 1.2, c, 6)], [0.53, () => pinheiro(g, w * 0.985, h * 0.55, s * 1.35, c, 8)],
      [0.6, () => cerca(g, w * 0.172, h * 0.585, w * 0.215, h * 0.57, s * 0.9)], [0.6, () => cerca(g, w * 0.785, h * 0.575, w * 0.825, h * 0.59, s * 0.9)],
      [0.74, () => feno(g, w * 0.025, h * 0.78, s * un * 1.3)], [0.72, () => poco(g, pocoPos.x, pocoPos.y, pocoPos.s, c)],
      [0.7, () => { barrilzinho(g, w * 0.79, h * 0.66, s); barrilzinho(g, w * 0.805, h * 0.675, s * 0.9); }],
      [0.97, () => moitaRica(g, w * 0.02, h * 0.99, s * 1.4, c, 3)], [0.97, () => moitaRica(g, w * 0.98, h * 0.995, s * 1.5, c, 4)],
    ];
    for (const [, pintar] of [...objetos].sort((a, b) => a[0] - b[0])) pintar();
    vinheta(g, w, h, noite);
  }


  /**
   * Gradientes radiais dos prédios guardados por prédio: com o mesmo centro/raios, recriar o gradiente a cada
   * quadro (noite inteira, prédio sob o dedo) era trabalho puro de alocação. Parâmetro diferente refaz.
   */
  type GradienteRadialGuardado = { cx: number; cy: number; r0: number; r1: number; g: CanvasGradient };
  const brilhosDaNoite = new Map<BuildingId, GradienteRadialGuardado>();
  const luzesDeCima = new Map<BuildingId, GradienteRadialGuardado>();
  function gradienteRadial(
    cache: Map<BuildingId, GradienteRadialGuardado>, ctx: CanvasRenderingContext2D, id: BuildingId,
    cx: number, cy: number, r0: number, r1: number, cor0: string, cor1: string,
  ): CanvasGradient {
    const guardado = cache.get(id);
    if (guardado && guardado.cx === cx && guardado.cy === cy && guardado.r0 === r0 && guardado.r1 === r1) return guardado.g;
    const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
    g.addColorStop(0, cor0);
    g.addColorStop(1, cor1);
    cache.set(id, { cx, cy, r0, r1, g });
    return g;
  }

  /** Céus dos remendos das bandeirolas laterais do castelo, guardados por x: mesmo caso do radial acima. */
  const ceusDosRemendos = new Map<number, { py: number; fh: number; noite: boolean; g: CanvasGradient }>();

  function desenharObra(q: Tique, x: number, y: number, larg: number, alt: number, parte: number, espera: boolean, marteladaDesde: number | null = null): void {
    const { ctx } = q;
    ctx.strokeStyle = "#8a5a2c";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const k of ANDAIME_VERTICAIS) {
      ctx.moveTo(x + larg * k, y);
      ctx.lineTo(x + larg * k, y - alt * 0.82);
    }
    for (const k of ANDAIME_HORIZONTAIS) {
      ctx.moveTo(x - larg * 0.48, y - alt * k);
      ctx.lineTo(x + larg * 0.48, y - alt * k);
    }
    ctx.stroke();
    // Martelada do toque: faísca a cada batida e poeira subindo pelo andaime por ~900 ms. Em modo calmo, nada se mexe.
    const idadeMartelada = marteladaDesde === null || q.calmo ? -1 : q.t - marteladaDesde;
    const martelando = idadeMartelada >= 0 && idadeMartelada < 900;
    if (martelando) {
      const bate = (idadeMartelada % 300) / 300;
      if (bate < 0.4) estrela(ctx, x + larg * 0.3, y - alt * 0.56, 5 + bate * 22, "#ffe27a", bate * 3 + idadeMartelada / 300);
      const u = Math.max(1, larg / 120);
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const p = (idadeMartelada / 900 + i / 6) % 1;
        ctx.globalAlpha = 0.55 * (1 - p) * Math.min(1, p * 6);
        elipse(ctx, x + larg * (-0.32 + i * 0.13) + Math.sin(p * 5 + i) * 4 * u, y - alt * (0.24 + p * 0.58), (3 + p * 9) * u, (2.4 + p * 7) * u, "#d8c3a0");
      }
      ctx.restore();
    }
    if (espera) {
      letreiro(ctx, "na fila", x, y - alt * 0.82 - 14, 12, "#ffe9b0", false);
      return;
    }
    if (!q.calmo && !martelando) {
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
    if (id === "commandCenter") {
      // Só a bandeira do topo: tapa as bandeiras penduradas na parede (estandartes da arte) com remendo de pedra.
      {
        const nEstandarte = Math.min(10, Math.max(1, Math.round(nivel)));
        for (const ex of nEstandarte >= 4 ? ESTANDARTES_ALTOS_DO_CASTELO : ESTANDARTES_DO_CASTELO) {
          const bx = x + (ex / 120) * larg;
          const by = y + ((82 - nEstandarte * 0.4) / 124) * alt;
          const bw = ((9 + nEstandarte * 0.25) / 120) * larg;
          const bh = ((18 + nEstandarte * 0.8) / 124) * alt;
          ctx.save();
          ctx.fillStyle = "#aca08c";
          ctx.fillRect(bx - 2 * u, by - 4 * u, bw + 4 * u, bh + 6 * u);
          ctx.strokeStyle = "#8d8171";
          ctx.lineWidth = 1.1 * u;
          for (let yy = by + 2 * u; yy < by + bh + 2 * u; yy += 5 * u) {
            ctx.beginPath();
            ctx.moveTo(bx - 2 * u, yy);
            ctx.lineTo(bx + bw + 2 * u, yy);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      // Bandeirolas das torres laterais (nível 8+): apaga o pano com um retalho de céu — só fica a do topo.
      const nSide = Math.min(10, Math.max(1, Math.round(nivel)));
      if (nSide >= 8) {
        const noiteCastelo = (state.world ? dayOrNight(state.world) : "dia") === "noite";
        const wSide = 20 + Math.min(5, nSide * 0.5);
        for (const cxSide of [(7 + wSide / 2) / 120, (113 - wSide / 2) / 120]) {
          const pxSide = x + cxSide * larg;
          const pySide = y + ((248 - 16 * nSide) / 496) * alt;
          const fwSide = larg * 0.125 * 1.3;
          const fhSide = alt * 0.0706 * 1.3;
          const ceuGuardado = ceusDosRemendos.get(pxSide);
          let ceu: CanvasGradient;
          if (ceuGuardado && ceuGuardado.py === pySide && ceuGuardado.fh === fhSide && ceuGuardado.noite === noiteCastelo) {
            ceu = ceuGuardado.g;
          } else {
            ceu = ctx.createLinearGradient(0, pySide, 0, pySide + fhSide);
            ceu.addColorStop(0, noiteCastelo ? "#26386e" : "#8ec3e8");
            ceu.addColorStop(1, noiteCastelo ? "#3a548c" : "#c4e6f2");
            ceusDosRemendos.set(pxSide, { py: pySide, fh: fhSide, noite: noiteCastelo, g: ceu });
          }
          ctx.beginPath();
          ctx.moveTo(pxSide + fwSide * 0.05, pySide + fhSide * 0.17);
          ctx.lineTo(pxSide + fwSide * 0.467, pySide - fhSide * 0.03);
          ctx.lineTo(pxSide + fwSide * 0.967, pySide + fhSide * 0.26);
          ctx.lineTo(pxSide + fwSide * 0.8, pySide + fhSide * 0.57);
          ctx.lineTo(pxSide + fwSide, pySide + fhSide * 0.97);
          ctx.lineTo(pxSide + fwSide * 0.467, pySide + fhSide * 0.74);
          ctx.lineTo(pxSide + fwSide * 0.05, pySide + fhSide * 0.97);
          ctx.closePath();
          ctx.fillStyle = ceu;
          ctx.fill();
        }
      }
      // Bandeirinha do castelo tremulando no vento, por cima da desenhada na arte, no mesmo mastro.
      // O topo do mastro vem da arte (tools/artes/predios.js, bandeirola): torre central em x=0,5.
      const n = Math.min(10, Math.max(1, Math.round(nivel)));
      const topoFrac = (n >= 4 ? 110 - 10.8 * n : 138 - 9.2 * n) / 496;
      const px = x + larg * 0.5;
      const py = y + topoFrac * alt;
      const fw = larg * 0.125;
      const fh = alt * 0.0706;
      const onda = q.calmo ? 0 : 1;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px, py + fh * 1.25);
      ctx.lineTo(px, py);
      ctx.strokeStyle = "#a8703a";
      ctx.lineWidth = Math.max(1, 2 * u);
      ctx.stroke();
      // Uma bandeira só: base da mesma cor, um pouco maior, cobre a da arte; por cima vai a animada.
      ctx.beginPath();
      for (let i = 0; i < PONTOS_DA_BANDEIRA.length; i++) {
        const [dx, dy] = PONTOS_DA_BANDEIRA[i]!;
        const fx = px + dx * fw * 1.35 - 2 * u;
        const fy = py + dy * fh * 1.35;
        if (i === 0) ctx.moveTo(fx, fy);
        else ctx.lineTo(fx, fy);
      }
      ctx.closePath();
      ctx.fillStyle = "#c8402c";
      ctx.fill();
      ctx.beginPath();
      for (let i = 0; i < PONTOS_DA_BANDEIRA.length; i++) {
        const [dx, dy] = PONTOS_DA_BANDEIRA[i]!;
        const fx = px + dx * fw * 1.25;
        const fy = py + dy * fh * 1.25 + onda * Math.sin(t / 170 - dx * 9) * 1.7 * u * dx;
        if (i === 0) ctx.moveTo(fx, fy);
        else ctx.lineTo(fx, fy);
      }
      ctx.closePath();
      ctx.fillStyle = "#c8402c";
      ctx.fill();
      ctx.strokeStyle = VISUAL.tinta;
      ctx.lineWidth = 1.6 * u;
      ctx.stroke();
      elipse(ctx, px, py, 2*u, 2*u, "#bdb19a");
      ctx.restore();
    }
    if (id === "barracks") {
      // Treino de lança: a cada ciclo uma lança voa da frente do quartel para o feixe-alvo, finca e treme.
      const ciclo = q.calmo ? 0.9 : (t % 3_000) / 3_000;
      const chaoY = y + alt * 0.98;
      const alvoX = x + larg * 0.82;
      // Feixe-alvo de palha no chão, à direita da porta.
      ctx.save();
      elipse(ctx, alvoX, chaoY - 2 * u, 11 * u, 3.4 * u, "#00000030");
      ctx.beginPath();
      ctx.roundRect(alvoX - 8 * u, chaoY - 15 * u, 16 * u, 13 * u, 4 * u);
      ctx.fillStyle = "#d9b468";
      ctx.fill();
      ctx.strokeStyle = VISUAL.tinta;
      ctx.lineWidth = 1.6 * u;
      ctx.stroke();
      ctx.strokeStyle = "#a8703a";
      ctx.lineWidth = 1.4 * u;
      for (const dy of [-4, 0, 4]) {
        ctx.beginPath();
        ctx.moveTo(alvoX - 8 * u, chaoY + dy * u - 6 * u);
        ctx.lineTo(alvoX + 8 * u, chaoY + dy * u - 6 * u);
        ctx.stroke();
      }
      ctx.beginPath(); // círculo do alvo
      ctx.arc(alvoX, chaoY - 8.5 * u, 4.6 * u, 0, Math.PI * 2);
      ctx.fillStyle = "#e8573f";
      ctx.fill();
      ctx.strokeStyle = VISUAL.tinta;
      ctx.lineWidth = 1.3 * u;
      ctx.stroke();
      const uSoldado = Math.max(1.05, u);
      const alturaSoldado = 44 * uSoldado;
      const peX = x + larg * 0.48;
      const peY = chaoY + larg * 0.14;
      const origemX = peX + 13 * uSoldado;
      const origemY = peY - 29 * uSoldado;
      const destinoX = alvoX;
      const destinoY = chaoY - 8.5 * u;
      // Soldado de armadura (a galinha guerreira) arremessando: recua com a lança, solta no voo e comemora o acerto.
      {
        const preparando = ciclo >= 0.82;
        const arremessando = ciclo < 0.18;
        const comemorando = ciclo >= 0.18 && ciclo < 0.3;
        const braco = preparando
          ? 1.15 - ((ciclo - 0.82) / 0.18) * 3.35
          : arremessando ? -2.2 + (ciclo / 0.18) * 1.9
          : comemorando ? -2.6 + Math.sin(t / 150) * 0.25
          : 1.15 + Math.sin(t / 900) * 0.08;
        const puloSoldado = comemorando ? Math.sin(((ciclo - 0.18) / 0.12) * Math.PI) * 3 * u : 0;
        elipse(ctx, peX, peY - 1 * u, alturaSoldado * 0.34, alturaSoldado * 0.09, "#00000030");
        soldadinho(ctx, peX, peY - puloSoldado, uSoldado, braco, q.calmo ? 0 : t);
        const maoX = peX + (5 + Math.cos(braco) * 11) * uSoldado;
        const maoY = peY - puloSoldado + (-27 + Math.sin(braco) * 11) * uSoldado;
        if (preparando) desenharLanca(ctx, maoX, maoY, braco + 0.35, uSoldado);
        else if (!arremessando && !comemorando) desenharLanca(ctx, maoX, maoY, -1.35, uSoldado); // em guarda, lança erguida na mão
      }
      if (ciclo < 0.18) {
        const voo = ciclo / 0.18;
        const lx = origemX + (destinoX - origemX) * voo;
        const ly = origemY + (destinoY - origemY) * voo - Math.sin(voo * Math.PI) * 16 * u;
        const angulo = Math.atan2(
          (destinoY - origemY) - Math.cos(voo * Math.PI) * Math.PI * 16 * u / Math.max(1, (destinoX - origemX) / (17 * u)),
          destinoX - origemX,
        );
        desenharLanca(ctx, lx, ly, angulo, uSoldado);
      } else {
        const tremida = Math.sin((ciclo - 0.18) * 42) * 0.1 * Math.max(0, 1 - (ciclo - 0.18) * 1.6);
        desenharLanca(ctx, destinoX - 6 * u, destinoY, -0.5 + tremida, uSoldado);
        if (ciclo < 0.3) estrela(ctx, destinoX, destinoY - 6 * u, 8 * u, "#ffe27a", ciclo * 20);
      }
      ctx.restore();
    }
    if (id === "mint") {
      // Moeda gigante brilhando e moedinha pulando dela para o cofre, em ciclo.
      const n = Math.min(10, Math.max(1, Math.round(nivel)));
      const raio = ((48 + 1.6 * n) / 480) * larg;
      const cx = x + (188 / 480) * larg;
      const cy = y + ((318 - 1.5 * n) / 496) * alt;
      estrela(ctx, cx - raio * 0.45, cy - raio * 0.5, (q.calmo ? 5 : 5 + Math.sin(t / 240) * 1.6) * u, "#fff3b0", q.calmo ? 0 : t / 280);
      if (!q.calmo) {
        estrela(ctx, cx + raio * 0.52, cy + raio * 0.38, (4 + Math.cos(t / 310) * 1.4) * u, "#ffe27a", -t / 320);
        const ciclo = (t % 3_200) / 3_200;
        if (ciclo < 0.45) {
          const destinoX = n >= 3 ? x + larg * 0.94 : cx + raio * 1.35;
          const destinoY = n >= 3 ? y + alt * 0.92 : cy + raio * 0.85;
          const voo = ciclo / 0.45;
          const mx = cx + (destinoX - cx) * voo;
          const my = cy + (destinoY - cy) * voo - Math.sin(voo * Math.PI) * alt * 0.16;
          ctx.save();
          ctx.translate(mx, my);
          ctx.scale(Math.max(0.22, Math.abs(Math.cos(voo * Math.PI * 3))), 1); // girando no ar
          elipse(ctx, 0, 0, 5.5 * u, 5.5 * u, "#f2c14e");
          ctx.beginPath();
          ctx.arc(0, 0, 5.5 * u, 0, Math.PI * 2);
          ctx.strokeStyle = VISUAL.tinta;
          ctx.lineWidth = 1.5 * u;
          ctx.stroke();
          elipse(ctx, 0, 0, 2.6 * u, 2.6 * u, "#ffe9a6");
          ctx.restore();
          if (voo > 0.9) estrela(ctx, destinoX, destinoY - 4 * u, 7 * u, "#ffe27a", voo * 14);
        }
      }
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

  /** Folhas caindo girando e passarinhos em arco, por cima de tudo. No modo calmo, somem na hora. */
  function desenharParticulas(q: Tique): void {
    if (q.calmo) {
      particulas.length = 0;
      return;
    }
    const { ctx } = q;
    // Compacta no próprio array: o `filter` fazia um array novo a cada quadro.
    let vivas = 0;
    for (let i = 0; i < particulas.length; i++) {
      const p = particulas[i]!;
      if (q.t - p.t0 < p.dura) particulas[vivas++] = p;
    }
    particulas.length = vivas;
    for (const p of particulas) {
      const idade = Math.max(0, q.t - p.t0) / 1_000;
      const k = Math.min(1, (idade * 1_000) / p.dura);
      const alfa = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alfa);
      if (p.tipo === "folha") {
        const x = p.x + p.vx * idade + Math.sin(idade * 5 + p.fase) * p.tam * 2.2;
        const y = p.y + p.vy * idade + 90 * idade * idade;
        ctx.translate(x, y);
        ctx.rotate(p.fase + idade * p.giro);
        ctx.beginPath();
        ctx.moveTo(0, -p.tam);
        ctx.lineTo(p.tam * 0.62, 0);
        ctx.lineTo(0, p.tam);
        ctx.lineTo(-p.tam * 0.62, 0);
        ctx.closePath();
        ctx.fillStyle = p.cor;
        ctx.fill();
        ctx.lineWidth = Math.max(0.8, p.tam * 0.16);
        ctx.strokeStyle = VISUAL.tinta;
        ctx.stroke();
      } else {
        const x = p.x + p.vx * idade;
        const y = p.y + p.vy * idade + 65 * idade * idade;
        const bate = Math.sin(q.t / 55 + p.fase) * 0.95;
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(p.vy + 130 * idade, p.vx));
        ctx.lineWidth = Math.max(1, p.tam * 0.14);
        ctx.strokeStyle = VISUAL.tinta;
        ctx.beginPath(); // rabo
        ctx.moveTo(-p.tam * 0.8, 0);
        ctx.lineTo(-p.tam * 1.5, -p.tam * 0.45);
        ctx.lineTo(-p.tam * 1.5, p.tam * 0.45);
        ctx.closePath();
        ctx.fillStyle = p.cor;
        ctx.fill();
        ctx.stroke();
        ctx.save(); // asa de trás, mais apagada
        ctx.globalAlpha = Math.max(0, alfa * 0.65);
        ctx.translate(-p.tam * 0.1, -p.tam * 0.25);
        ctx.rotate(-bate * 0.7 - 0.3);
        ctx.beginPath();
        ctx.ellipse(-p.tam * 0.45, 0, p.tam * 0.75, p.tam * 0.26, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.cor;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.beginPath(); // corpo e cabeça
        ctx.ellipse(0, 0, p.tam, p.tam * 0.55, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.cor;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.tam * 0.72, -p.tam * 0.28, p.tam * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath(); // bico
        ctx.moveTo(p.tam * 1.1, -p.tam * 0.38);
        ctx.lineTo(p.tam * 1.55, -p.tam * 0.2);
        ctx.lineTo(p.tam * 1.08, -p.tam * 0.12);
        ctx.closePath();
        ctx.fillStyle = "#e8871e";
        ctx.fill();
        ctx.stroke();
        ctx.beginPath(); // olho
        ctx.arc(p.tam * 0.82, -p.tam * 0.38, Math.max(1, p.tam * 0.09), 0, Math.PI * 2);
        ctx.fillStyle = VISUAL.tinta;
        ctx.fill();
        ctx.save(); // asa batendo
        ctx.translate(-p.tam * 0.05, -p.tam * 0.2);
        ctx.rotate(-bate);
        ctx.beginPath();
        ctx.ellipse(-p.tam * 0.5, 0, p.tam * 0.85, p.tam * 0.3, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.cor;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function desenhar(q: Tique): void {
    const { ctx } = q;
    let { largura: w, altura: h } = q;
    const larguraTotal = w;
    const alturaTotal = h;
    const emPe = formatoDe(w, h) === "pe";
    const noite = (o.diaOuNoite ?? (state.world ? dayOrNight(state.world) : "dia")) === "noite";
    // Sem `agora` aqui: o relógio só é lido para a barra da obra, e na maioria dos quadros não há obra.

    // Celular alto (ex.: 1080×2340): o campo não estica na vertical inteira.
    // O desenho usa um campo limitado (proporção de 0,78) centrado — prédios e caminhos sem esticar.
    campoOffX = 0;
    campoOffY = 0;
    let campoW = larguraTotal;
    let campoH = alturaTotal;
    if (emPe) {
      campoW = Math.min(larguraTotal, alturaTotal * 0.78);
      campoH = Math.min(alturaTotal, campoW / 0.78);
      campoOffX = (larguraTotal - campoW) / 2;
      campoOffY = (alturaTotal - campoH) / 2;
    }

    // Câmera livre (item 11), como a do mapa: base encaixa o mundo (a tela em px CSS) no zoom 1,
    // `prenderCamera` impõe zoom 1..ZOOM_MAX e o centro dentro do mundo (sem folga: nunca aparece o vazio).
    // Tela e câmera iguais às do quadro anterior dão a mesma `vista` (as duas funções são puras): pula os
    // cinco objetos novos (`base`, `quadro`, mundo, câmera, vista) que nasciam a cada quadro.
    if (!camera) camera = { zoom: 1, x: larguraTotal / 2, y: alturaTotal / 2 };
    else if (totalVistoW > 0 && totalVistoH > 0 && (totalVistoW !== larguraTotal || totalVistoH !== alturaTotal)) {
      camera = { ...camera, x: (camera.x * larguraTotal) / totalVistoW, y: (camera.y * alturaTotal) / totalVistoH };
    }
    totalVistoW = larguraTotal;
    totalVistoH = alturaTotal;
    if (vistaTelaW !== larguraTotal || vistaTelaH !== alturaTotal || camera.zoom !== vistaZoom || camera.x !== vistaCamX || camera.y !== vistaCamY) {
      base = { escala: 1, dx: 0, dy: 0, girado: false, mundo: { largura: larguraTotal, altura: alturaTotal } };
      quadro = { largura: larguraTotal, altura: alturaTotal, meioX: larguraTotal / 2, meioY: alturaTotal / 2 };
      camera = prenderCamera(base, camera, quadro, ZOOM_MAX);
      vista = aplicarCamera(base, camera, quadro);
      vistaTelaW = larguraTotal;
      vistaTelaH = alturaTotal;
      vistaZoom = camera.zoom;
      vistaCamX = camera.x;
      vistaCamY = camera.y;
    }

    // A câmera vale para o mundo inteiro, fundo em cache e nuvens inclusive (estradas do fundo seguem os
    // prédios); a vinheta mora no fundo e anda com ele. No zoom 1 isto é exatamente o desenho de antes.
    // A tinta do céu por baixo só aparece além da borda do mundo (com folga 0, nunca em vista).
    const t = q.calmo ? 0 : q.t / 1_000;
    const c = tintas(noite);
    ctx.fillStyle = c.ceu[0];
    ctx.fillRect(0, 0, larguraTotal, alturaTotal);
    ctx.save();
    ctx.translate(vista.dx, vista.dy);
    ctx.scale(vista.escala, vista.escala);
    fundo(ctx, `${noite}|${emPe}`, w, h, q.densidade, (g) => pintarFundo(g, w, h, noite, emPe));
    nuvemRica(ctx, ((t * 6 + w * 0.12) % (w + 200)) - 100, h * 0.12, h / 420, c, noite ? 0.6 : 0.95);
    nuvemRica(ctx, ((t * 4 + w * 0.6) % (w + 200)) - 100, h * 0.2, h / 640, c, noite ? 0.5 : 0.85);
    ctx.translate(campoOffX, campoOffY);
    w = campoW;
    h = campoH;
    relogioMs = q.t;
    calmoAtual = q.calmo;
    vistoW = w;
    vistoH = h;
    // Virar a tela no meio do arrasto muda os postos: solta sem trocar (o herói volta ao posto dele).
    if (arrastandoHeroi && arrastandoHeroi.formato !== formatoDe(w, h)) arrastandoHeroi = null;

    alvos.length = 0;
    const lotes = lotesDe(w, h);
    const unidade = unidadeDe(w, h, emPe);
    const obras = getQueues(state).build;
    const itens = itensDaCena;
    itens.length = 0;
    // Entrega da colheita: avança o relógio de quem caminha ao Centro do Chefe (no modo calmo, quatro vezes mais depressa: fade rápido).
    for (const e of entregas) e.t += q.dt * (q.calmo ? 4 : 1);
    // Compacta no próprio array (o `filter` fazia um novo a cada quadro); o `Set` de quem entrega só nasce
    // quando alguém está de fato a caminho — na imensa maioria dos quadros a lista está vazia.
    let entregasVivas = 0;
    for (let i = 0; i < entregas.length; i++) {
      const e = entregas[i]!;
      if (e.t < 2_400) entregas[entregasVivas++] = e;
    }
    entregas.length = entregasVivas;
    const entregando = entregas.some((e) => e.t >= 0) ? new Set(entregas.filter((e) => e.t >= 0).map((e) => e.id)) : null;

    const alvoDosPredios = {} as Record<BuildingId, (typeof alvos)[number]>;
    for (const id of BUILDING_IDS) {
      const [lx, ly, tam] = lotes[id];
      const x = lx * w;
      const y = ly * h;
      const nivel = state.buildings[id];
      const festa = festas.find((f) => f.predio === id);
      const pula = festa ? 1 + Math.sin(Math.min(1, festa.t / 450) * Math.PI) * 0.16 : 1;
      const larg = unidade * tam * (0.84 + Math.min(nivel, 10) * 0.026) * (emCima === id ? 1.05 : 1);
      const alt = (larg / PROPORCAO) * pula;
      const obra = obras.find((j) => j.building === id);
      const marteladaDesde = marteladas.find((m) => m.predio === id)?.desde ?? null;
      itens.push({
        y,
        pintar: () => {
          sombra(ctx, x, y - larg * 0.03, larg * 0.6, larg * 0.13, 0.42);
          if (emCima === id || escolhido === id) {
            const luz = gradienteRadial(luzesDeCima, ctx, id, x, y - larg * 0.1, larg * 0.2, larg * 0.75, "#fff3a0cc", "#fff3a000");
            elipse(ctx, x, y - larg * 0.1, larg * 0.75, larg * 0.5, luz);
          }
          const im = imagemDoPredio(id, nivel);
          if (im) {
            ctx.drawImage(im, x - larg / 2, y - alt * 0.95, larg, alt);
            pecasMoveis(q, id, nivel, x - larg / 2, y - alt * 0.95, larg, alt);
          }
          if (noite) {
            const luz = gradienteRadial(brilhosDaNoite, ctx, id, x, y - alt * 0.2, 0, larg * 0.4, "#ffdf7e80", "#ffdf7e00");
            elipse(ctx, x, y - alt * 0.2, larg * 0.4, larg * 0.4, luz);
          }
          if (obra) {
            const { progress, waiting } = jobProgress(obra, o.agora?.() ?? new Date());
            desenharObra(q, x, y, larg, alt * ALTURA_DO_ANDAIME[id], Math.max(0.06, progress), waiting, marteladaDesde);
          }
        },
      });
      const montes = podeHoraExtra(id) ? montesDosPredios[id] : 0;
      const pilhaX = x + larg * 0.43;
      const pilhaY = y + larg * 0.05;
      const pilhaS = larg / 150;
      if (montes > 0) itens.push({
        y: y + 6,
        pintar: () => {
          const inicio = quiques.get(id);
          const k = inicio === undefined ? -1 : (q.t - inicio) / QUIQUE_DA_PILHA_MS;
          if (k < 0 || k >= 1) montinho(ctx, id, pilhaX, pilhaY, pilhaS, montes);
          else {
            // Quique ao tocar na pilha: pulo e tremida de escala, ancorados no chão da pilha.
            // Em modo calmo o movimento encolhe (quique mínimo); o som do toque continua.
            const amp = q.calmo ? 0.25 : 1;
            const pulo = Math.sin(k * Math.PI) * pilhaS * 7 * amp;
            const treme = Math.sin(k * Math.PI * 4) * (1 - k) * amp;
            elipse(ctx, pilhaX, pilhaY + pilhaS, (montes > 1 ? 24 : 14) * pilhaS, 5 * pilhaS, "#2a180d3a"); // sombra fincada: só a pilha pula
            ctx.save();
            ctx.translate(pilhaX, pilhaY);
            ctx.scale(1 + treme * 0.09, 1 - treme * 0.07 + Math.sin(k * Math.PI) * 0.05 * amp);
            ctx.translate(-pilhaX, -pilhaY);
            montinho(ctx, id, pilhaX, pilhaY - pulo, pilhaS, montes, true);
            ctx.restore();
          }
        },
      });
      const estadoDaDica = obra ? "Em obra" : podeEvoluir.has(id) ? "Já dá para evoluir" : "";
      const fala = falaDosPredios[id];
      const alvoPredio = { x: x - larg / 2, y: y - alt, w: larg, h: alt + 20, id,
        nome: `${nomeDo(id)}, nível ${nivel}`,
        dica: estadoDaDica ? (fala ? `${estadoDaDica}. ${fala}` : estadoDaDica) : fala || "Abrir",
        tocar: () => {
          // Em obra, o primeiro toque seguido só martela (faísca, poeira e um som de construção, sem abrir;
          // em modo calmo só o som, pois o desenho se suprime em desenharObra). O segundo toque seguido no
          // mesmo prédio em obra abre o painel. Sem obra, abre como sempre. No máximo um som por toque aqui.
          if (!obras.some((j) => j.building === id)) {
            martelado = null;
            o.aoTocarPredio?.(id);
            return;
          }
          if (martelado === id) {
            martelado = null;
            o.aoTocarPredio?.(id);
            return;
          }
          martelado = id;
          marteladas = [...marteladas.filter((m) => m.predio !== id), { predio: id, desde: relogioMs }];
          audio.efeito("construcao");
        },
      };
      alvos.push(alvoPredio);
      alvoDosPredios[id] = alvoPredio;
      if (montes > 0) {
        // Alvo próprio da pilha, depois do alvo do prédio (a procura é de trás para a frente) e antes
        // dos ajudantes, que continuam por cima. Retângulo pelas extensões de montes.ts (meia largura
        // 24/14 na sombra; topo 34 com três montes, 22 com menos), com folga mínima de toque.
        const meiaLargura = Math.max(42, (montes > 1 ? 24 : 14) * pilhaS + 10);
        const acima = Math.max(42, (montes >= 3 ? 34 : 22) * pilhaS + 10);
        const abaixo = Math.max(18, 6 * pilhaS + 10);
        alvos.push({ id, nome: `${nomeDo(id)} — pilha`, dica: "Tocar faz a pilha quicar; tocar de novo abre o prédio",
          x: pilhaX - meiaLargura, y: pilhaY - acima, w: meiaLargura * 2, h: acima + abaixo, pilha: true,
          tocar: () => {
            // 1º toque na pilha: quica e faz som leve, sem abrir. 2º toque na mesma pilha dentro de
            // SEGUNDO_TOQUE_NA_PILHA_MS abre o prédio e cancela o quique; depois disso, volta a quicar.
            // Tocar no resto do prédio abre direto, pelo alvo do prédio.
            const inicio = quiques.get(id);
            if (inicio !== undefined && relogioMs - inicio >= 0 && relogioMs - inicio < SEGUNDO_TOQUE_NA_PILHA_MS) {
              quiques.delete(id);
              o.aoTocarPredio?.(id);
            } else {
              quiques.set(id, relogioMs);
              audio.efeito("boing");
            }
          },
        });
      }
    }

    placasDeHerois = 0;
    let folgados = 0;
    gente.forEach((m, i) => {
      if (entregando?.has(m.id)) return; // a caminho do Centro do Chefe: o desenho dele é a entrega, mais abaixo
      const [lx, ly, tam] = lotes[m.predio];
      const raio = unidade * tam * 0.5;
      const altura = Math.max(emPe ? 46 : 38, unidade * 0.32) * (SPRITES[m.id].tamanho / 74);
      const t2 = (q.calmo ? 0 : q.t) + i * 1_370;
      const aceno = acenos.get(m.id);
      const acenoRestante = aceno ? Math.max(0, aceno.ms - q.dt) : 0;
      if (acenoRestante > 0 && aceno) aceno.ms = acenoRestante;
      else if (aceno) acenos.delete(m.id);
      let x = 0;
      let y = 0;
      let virado = false;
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
        if (emPe) {
          x = lx * w + ((n % 3) - 1) * altura * 1.02;
          y = ly * h + altura * (0.62 + Math.floor(n / 3) * 0.7);
        } else if (n < 3) {
          x = lx * w - raio * 1.08 - n * altura * 0.92;
          y = Math.min(ly * h, h * 0.835 + (h < 540 ? h * 0.05 : 0));
        } else {
          x = lx * w + raio * 0.8 + (n - 3) * altura * 0.9;
          y = h * 0.97;
        }
        faz = m.faz === "cansado" ? "tonto" : "parado";
      }
      if (fome) faz = "tonto"; // com fome, senta e reclama
      if (acenoRestante > 0 && faz !== "tonto") {
        faz = "festa"; // acenando para quem tocou: para onde estava e cumprimenta
        if (m.faz === "trabalha" && aceno) {
          x = aceno.x;
          y = aceno.y;
        }
      }
      if (m.faz === "trabalha") {
        ondeEstavaX.set(m.id, x / w);
        ondeEstavaY.set(m.id, y / h);
      } // de onde a entrega do turno vai sair
      // O golpe para um instante entre um e outro.
      const quadro = quadroEm(m.id, faz, faz === "bater" ? t2 % (duraMovimento(m.id, "bater") + 160) : t2);
      if (arrastandoAjudante?.ajudante !== m.id) itens.push({
        y,
        pintar: () => {
          sombra(ctx, x, y, altura * 0.34, altura * 0.09, 0.3);
          optsMovimento.virado = virado;
          optsMovimento.alfa = undefined;
          optsMovimento.densidade = q.densidade;
          desenharMovimento(ctx, m.id, faz, quadro, x, y, altura, optsMovimento);
          const letra = Math.max(12, altura * 0.24);
          if (acenoRestante > 0) balaoDaFrase(ctx, AJUDANTES[m.id].frase, x, y - altura * 1.12, Math.max(11, altura * 0.22), acenoRestante / 500);
          else if (m.faz === "cansado") letreiro(ctx, "z", x + altura * (0.36 + Math.sin(t2 / 600) * 0.06), y - altura * (0.8 + ((t2 / 2_400) % 1) * 0.3), letra * 1.2, "#fff6df");
          else if (m.id === primeiroDeFolga && !o.semPlacas) letreiro(ctx, deFolga > 1 ? `${deFolga} de folga` : "de folga", x, y - altura * 1.06 - Math.abs(Math.sin(t2 / 480)) * 4, letra, "#ffe27a");
          else if (m.extra) letreiro(ctx, "hora extra!", x, y - altura * 1.06, letra, "#ffd0a0");
        },
      });
      // Tocar no ajudante: ele acena, fala e faz o som dele. O prédio ao lado abre o painel.
      const predio = alvoDosPredios[m.predio];
      alvos.push({ ...predio, nome: AJUDANTES[m.id].nome, x: x - Math.max(18, altura * 0.31), y: y - Math.max(44, altura), w: Math.max(36, altura * 0.62), h: Math.max(44, altura), dica: AJUDANTE, ajudante: m.id, tocar: () => { acenos.set(m.id, { ms: 2_200, x, y }); audio.ajudante(m.id); } });
    });

    // A entrega visível da colheita: cada um caminha do seu prédio até o pé do Centro do Chefe, com o fardo do
    // prédio (feixe, tora, saco ou caixote, como nos montes) na frente do corpo, e some lá nos últimos instantes.
    entregas.forEach((e, ei) => {
      if (e.t < 0) return; // ainda não é a vez dele: continua trabalhando no prédio
      const [ccx, ccy] = lotes.commandCenter;
      const sx = e.de ? e.de[0] * w : lotes[e.predio][0] * w;
      const sy = e.de ? e.de[1] * h : lotes[e.predio][1] * h + 3;
      const dx = ccx * w - sx;
      const dy = ccy * h + 3 - sy;
      const k0 = Math.min(1, e.t / 2_400);
      const k = k0 * k0 * (3 - 2 * k0); // arranca devagar, chega devagar
      const distancia = Math.hypot(dx, dy) || 1;
      const desvio = Math.sin(k0 * Math.PI) * e.lado * unidade * 0.12; // arco de lado no meio do caminho
      const x = sx + dx * k - (dy / distancia) * desvio;
      const y = sy + dy * k + (dx / distancia) * desvio;
      const virado = dx < -2;
      const altura = Math.max(emPe ? 46 : 38, unidade * 0.32) * (SPRITES[e.id].tamanho / 74);
      const quadro = quadroEm(e.id, "andar", (q.calmo ? 0 : q.t) + ei * 1_370);
      const alfa = k0 > 0.85 ? 1 - (k0 - 0.85) / 0.15 : 1;
      const carga = e.predio === "barracks" || e.predio === "housing" ? "commandCenter" : e.predio;
      itens.push({
        y,
        pintar: () => {
          sombra(ctx, x, y, altura * 0.34, altura * 0.09, 0.3 * alfa);
          optsMovimento.virado = virado;
          optsMovimento.alfa = alfa;
          optsMovimento.densidade = q.densidade;
          desenharMovimento(ctx, e.id, "andar", quadro, x, y, altura, optsMovimento);
          ctx.save();
          ctx.globalAlpha = alfa;
          montinho(ctx, carga, x + (virado ? -1 : 1) * altura * 0.3, y - altura * 0.38, altura / 60, 1);
          ctx.restore();
        },
      });
    });

    // Fila do desfile: carimba o começo da cabeça com o relógio da cena (`q.t`) e tira quem acabou;
    // em modo calmo a fila nem anda — fica só o festejo parado de `alegrias`.
    while (desfiles.length > 0) {
      if (q.calmo) { desfiles.shift(); continue; }
      const topo = desfiles[0]!;
      let desde = topo.desde;
      if (desde === null) { desde = q.t; topo.desde = desde; }
      if (q.t - desde >= DESFILE_MS) { desfiles.shift(); continue; }
      break;
    }

    if (o.aoTocarHeroi) {
      const formatoDosPostos = formatoDe(w, h);
      // Posto de destino do arrasto, para acender quem está nele; null quando não há arrasto nem destino.
      const slotDestino = arrastandoHeroi ? slotMaisPerto(formatoDosPostos, arrastandoHeroi.slot, arrastandoHeroi.x, arrastandoHeroi.y) : null;
      const destinoId = slotDestino ? donoDoPosto(formatoDosPostos).get(slotDestino) : undefined;
      let idxHeroi = 0;
      for (const id of SPECIES_IDS) {
        const nvHeroi = nivelDosHerois[id];
        const [px, py, viradoPosto] = POSTOS[formatoDosPostos][slotDe(formatoDosPostos, id)];
        let x = px * w;
        let y = py * h;
        let virado = viradoPosto;
        const sendoArrastado = arrastandoHeroi?.id === id;
        const altura = Math.max(emPe ? 62 : 46, unidade * (emPe ? 0.5 : 0.47)) * (0.6 + (SPRITES[id].tamanho / 80) * 0.4) * (emCima === id ? 1.08 : 1) * (sendoArrastado ? 1.12 : 1);
        const alegria = alegrias.get(id) ?? 0;
        if (alegria > 0) alegrias.set(id, alegria - q.dt);
        const t2 = q.calmo ? 0 : q.t;
        let quadro: QuadroId = alegria > 0 ? "festa" : fome ? "tonto" : "parado";
        let mov = quadro === "festa" ? festejar(id, t2, px * 97) : quadro === "tonto" ? balancar(t2, px * 97) : respirar(id, t2, px * 97);
        // Rastro de estrelinhas atrás de quem desfila: posições anteriores do mesmo caminho.
        // Só nasce durante o desfile (raro): nos quadros comuns eram seis arrays vazios por quadro.
        let rastro: Array<readonly [number, number]> | null = null;
        const topoDesfile = desfiles[0];
        const desdeDesfile = topoDesfile && topoDesfile.heroi === id ? topoDesfile.desde : null;
        if (!sendoArrastado && !q.calmo && desdeDesfile !== null) {
          const ms = q.t - desdeDesfile;
          if (ms >= 0 && ms < DESFILE_MS) {
            const { k, festa } = ritmoDoDesfile(ms);
            // Sai em direção ao meio da praça; o arco fica perto do posto e não passa da borda do campo.
            const lado = px * w > w / 2 ? -1 : 1;
            const posicaoDe = (kk: number): readonly [number, number] => {
              const [ox, oy] = deslocamentoDoDesfile(kk, lado, altura * 1.05, altura * 0.38, altura);
              return [Math.min(w - altura * 0.45, Math.max(altura * 0.45, px * w + ox)), py * h + oy];
            };
            [x, y] = posicaoDe(k);
            virado = lado * Math.cos(k * Math.PI * 2) < 0;
            // "correndo" é o quadro de andar da folha dos heróis (a mesma do desenho no posto), intercalado com "festa".
            quadro = festa ? "festa" : "correndo";
            mov = festa ? festejar(id, t2, px * 97) : andar(id, ms / 640);
            for (const atraso of [0.04, 0.08, 0.12, 0.16]) if (k - atraso > 0) (rastro ??= []).push(posicaoDe(k - atraso));
          }
        }
        // Arrastado: os pés seguem o dedo, por cima do posto (e do desfile, suspenso acima).
        if (sendoArrastado && arrastandoHeroi) {
          x = arrastandoHeroi.x;
          y = arrastandoHeroi.y;
        }
        const rastroDaVez = rastro;
        itens.push({
          y,
          pintar: () => {
            sombra(ctx, x, y, altura * 0.4, altura * 0.11, 0.36);
            if (id === escolhido || emCima === id || sendoArrastado || id === destinoId) {
              ctx.beginPath();
              ctx.ellipse(x, y, altura * 0.5, altura * 0.16, 0, 0, Math.PI * 2);
              ctx.strokeStyle = "#fff3a0";
              ctx.lineWidth = Math.max(3, altura * 0.05);
              ctx.stroke();
            }
            if (rastroDaVez && rastroDaVez.length > 0) {
              const rastroAtual = rastroDaVez;
              ctx.save();
              rastroAtual.forEach(([tx, ty], i) => {
                const f = 1 - i / rastroAtual.length;
                ctx.globalAlpha = 0.25 + f * 0.6;
                estrela(ctx, tx, ty - altura * (0.3 + i * 0.17), Math.max(4, altura * 0.085) * (0.55 + f * 0.55), "#ffd84d", t2 / 380 + i * 1.3);
              });
              ctx.restore();
            }
            optsBicho.altura = altura;
            optsBicho.densidade = q.densidade;
            optsBicho.virado = virado;
            optsBicho.angulo = mov.angulo * (virado ? -1 : 1);
            optsBicho.esticaX = mov.esticaX;
            optsBicho.esticaY = mov.esticaY;
            optsBicho.alfa = undefined;
            optsBicho.curva = mov.curva;
            optsBicho.pernas = mov.pernas;
            optsBicho.clarao = undefined;
            desenharBicho(ctx, id, quadro, x, y + mov.dy * altura, optsBicho);
            const desdeCoracoes = coracoes.get(id);
            if (!q.calmo && desdeCoracoes !== undefined) {
              const idade = q.t - desdeCoracoes;
              if (idade < 0 || idade >= 1_200) coracoes.delete(id);
              else {
                const cabecaY = y + mov.dy * altura - altura * 0.92;
                ctx.save();
                for (let i = 0; i < 6; i++) {
                  // Um coração ou estrela a cada 110ms, subindo por 600ms: os seis morrem dentro de ~1,2s.
                  const idadeParticula = idade - i * 110;
                  if (idadeParticula < 0 || idadeParticula > 600) continue;
                  const fase = idadeParticula / 600;
                  const sx = x + ((i % 3) - 1) * altura * 0.26 + Math.sin(fase * Math.PI * 2 + i * 1.7) * altura * 0.05;
                  const sy = cabecaY - fase * altura * 0.5 - (i % 2) * altura * 0.04;
                  ctx.globalAlpha = Math.sin(Math.min(1, fase) * Math.PI);
                  const tam = Math.max(5, altura * 0.09) * (0.75 + fase * 0.45);
                  if (i % 2 === 0) coracao(ctx, sx, sy, tam, "#ef5d7a", Math.sin(fase * Math.PI * 2 + i) * 0.25);
                  else estrela(ctx, sx, sy, tam, "#ffd84d", fase * 2 + i);
                }
                ctx.restore();
              }
            }
          },
        });
        placaHeroiX[idxHeroi] = x;
        placaHeroiY[idxHeroi] = y;
        placaHeroiNv[idxHeroi] = nvHeroi;
        placasDeHerois = idxHeroi + 1;
        idxHeroi++;
        alvos.push({
          x: x - Math.max(24, altura * 0.5), y: y - altura, w: Math.max(48, altura), h: altura + 18,
          id, nome: `${HEROIS[id].nome}, nível ${nvHeroi}`, dica: "Ver a ficha. Arraste para trocar de posto",
          // Primeiro toque só festeja, com corações; o segundo no mesmo herói em até 4s abre a ficha.
          tocar: () => {
            const agoraMs = relogioMs;
            const segundoToque = ultimoHeroi?.id === id && agoraMs - ultimoHeroi.em < 4_000;
            ultimoHeroi = { id, em: agoraMs };
            alegrias.set(id, segundoToque ? 850 : 1_200);
            audio.especie(id);
            if (segundoToque) o.aoTocarHeroi?.(id);
            else coracoes.set(id, agoraMs);
          },
        });
      }
    }

    if (o.aoTocarPresente && o.temPresente?.()) {
      const [px, py] = PRESENTE[formatoDe(w, h)];
      const x = px * w;
      const y = py * h;
      const lado = Math.max(26, unidade * 0.17);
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

    // O poço em si segue pintado no fundo cacheado (`poco` em pintarFundo, no mesmo lugarDoPoco); aqui entram só a animação do toque e, depois da medição, o alvo.
    const pocoP = lugarDoPoco(larguraTotal, alturaTotal, emPe);
    const pocoBaseX = pocoP.x - campoOffX;
    const pocoBaseY = pocoP.y - campoOffY;
    const pocoEscala = pocoP.s;
    if (!q.calmo && q.t - sapoEm < DURACAO_DO_SAPO) {
      const k = Math.max(0, (q.t - sapoEm) / DURACAO_DO_SAPO);
      const dir = pocoBaseX > w * 0.62 ? -1 : 1;
      itens.push({ y: pocoBaseY, pintar: () => animacaoDoPoco(ctx, pocoBaseX, pocoBaseY, pocoEscala, k, dir, c.pedra) });
    }

    if (o.aoMedir) {
      // Os ajudantes andam e a pilha é parte do prédio: o Tab para só no que fica parado.
      // Nomes/dicas só mudam com o state (`versaoEstado`) e as posições só com tela/câmera: sem mudança em
      // nenhum dos dois, a chave seria a mesma — monta-se só quando algo muda, não a cada quadro.
      const escalaChave = vista.escala.toFixed(3);
      const dxChave = vista.dx.toFixed(1);
      const dyChave = vista.dy.toFixed(1);
      if (versaoEstado !== medidoVersao || w !== medidoW || h !== medidoH || escalaChave !== medidoEscala || dxChave !== medidoDx || dyChave !== medidoDy) {
        medidoVersao = versaoEstado;
        medidoW = w;
        medidoH = h;
        medidoEscala = escalaChave;
        medidoDx = dxChave;
        medidoDy = dyChave;
        const parados = alvos.filter((a) => a.dica !== AJUDANTE && !a.pilha);
        // A câmera entra na chave: arrastar/aproximar remede os botões da Tab para o lugar novo na tela.
        const chave = `${w}x${h}|${escalaChave}|${dxChave},${dyChave}|${parados.map((a) => a.nome + a.dica).join()}`;
        if (chave !== medido) {
          medido = chave;
          o.aoMedir(parados.map(({ tocar: _, ...lugar }) => lugarNaTela(lugar)));
        }
      }
    }
    // Alvo do poço por último na lista: `alvoEm` procura de trás para a frente, então ele ganha do prédio/herói embaixo e do toque no fundo (`aoTocarNada`). Depois da medição de propósito: o botão invisível da Tab (AldeiaViva) só sabe abrir prédio, herói e presente, e um id "poco" cairia no onHeroi. Toque e mouse funcionam normalmente.
    alvos.push({
      id: "poco", nome: "Poço da vila", dica: "Tocar e ver o sapinho",
      x: pocoBaseX - Math.max(28, 20 * pocoEscala), y: pocoBaseY - Math.max(52, 46 * pocoEscala),
      w: Math.max(56, 40 * pocoEscala), h: Math.max(56, 48 * pocoEscala),
      tocar: () => { sapoEm = relogioMs; audio.efeito("boing"); },
    });
    itens.sort((a, b) => a.y - b.y);
    for (const item of itens) item.pintar();

    // Arrasto de ajudante: anel no prédio sob o dedo (verde se pode escalar, vermelho se não) e o fantasma nele.
    if (arrastandoAjudante) {
      const arrasto = arrastandoAjudante;
      const predio = predioEm(arrasto.x, arrasto.y);
      if (predio) {
        const [lx, ly, tam] = lotes[predio];
        const pode = problemaDaOrdem(state, arrasto.ajudante, predio) === null;
        elipse(ctx, lx * w, ly * h - 2, unidade * tam * 0.62, unidade * tam * 0.16, pode ? "#57bb3f33" : "#e5484d2e");
        ctx.beginPath();
        ctx.ellipse(lx * w, ly * h - 2, unidade * tam * 0.62, unidade * tam * 0.16, 0, 0, Math.PI * 2);
        ctx.strokeStyle = pode ? "#57bb3f" : "#e5484d";
        ctx.lineWidth = Math.max(3, unidade * 0.045);
        ctx.stroke();
      }
      const fantasma = paraMundo(vista, arrasto.x, arrasto.y);
      const gx = fantasma.x - campoOffX;
      const gy = fantasma.y - campoOffY;
      const alturaFantasma = Math.max(emPe ? 46 : 38, unidade * 0.32) * (SPRITES[arrasto.ajudante].tamanho / 74);
      sombra(ctx, gx, gy, alturaFantasma * 0.34, alturaFantasma * 0.09, 0.35);
      ctx.save();
      ctx.globalAlpha = 0.92;
      optsMovimento.virado = false;
      optsMovimento.alfa = undefined;
      optsMovimento.densidade = q.densidade;
      desenharMovimento(ctx, arrasto.ajudante, "andar", quadroEm(arrasto.ajudante, "andar", q.calmo ? 0 : q.t), gx, gy, alturaFantasma, optsMovimento);
      ctx.restore();
    }

    if (noite) {
      // Noite sobre o mundo inteiro (não só o campo): com a câmera aproximada, o retângulo do campo não basta.
      ctx.fillStyle = "#141a4a2e";
      ctx.fillRect(-campoOffX, -campoOffY, larguraTotal, alturaTotal);
    }
    const letra = w < 520 ? 11 : w >= 1600 ? 17 : 13;
    for (const id of o.semPlacas ? [] : BUILDING_IDS) {
      const [lx, ly] = lotes[id];
      const y = ly * h + 2;
      const larguraDaPlaca = plaquinhaAldeia(ctx, `${nomeDo(id)} ${state.buildings[id]}`, lx * w, y, letra);
      if (podeEvoluir.has(id)) {
        const raio = letra + 1;
        setaDeEvoluir(ctx, lx * w + larguraDaPlaca / 2 + raio * 0.8, y + (letra + 6) / 2 - (q.calmo ? 0 : Math.abs(Math.sin(q.t / 480 + lx * 5)) * 4), raio);
      }
    }
    const letraPlacaHeroi = w < 520 ? 11 : w >= 1600 ? 16 : 12;
    for (let i = 0; i < placasDeHerois; i++) plaquinhaAldeia(ctx, `Nv ${placaHeroiNv[i]}`, placaHeroiX[i]!, placaHeroiY[i]! + 2, letraPlacaHeroi);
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
    // Compacta no próprio array, como as entregas e as partículas.
    let festasVivas = 0;
    for (let i = 0; i < festas.length; i++) {
      const f = festas[i]!;
      if (f.t < 1_700) festas[festasVivas++] = f;
    }
    festas.length = festasVivas;
    for (const c of subindo) {
      c.t += q.dt;
      if (c.t < 0) continue;
      const [lx, ly] = lotes[c.predio];
      const k = c.t / 2_200;
      ctx.globalAlpha = Math.max(0, 1 - k ** 3);
      c.textos.forEach(([texto, cor], i) => letreiro(ctx, texto, lx * w, ly * h - unidade * (0.42 + (q.calmo ? 0.2 : k * 0.34)) - i * letra * 1.7, letra * 1.55, cor));
      ctx.globalAlpha = 1;
    }
    let subindoVivos = 0;
    for (let i = 0; i < subindo.length; i++) {
      const c = subindo[i]!;
      if (c.t < 2_200) subindo[subindoVivos++] = c;
    }
    subindo.length = subindoVivos;
    if (fome) letreiro(ctx, "A vila está com fome!", w / 2, h * 0.24, Math.min(24, w / 16), "#ffb09a");
    desenharParticulas(q);
    ctx.restore();
  }

  /** O que foi desenhado por último está na frente: procura de trás para a frente da lista. */
  const alvoEm = (x: number, y: number) => {
    // Ponto da tela -> mundo (câmera) -> campo: os alvos continuam guardados em coordenadas do campo.
    const noMundo = paraMundo(vista, x, y);
    const localX = noMundo.x - campoOffX;
    const localY = noMundo.y - campoOffY;
    for (let i = alvos.length - 1; i >= 0; i--) {
      const a = alvos[i]!;
      if (localX >= a.x && localX <= a.x + a.w && localY >= a.y && localY <= a.y + a.h) return a;
    }
    return null;
  };

  /** Prédio sob um ponto do canvas (pixels CSS), ignorando ajudantes, heróis e o presente por cima dele. */
  const predioEm = (x: number, y: number): BuildingId | null => {
    const noMundo = paraMundo(vista, x, y);
    const localX = noMundo.x - campoOffX;
    const localY = noMundo.y - campoOffY;
    for (let i = alvos.length - 1; i >= 0; i--) {
      const a = alvos[i]!;
      if (a.ajudante !== undefined || !(BUILDING_IDS as readonly string[]).includes(a.id)) continue;
      if (localX >= a.x && localX <= a.x + a.w && localY >= a.y && localY <= a.y + a.h) return a.id as BuildingId;
    }
    return null;
  };

  /** Toque no fundo (árvores/chão): folhas caem girando e passarinhos voam em arco. Com prédio, herói ou ajudante embaixo, só o alvo toca. */
  const tocarNoFundo = (x: number, y: number) => {
    const alvo = alvoEm(x, y);
    if (alvo) {
      alvo.tocar();
      return;
    }
    if (!calmoAtual) {
      const noMundo = paraMundo(vista, x, y);
      const lx = noMundo.x - campoOffX;
      const ly = noMundo.y - campoOffY;
      // Partícula nasce no campo (que a câmera escala): dividir pelo zoom mantém o tamanho na tela.
      const escala = Math.max(0.7, Math.min(1.5, Math.min((vistoW || 800) / 800, (vistoH || 600) / 600))) / (vista.escala || 1);
      const verdes = ["#5aa832", "#7bc043", "#3e7d26", "#a8c256"] as const;
      for (let i = 0; i < 14; i++) {
        particulas.push({
          tipo: "folha",
          x: lx + (Math.random() - 0.5) * 70 * escala,
          y: ly + (Math.random() - 0.5) * 40 * escala,
          vx: (Math.random() - 0.5) * 90 * escala,
          vy: -(20 + Math.random() * 70) * escala,
          giro: (Math.random() - 0.5) * 10,
          fase: Math.random() * Math.PI * 2,
          tam: (4.5 + Math.random() * 3.5) * escala,
          cor: verdes[i % verdes.length]!,
          t0: relogioMs,
          dura: 1_200 + Math.random() * 400,
        });
      }
      const cores = ["#7aa5d2", "#d29a6b", "#9db38a"] as const;
      for (let i = 0; i < 3; i++) {
        const lado = Math.random() < 0.5 ? -1 : 1;
        particulas.push({
          tipo: "passaro",
          x: lx + (Math.random() - 0.5) * 24 * escala,
          y: ly + (Math.random() - 0.5) * 16 * escala,
          vx: lado * (100 + Math.random() * 70) * escala,
          vy: -(110 + Math.random() * 80) * escala,
          fase: Math.random() * Math.PI * 2,
          tam: (8 + Math.random() * 3) * escala,
          cor: cores[i % cores.length]!,
          t0: relogioMs,
          dura: 1_500,
        });
      }
      if (particulas.length > 60) particulas.splice(0, particulas.length - 60);
      audio.efeito("flecha");
    }
    o.aoTocarNada?.();
  };

  const palco = criarPalco(canvas, {
    desenhar,
    aoTocar: tocarNoFundo,
    // Câmera livre (item 11): arrasto anda, pinça/roda aproxima no ponto. Precedência com os arrastos de
    // bicho: o palco chama `aoComecarArrasto` antes de `aoMover` no mesmo movimento, então se o gesto
    // pegou um ajudante (item 6/7) ou um herói (item 8), `arrastando*`/`cameraTravada` já estão postos e a câmera fica quieta;
    // se o arrasto não pegou ninguém, o mesmo gesto vira câmera. Pinça cancela o arrasto no palco, então
    // aproximar volta a valer na hora.
    aoMover: (dx, dy) => {
      if (arrastandoAjudante || arrastandoHeroi || cameraTravada || !camera) return;
      camera = prenderCamera(base, { zoom: camera.zoom, x: camera.x - dx / vista.escala, y: camera.y - dy / vista.escala }, quadro, ZOOM_MAX);
    },
    aoAproximar: (fator, x, y) => {
      if (arrastandoAjudante || arrastandoHeroi || cameraTravada || !camera || !quadro.largura) return;
      camera = zoomNoPonto(base, camera, fator, x, y, quadro, ZOOM_MAX);
    },
    aoComecarArrasto: (x0, y0, x, y) => {
      const alvo = alvoEm(x0, y0);
      const ajudante = alvo?.ajudante;
      if (o.aoEscalarAjudante && ajudante && gente.find((m) => m.id === ajudante)?.faz === "folga" && !problemaDaOrdem(state, ajudante, "farm")) {
        arrastandoAjudante = { ajudante, x, y };
        emCima = null;
        o.aoPassar?.(null);
        return;
      }
      // Herói da praça (item 8): o mesmo gesto troca os postos. Toque curto nunca chega aqui (o palco só
      // abre o arrasto depois do limiar de 9px) e soltar com arrasto não vira toque (o palco não chama
      // aoTocar nesse caminho), então a ficha só abre no toque, como antes.
      if (!o.aoTocarHeroi || !alvo || !(SPECIES_IDS as readonly string[]).includes(alvo.id)) return;
      const id = alvo.id as SpeciesId;
      const formato = formatoDe(vistoW || canvas.clientWidth, vistoH || canvas.clientHeight);
      const comeco = campoDe(x0, y0);
      const agora = campoDe(x, y);
      const ancoraX = alvo.x + alvo.w / 2;
      const ancoraY = alvo.y + alvo.h - 18;
      arrastandoHeroi = {
        id, formato, slot: postoDe(formato, id).slot,
        ancoraX, ancoraY, comecoX: comeco.x, comecoY: comeco.y,
        x: ancoraX + (agora.x - comeco.x), y: ancoraY + (agora.y - comeco.y),
      };
      cameraTravada = true;
      emCima = null;
      o.aoPassar?.(null);
    },
    aoArrastar: (x, y) => {
      if (arrastandoAjudante) arrastandoAjudante = { ...arrastandoAjudante, x, y };
      const heroiArrastado = arrastandoHeroi;
      if (heroiArrastado) {
        const p = campoDe(x, y);
        heroiArrastado.x = heroiArrastado.ancoraX + (p.x - heroiArrastado.comecoX);
        heroiArrastado.y = heroiArrastado.ancoraY + (p.y - heroiArrastado.comecoY);
      }
    },
    aoSoltarArrasto: (x, y) => {
      const arrasto = arrastandoAjudante;
      arrastandoAjudante = null;
      if (!arrasto) {
        const heroi = arrastandoHeroi;
        arrastandoHeroi = null;
        cameraTravada = false;
        if (!heroi) return;
        const p = campoDe(x, y);
        const destino = slotMaisPerto(heroi.formato, heroi.slot, heroi.ancoraX + (p.x - heroi.comecoX), heroi.ancoraY + (p.y - heroi.comecoY));
        if (!destino) return; // soltou longe de outro posto: volta ao seu, sem trocar
        const dono = donoDoPosto(heroi.formato);
        const outro = dono.get(destino)!;
        dono.set(destino, heroi.id);
        dono.set(heroi.slot, outro);
        slotDosHerois.delete(heroi.formato); // o mapa inverso de `slotDe` se refaz na próxima leitura
        alegrias.set(heroi.id, 850);
        return;
      }
      const predio = predioEm(x, y);
      if (predio && problemaDaOrdem(state, arrasto.ajudante, predio) === null) o.aoEscalarAjudante?.(arrasto.ajudante, predio);
    },
    aoCancelarArrasto: () => {
      arrastandoAjudante = null;
      arrastandoHeroi = null;
      cameraTravada = false;
    },
    temAlgo: (x, y) => {
      const a = alvoEm(x, y);
      if ((a?.id ?? null) !== emCima) {
        emCima = a?.id ?? null;
        o.aoPassar?.(a ? lugarNaTela(a) : null);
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
