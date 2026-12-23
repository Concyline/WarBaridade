/**
 * Os heróis vivos do tabuleiro: 115 a 119 quadros por herói, em img/herois.
 *
 * O golpe tem que encostar no alvo: cada folha traz o quadro do contato e o alcance da arma. Quem bate avança até a
 * ponta da arma parar no corpo do alvo, e dano, faísca e reação saem nesse mesmo instante.
 *
 * Só baixe quem vai lutar: `carregarMovimentos(["urso", "lobo"])`. Enquanto a folha não chega, `desenharMovimento`
 * devolve false e a cena usa os sprites comuns. Tela pequena usa a folha leve, com metade do tamanho.
 */
import type { SpeciesId } from "../core/game";
import { SPECIES_IDS } from "../core/game";
import { LARGURA_DA_FOLHA, MOVIMENTOS, type Movendo } from "./movimentos-data";

export type { Movendo } from "./movimentos-data";

// O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui, por isso não há laço.
const FOLHAS: Record<SpeciesId, { cheia: string; leve: string }> = {
  galinha: { cheia: new URL("../../img/herois/galinha.webp", import.meta.url).href, leve: new URL("../../img/herois/galinha-leve.webp", import.meta.url).href },
  ovelha: { cheia: new URL("../../img/herois/ovelha.webp", import.meta.url).href, leve: new URL("../../img/herois/ovelha-leve.webp", import.meta.url).href },
  coruja: { cheia: new URL("../../img/herois/coruja.webp", import.meta.url).href, leve: new URL("../../img/herois/coruja-leve.webp", import.meta.url).href },
  javali: { cheia: new URL("../../img/herois/javali.webp", import.meta.url).href, leve: new URL("../../img/herois/javali-leve.webp", import.meta.url).href },
  lobo: { cheia: new URL("../../img/herois/lobo.webp", import.meta.url).href, leve: new URL("../../img/herois/lobo-leve.webp", import.meta.url).href },
  urso: { cheia: new URL("../../img/herois/urso.webp", import.meta.url).href, leve: new URL("../../img/herois/urso-leve.webp", import.meta.url).href },
};

const imagens = new Map<SpeciesId, HTMLImageElement>();
const cargas = new Map<SpeciesId, Promise<void>>();

/** A folha cheia só faz diferença quando o campo passa de uns 1.300 pixels reais de largura. */
const telaPequena = () => Math.min(innerWidth, 1_240) * Math.min(2, devicePixelRatio || 1) < 1_300;

export function carregarMovimentos(quem: Iterable<SpeciesId>): Promise<void> {
  const leve = telaPequena();
  return Promise.all([...new Set(quem)].map((id) => {
    const antes = cargas.get(id);
    if (antes) return antes;
    const im = new Image();
    im.src = FOLHAS[id][leve ? "leve" : "cheia"];
    const carga = im.decode().then(() => void imagens.set(id, im), () => {
      console.warn(`Movimentos não carregaram: ${id}`);
      cargas.delete(id); // a próxima cena tenta de novo
    });
    cargas.set(id, carga);
    return carga;
  })).then(() => undefined);
}

/** Altura de cada herói parado, em unidades do campo. */
export const ALTURA: Record<SpeciesId, number> = { galinha: 92, ovelha: 92, coruja: 86, javali: 104, lobo: 112, urso: 122 };

/** Desenha um quadro com o pé em (x, y). Devolve false se a folha ainda não chegou. */
export function desenharMovimento(
  g: CanvasRenderingContext2D, id: SpeciesId, a: Movendo, i: number, x: number, y: number, altura: number,
  o: { virado?: boolean; alfa?: number; clarao?: number } = {},
): boolean {
  const im = imagens.get(id);
  if (!im) return false;
  const { quadros, altura: daFolha } = MOVIMENTOS[id];
  const lista = quadros[a];
  const [fx, fy, w, h, px, py] = lista[Math.max(0, Math.min(lista.length - 1, i))]!;
  const e = altura / daFolha;
  const f = im.naturalWidth / LARGURA_DA_FOLHA;
  const pintar = () => g.drawImage(im, fx * f, fy * f, w * f, h * f, -px, -py, w, h);
  g.save();
  g.translate(x, y);
  g.scale(o.virado ? -e : e, e);
  g.globalAlpha *= o.alfa ?? 1;
  pintar();
  if (o.clarao && o.clarao > 0) {
    g.globalCompositeOperation = "lighter"; // o Safari não tem ctx.filter
    g.globalAlpha *= Math.min(1, o.clarao);
    pintar();
  }
  g.restore();
  return true;
}

// ── Tempos ──

/** Quanto dura cada quadro, em ms. No golpe, a subida é lenta, a descida é seca e o contato segura um instante. */
const MS: Record<Movendo, number> = {
  parado: 100, andar: 40, bater: 46, poder: 48, guarda: 45, defesa: 110, apanhar: 45, cair: 55, tonto: 90, festa: 55, chega: 40,
};
const PESO: Record<SpeciesId, number> = { galinha: 0.8, ovelha: 0.95, coruja: 0.9, javali: 1, lobo: 0.85, urso: 1.15 };
const EM_LACO: ReadonlySet<Movendo> = new Set(["parado", "andar", "defesa", "tonto", "festa"]);

function tempoDoQuadro(id: SpeciesId, a: Movendo, i: number): number {
  if (a !== "bater") return MS[a];
  const { contato } = MOVIMENTOS[id];
  if (i === contato) return 95;
  if (id !== "coruja" && i < contato && i >= contato - 2) return 30;
  return MS.bater * PESO[id];
}
const TEMPOS = Object.fromEntries(SPECIES_IDS.map((id) => [id, Object.fromEntries(
  Object.entries(MOVIMENTOS[id].quadros).map(([a, lista]) => [a, lista.map((_, i) => tempoDoQuadro(id, a as Movendo, i))]),
)])) as Record<SpeciesId, Record<Movendo, number[]>>;

const soma = (l: readonly number[]) => l.reduce((x, y) => x + y, 0);
export const duraMovimento = (id: SpeciesId, a: Movendo): number => soma(TEMPOS[id][a]);

/** Quadro em que o movimento está `t` ms depois de começar. */
export function quadroEm(id: SpeciesId, a: Movendo, t: number): number {
  const tempos = TEMPOS[id][a];
  const total = soma(tempos);
  const agora = EM_LACO.has(a) ? ((t % total) + total) % total : Math.max(0, t);
  let fim = 0;
  for (let i = 0; i < tempos.length; i++) {
    fim += tempos[i]!;
    if (agora < fim) return i;
  }
  return tempos.length - 1;
}

// ── O golpe encosta no alvo ──

/** Quando a arma encosta (ou a flecha sai), em ms desde o começo do golpe. */
export const contatoMs = (id: SpeciesId): number => soma(TEMPOS[id].bater.slice(0, MOVIMENTOS[id].contato));
/** Do pé até a ponta da arma no contato, em unidades do campo. */
export const alcanceDaArma = (id: SpeciesId): number => (MOVIMENTOS[id].alcance * ALTURA[id]) / MOVIMENTOS[id].altura;

const MEIO_CORPO: Record<SpeciesId, number> = { galinha: 0.3, ovelha: 0.34, coruja: 0.3, javali: 0.34, lobo: 0.2, urso: 0.3 };
const ALTURA_DA_BATIDA: Record<SpeciesId, number> = { galinha: 0.42, ovelha: 0.5, coruja: 0.58, javali: 0.66, lobo: 0.62, urso: 0.27 };
/** Meia largura do corpo: onde a arma encosta em quem apanha. */
export const meioCorpo = (id: SpeciesId): number => ALTURA[id] * MEIO_CORPO[id];
/** A que altura a arma de cada um acerta. */
export const alturaDaBatida = (id: SpeciesId): number => ALTURA[id] * ALTURA_DA_BATIDA[id];

/** Distância do pé do atacante até o pé do alvo no instante do contato. */
export const distanciaDoGolpe = (quem: SpeciesId, alvo: SpeciesId): number => alcanceDaArma(quem) + meioCorpo(alvo) * 0.55;

const suave = (k: number) => k * k * (3 - 2 * k);
/** Quanto do caminho até o alvo o atacante já andou: recua um pouco, chega junto com o contato, segura e volta. */
export function avancoDoGolpe(id: SpeciesId, t: number): number {
  const contato = contatoMs(id);
  const arranca = contato - 150;
  const solta = contato + 130;
  if (t < arranca) return -0.12 * suave(Math.max(0, t / arranca));
  if (t < contato) return -0.12 + 1.12 * suave((t - arranca) / 150);
  if (t < solta) return 1;
  return Math.max(0, 1 - suave(Math.min(1, (t - solta) / (duraMovimento(id, "bater") - solta))));
}

/** Topo da cabeça de quem está tonto, a partir do pé: é onde ficam os efeitos da derrota. */
export function cabecaDoTonto(id: SpeciesId, altura = ALTURA[id]): { x: number; y: number } {
  const e = altura / MOVIMENTOS[id].altura;
  return { x: MOVIMENTOS[id].cabeca[0] * e, y: MOVIMENTOS[id].cabeca[1] * e };
}
