/**
 * As folhas de animação das habilidades, em img/habilidades: o personagem com a arma dele, em seis quadros pintados.
 *
 *   1 parado · 2 começa · 3 preparo no máximo · 4 ACERTA · 5 passa do ponto · 6 volta
 *
 * Toda folha tem a mesma medida: 3 x 2 quadros de 512, com o pé em (215, 451) e o bicho parado com 297 de altura. Por isso
 * não há medida por folha, só os tempos. Todos olham para a direita; o jogo espelha.
 *
 * Só baixe quem vai lutar: `carregarHabilidades(["galinha", "tatu"])`. Enquanto a folha não chega, ou se a habilidade não
 * tem folha, a cena usa os movimentos comuns. Tela pequena usa a folha leve, com metade do tamanho.
 */
import { habilidadesDe } from "../core/habilidades";
import type { Lutador } from "./movimentos";
import type { AjudanteId } from "../core/game";

// O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui, por isso não há laço.
export const FOLHAS_DE_HABILIDADE: Partial<Record<string, { cheia: string; leve: string }>> = {
  escudada: { cheia: new URL("../../img/habilidades/escudada.webp", import.meta.url).href, leve: new URL("../../img/habilidades/escudada-leve.webp", import.meta.url).href },
  ovoNaCara: { cheia: new URL("../../img/habilidades/ovoNaCara.webp", import.meta.url).href, leve: new URL("../../img/habilidades/ovoNaCara-leve.webp", import.meta.url).href },
  "poder-ovelha": { cheia: new URL("../../img/habilidades/poder-ovelha.webp", import.meta.url).href, leve: new URL("../../img/habilidades/poder-ovelha-leve.webp", import.meta.url).href },
  noDeTrico: { cheia: new URL("../../img/habilidades/noDeTrico.webp", import.meta.url).href, leve: new URL("../../img/habilidades/noDeTrico-leve.webp", import.meta.url).href },
  cobertorzinho: { cheia: new URL("../../img/habilidades/cobertorzinho.webp", import.meta.url).href, leve: new URL("../../img/habilidades/cobertorzinho-leve.webp", import.meta.url).href },
  flechaNoPe: { cheia: new URL("../../img/habilidades/flechaNoPe.webp", import.meta.url).href, leve: new URL("../../img/habilidades/flechaNoPe-leve.webp", import.meta.url).href },
  duasFlechas: { cheia: new URL("../../img/habilidades/duasFlechas.webp", import.meta.url).href, leve: new URL("../../img/habilidades/duasFlechas-leve.webp", import.meta.url).href },
  cabecada: { cheia: new URL("../../img/habilidades/cabecada.webp", import.meta.url).href, leve: new URL("../../img/habilidades/cabecada-leve.webp", import.meta.url).href },
  pisao: { cheia: new URL("../../img/habilidades/pisao.webp", import.meta.url).href, leve: new URL("../../img/habilidades/pisao-leve.webp", import.meta.url).href },
  rasteiraDoLobo: { cheia: new URL("../../img/habilidades/rasteiraDoLobo.webp", import.meta.url).href, leve: new URL("../../img/habilidades/rasteiraDoLobo-leve.webp", import.meta.url).href },
  desafinada: { cheia: new URL("../../img/habilidades/desafinada.webp", import.meta.url).href, leve: new URL("../../img/habilidades/desafinada-leve.webp", import.meta.url).href },
  "poder-urso": { cheia: new URL("../../img/habilidades/poder-urso.webp", import.meta.url).href, leve: new URL("../../img/habilidades/poder-urso-leve.webp", import.meta.url).href },
  patadaLarga: { cheia: new URL("../../img/habilidades/patadaLarga.webp", import.meta.url).href, leve: new URL("../../img/habilidades/patadaLarga-leve.webp", import.meta.url).href },
  lambuzada: { cheia: new URL("../../img/habilidades/lambuzada.webp", import.meta.url).href, leve: new URL("../../img/habilidades/lambuzada-leve.webp", import.meta.url).href },
  "poder-ganso": { cheia: new URL("../../img/habilidades/poder-ganso.webp", import.meta.url).href, leve: new URL("../../img/habilidades/poder-ganso-leve.webp", import.meta.url).href },
  "jeito-ganso": { cheia: new URL("../../img/habilidades/jeito-ganso.webp", import.meta.url).href, leve: new URL("../../img/habilidades/jeito-ganso-leve.webp", import.meta.url).href },
  asaNaCara: { cheia: new URL("../../img/habilidades/asaNaCara.webp", import.meta.url).href, leve: new URL("../../img/habilidades/asaNaCara-leve.webp", import.meta.url).href },
  "poder-tatu": { cheia: new URL("../../img/habilidades/poder-tatu.webp", import.meta.url).href, leve: new URL("../../img/habilidades/poder-tatu-leve.webp", import.meta.url).href },
  "jeito-tatu": { cheia: new URL("../../img/habilidades/jeito-tatu.webp", import.meta.url).href, leve: new URL("../../img/habilidades/jeito-tatu-leve.webp", import.meta.url).href },
  rasteiraDeRabo: { cheia: new URL("../../img/habilidades/rasteiraDeRabo.webp", import.meta.url).href, leve: new URL("../../img/habilidades/rasteiraDeRabo-leve.webp", import.meta.url).href },
  "poder-urubu": { cheia: new URL("../../img/habilidades/poder-urubu.webp", import.meta.url).href, leve: new URL("../../img/habilidades/poder-urubu-leve.webp", import.meta.url).href },
  "jeito-urubu": { cheia: new URL("../../img/habilidades/jeito-urubu.webp", import.meta.url).href, leve: new URL("../../img/habilidades/jeito-urubu-leve.webp", import.meta.url).href },
  agouro: { cheia: new URL("../../img/habilidades/agouro.webp", import.meta.url).href, leve: new URL("../../img/habilidades/agouro-leve.webp", import.meta.url).href },
  "poder-tamandua": { cheia: new URL("../../img/habilidades/poder-tamandua.webp", import.meta.url).href, leve: new URL("../../img/habilidades/poder-tamandua-leve.webp", import.meta.url).href },
  "jeito-tamandua": { cheia: new URL("../../img/habilidades/jeito-tamandua.webp", import.meta.url).href, leve: new URL("../../img/habilidades/jeito-tamandua-leve.webp", import.meta.url).href },
  abracoApertado: { cheia: new URL("../../img/habilidades/abracoApertado.webp", import.meta.url).href, leve: new URL("../../img/habilidades/abracoApertado-leve.webp", import.meta.url).href },
  "truque-marreco": { cheia: new URL("../../img/habilidades/truque-marreco.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-marreco-leve.webp", import.meta.url).href },
  "truque-pombo": { cheia: new URL("../../img/habilidades/truque-pombo.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-pombo-leve.webp", import.meta.url).href },
  "truque-rinoceronte": { cheia: new URL("../../img/habilidades/truque-rinoceronte.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-rinoceronte-leve.webp", import.meta.url).href },
  "truque-toupeira": { cheia: new URL("../../img/habilidades/truque-toupeira.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-toupeira-leve.webp", import.meta.url).href },
  "truque-morcego": { cheia: new URL("../../img/habilidades/truque-morcego.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-morcego-leve.webp", import.meta.url).href },
  "truque-gamba": { cheia: new URL("../../img/habilidades/truque-gamba.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-gamba-leve.webp", import.meta.url).href },
  "truque-formiga": { cheia: new URL("../../img/habilidades/truque-formiga.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-formiga-leve.webp", import.meta.url).href },
  "truque-cupim": { cheia: new URL("../../img/habilidades/truque-cupim.webp", import.meta.url).href, leve: new URL("../../img/habilidades/truque-cupim-leve.webp", import.meta.url).href },
};

export const FOLHA = { colunas: 3, linhas: 2, quadro: 512, pe: [215, 451], altura: 297, contato: 3 } as const;
/** Quanto dura cada quadro, em ms: o preparo segura, o golpe é seco e a graça fica no último. */
export const TEMPOS_DA_FOLHA = [70, 110, 230, 210, 130, 420] as const;

/** Quando acerta, em ms desde o começo. */
export const CONTATO_DA_FOLHA = TEMPOS_DA_FOLHA.slice(0, FOLHA.contato).reduce((a, b) => a + b, 0);
export const DURA_A_FOLHA = TEMPOS_DA_FOLHA.reduce((a, b) => a + b, 0);

const imagens = new Map<string, HTMLImageElement>();
const pedidas = new Set<string>();
const leve = () => Math.min(innerWidth, 1_240) * Math.min(2, devicePixelRatio || 1) < 1_300;

/** Baixa as folhas de quem está na luta. Não segura a cena: quem chegar tarde aparece com o movimento comum. */
export function carregarHabilidades(quem: Iterable<Lutador>): void {
  for (const id of new Set(quem)) for (const h of habilidadesDe(id as Exclude<Lutador, AjudanteId>)) {
    const folha = FOLHAS_DE_HABILIDADE[h.id];
    if (!folha || pedidas.has(h.id)) continue;
    pedidas.add(h.id);
    const im = new Image();
    im.src = leve() ? folha.leve : folha.cheia;
    im.decode().then(() => void imagens.set(h.id, im), () => {
      console.warn(`Animação não carregou: ${h.id}`);
      pedidas.delete(h.id); // a próxima cena tenta de novo
    });
  }
}

export const temFolha = (id: string): boolean => imagens.has(id);

/** Quadro em que a folha está `t` ms depois de começar. */
export function quadroDaFolha(t: number): number {
  let fim = 0;
  for (let i = 0; i < TEMPOS_DA_FOLHA.length; i++) {
    fim += TEMPOS_DA_FOLHA[i]!;
    if (t < fim) return i;
  }
  return TEMPOS_DA_FOLHA.length - 1;
}

/** Desenha um quadro com o pé em (x, y). `altura` é a do bicho parado. Devolve false se a folha ainda não chegou. */
export function desenharFolha(
  g: CanvasRenderingContext2D, id: string, quadro: number, x: number, y: number, altura: number,
  o: { virado?: boolean; clarao?: number; giro?: number } = {},
): boolean {
  const im = imagens.get(id);
  if (!im) return false;
  const lado = im.naturalWidth / FOLHA.colunas;
  const e = altura / FOLHA.altura;
  const [px, py] = FOLHA.pe;
  const pintar = () => g.drawImage(
    im, (quadro % FOLHA.colunas) * lado, Math.floor(quadro / FOLHA.colunas) * lado, lado, lado, -px, -py, FOLHA.quadro, FOLHA.quadro,
  );
  g.save();
  g.translate(x, y);
  g.scale(o.virado ? -e : e, e);
  if (o.giro) { // a bola de casco gira pelo meio dela
    g.translate(0, -FOLHA.altura * 0.42);
    g.rotate(o.giro);
    g.translate(0, FOLHA.altura * 0.42);
  }
  pintar();
  if (o.clarao && o.clarao > 0) {
    g.globalCompositeOperation = "lighter"; // o Safari não tem ctx.filter
    g.globalAlpha *= Math.min(1, o.clarao);
    pintar();
  }
  g.restore();
  return true;
}
