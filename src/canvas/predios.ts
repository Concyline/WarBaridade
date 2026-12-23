/**
 * Prédios da aldeia: um desenho por nível, de 1 a 10. A cada nível mudam o material da parede e do telhado
 * (barro, tábua, tora, seixo, pedra, enxaimel, tijolo, pedra clara e mármore com ouro) e entra uma peça nova.
 *
 * As artes saem de tools/artes/predios.js. Só é baixado o nível que aparece na tela.
 */
import type { BuildingId } from "../core/game";
import { DESENHOS_DOS_PREDIOS, type DesenhoDoPredio } from "./predios-data";

/** Largura / altura do desenho. */
export const PROPORCAO = 120 / 124;

function desenhoDe(id: BuildingId, nivel: number): DesenhoDoPredio {
  const niveis = DESENHOS_DOS_PREDIOS[id];
  return niveis[Math.min(niveis.length, Math.max(1, Math.round(nivel))) - 1]!;
}

/** Onde ficam as peças que se mexem, em partes da largura e da altura do desenho. */
export const pecasDo = (id: BuildingId, nivel: number): Omit<DesenhoDoPredio, "url"> => desenhoDe(id, nivel);

/** Endereço do desenho, para <img>. */
export const fonteDoPredio = (id: BuildingId, nivel: number): string => desenhoDe(id, nivel).url;

const prontas = new Map<string, HTMLImageElement>();
/** Devolve null enquanto a imagem não chega. Ao mudar de nível, segura o desenho de antes para a casa não piscar. */
export function imagemDoPredio(id: BuildingId, nivel: number): HTMLImageElement | null {
  const url = fonteDoPredio(id, nivel);
  let im = prontas.get(url);
  if (!im) {
    im = new Image();
    im.src = url;
    prontas.set(url, im);
  }
  if (im.complete && im.naturalWidth > 0) return im;
  const antes = nivel > 1 ? prontas.get(fonteDoPredio(id, nivel - 1)) : undefined;
  return antes?.complete && antes.naturalWidth > 0 ? antes : null;
}
