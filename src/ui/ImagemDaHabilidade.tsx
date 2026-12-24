import { SPECIES_IDS, type SpeciesId } from "../core/game";
import { habilidadesDe, type JeitoDeSair } from "../core/habilidades";
import type { CorpoId } from "../core/viloes";
import { CenaDaHabilidade } from "./CenaDaHabilidade";
import "./habilidade.css";

/**
 * O ícone pintado de cada habilidade (512 x 512, sem moldura). Para tirar um do jogo, apague a linha dele: a cena antiga volta.
 * O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui.
 */
export const ICONES: Partial<Record<string, string>> = {
  "poder-galinha": new URL("../../img/icones/icone-poder-galinha.webp", import.meta.url).href,
  escudada: new URL("../../img/icones/icone-escudada.webp", import.meta.url).href,
  ovoNaCara: new URL("../../img/icones/icone-ovoNaCara.webp", import.meta.url).href,
  "poder-ovelha": new URL("../../img/icones/icone-poder-ovelha.webp", import.meta.url).href,
  noDeTrico: new URL("../../img/icones/icone-noDeTrico.webp", import.meta.url).href,
  cobertorzinho: new URL("../../img/icones/icone-cobertorzinho.webp", import.meta.url).href,
  "poder-coruja": new URL("../../img/icones/icone-poder-coruja.webp", import.meta.url).href,
  flechaNoPe: new URL("../../img/icones/icone-flechaNoPe.webp", import.meta.url).href,
  duasFlechas: new URL("../../img/icones/icone-duasFlechas.webp", import.meta.url).href,
  "poder-javali": new URL("../../img/icones/icone-poder-javali.webp", import.meta.url).href,
  cabecada: new URL("../../img/icones/icone-cabecada.webp", import.meta.url).href,
  pisao: new URL("../../img/icones/icone-pisao.webp", import.meta.url).href,
  "poder-lobo": new URL("../../img/icones/icone-poder-lobo.webp", import.meta.url).href,
  rasteiraDoLobo: new URL("../../img/icones/icone-rasteiraDoLobo.webp", import.meta.url).href,
  desafinada: new URL("../../img/icones/icone-desafinada.webp", import.meta.url).href,
  "poder-urso": new URL("../../img/icones/icone-poder-urso.webp", import.meta.url).href,
  patadaLarga: new URL("../../img/icones/icone-patadaLarga.webp", import.meta.url).href,
  lambuzada: new URL("../../img/icones/icone-lambuzada.webp", import.meta.url).href,
  "poder-ganso": new URL("../../img/icones/icone-poder-ganso.webp", import.meta.url).href,
  "jeito-ganso": new URL("../../img/icones/icone-jeito-ganso.webp", import.meta.url).href,
  asaNaCara: new URL("../../img/icones/icone-asaNaCara.webp", import.meta.url).href,
  "poder-tatu": new URL("../../img/icones/icone-poder-tatu.webp", import.meta.url).href,
  "jeito-tatu": new URL("../../img/icones/icone-jeito-tatu.webp", import.meta.url).href,
  rasteiraDeRabo: new URL("../../img/icones/icone-rasteiraDeRabo.webp", import.meta.url).href,
  "poder-urubu": new URL("../../img/icones/icone-poder-urubu.webp", import.meta.url).href,
  "jeito-urubu": new URL("../../img/icones/icone-jeito-urubu.webp", import.meta.url).href,
  agouro: new URL("../../img/icones/icone-agouro.webp", import.meta.url).href,
  "poder-tamandua": new URL("../../img/icones/icone-poder-tamandua.webp", import.meta.url).href,
  "jeito-tamandua": new URL("../../img/icones/icone-jeito-tamandua.webp", import.meta.url).href,
  abracoApertado: new URL("../../img/icones/icone-abracoApertado.webp", import.meta.url).href,
  "truque-marreco": new URL("../../img/icones/icone-truque-marreco.webp", import.meta.url).href,
  "truque-pombo": new URL("../../img/icones/icone-truque-pombo.webp", import.meta.url).href,
  "truque-rinoceronte": new URL("../../img/icones/icone-truque-rinoceronte.webp", import.meta.url).href,
  "truque-toupeira": new URL("../../img/icones/icone-truque-toupeira.webp", import.meta.url).href,
  "truque-morcego": new URL("../../img/icones/icone-truque-morcego.webp", import.meta.url).href,
  "truque-gamba": new URL("../../img/icones/icone-truque-gamba.webp", import.meta.url).href,
  "truque-formiga": new URL("../../img/icones/icone-truque-formiga.webp", import.meta.url).href,
  "truque-cupim": new URL("../../img/icones/icone-truque-cupim.webp", import.meta.url).href,
};

/** Quando ela sai, só pelo id. Dá a cor da moldura. */
export function jeitoDe(id: string): JeitoDeSair {
  if (/^(jeito|truque)-/.test(id)) return "sempre";
  if (!id.startsWith("poder-")) return "sozinha";
  return SPECIES_IDS.some((e) => id === `poder-${e}`) ? "grito" : "aviso";
}

/** Começa a baixar os ícones de quem está na luta, para eles já estarem prontos quando a habilidade sair. */
export function adiantarIcones(quem: readonly (SpeciesId | CorpoId)[]): void {
  for (const { id, sai } of [...new Set(quem)].flatMap(habilidadesDe)) {
    const icone = ICONES[id];
    if (icone && sai !== "sempre") new Image().src = icone;
  }
}

/** A imagem de uma habilidade: o ícone com a moldura do jogo ou, enquanto ele faltar, a cena com os bichos. */
export function ImagemDaHabilidade({ id, nome }: { id: string; nome: string }) {
  const icone = ICONES[id];
  if (!icone) return <CenaDaHabilidade id={id} nome={nome} />;
  return <img className={`wb-icone-hab ${jeitoDe(id)}`} src={icone} alt={nome} width={512} height={512} decoding="async" draggable={false} />;
}
