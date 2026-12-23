import type { Lutador } from "../canvas/movimentos";
import { ePintado, PINTADOS, rostoDo } from "../canvas/pintados";
import type { SpeciesId } from "../core/game";
import "./tabuleiro.css";

// O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui.
const ROSTOS: Record<SpeciesId, string> = {
  galinha: new URL("../../img/rostos/galinha.webp", import.meta.url).href,
  ovelha: new URL("../../img/rostos/ovelha.webp", import.meta.url).href,
  coruja: new URL("../../img/rostos/coruja.webp", import.meta.url).href,
  javali: new URL("../../img/rostos/javali.webp", import.meta.url).href,
  lobo: new URL("../../img/rostos/lobo.webp", import.meta.url).href,
  urso: new URL("../../img/rostos/urso.webp", import.meta.url).href,
};

/** O rosto de um bicho num círculo. É enfeite: o nome vem escrito ao lado. */
export function Rosto({ id, jeito = "" }: { id: Lutador; jeito?: string }) {
  return <span className={`wb-rosto ${jeito}`} aria-hidden="true" style={ePintado(id) ? recorte(id) : { backgroundImage: `url(${ROSTOS[id]})` }} />;
}

/** Vilão, servo e ajudante não têm retrato pronto: a pintura inteira aparece ampliada, com a cabeça no meio. */
function recorte(id: Parameters<typeof rostoDo>[0]) {
  const { url, folha: { w, h } } = PINTADOS[id];
  const { x, y, lado } = rostoDo(id);
  const pct = (de: number, total: number) => `${total === lado ? 0 : ((de - lado / 2) / (total - lado)) * 100}%`;
  return { backgroundImage: `url(${url})`, backgroundSize: `${(w / lado) * 100}% auto`, backgroundPosition: `${pct(x, w)} ${pct(y, h)}` };
}
