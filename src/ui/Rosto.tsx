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

/** O rosto do herói num círculo. É enfeite: o nome vem escrito ao lado. */
export function Rosto({ id, jeito = "" }: { id: SpeciesId; jeito?: string }) {
  return <span className={`wb-rosto ${jeito}`} aria-hidden="true" style={{ backgroundImage: `url(${ROSTOS[id]})` }} />;
}
