import { habilidadesDe, type FichaDaHabilidade, type JeitoDeSair } from "../core/habilidades";
import type { SpeciesId } from "../core/game";
import { maiuscula } from "../core/world";
import type { CorpoId } from "../core/viloes";
import { ImagemDaHabilidade } from "./ImagemDaHabilidade";
import "./habilidade.css";

/** Quando a habilidade sai, em duas ou três palavras. */
export const QUANDO_SAI: Record<JeitoDeSair, string> = {
  grito: "com o seu grito", aviso: "avisa uma rodada antes", sempre: "vale a luta toda", sozinha: "sai sozinha, de vez em quando",
};

/** Uma habilidade: a imagem, quando sai, o que faz e a história dela. */
export function Habilidade({ ficha, curta = false }: { ficha: FichaDaHabilidade; /** Sem a história: para caber no meio da luta. */ curta?: boolean }) {
  return (
    <article className={`wb-hab ${ficha.sai}${curta ? " curta" : ""}`}>
      <ImagemDaHabilidade id={ficha.id} nome={ficha.nome} />
      <div>
        <strong>{ficha.nome}</strong>
        <small>{maiuscula(QUANDO_SAI[ficha.sai])}</small>
        <p>{maiuscula(ficha.faz)}.</p>
        {!curta && <q>{ficha.lore}</q>}
      </div>
    </article>
  );
}

/** Todas as habilidades de um herói, de um vilão ou de um servo. */
export function Habilidades({ de, curtas = false }: { de: SpeciesId | CorpoId; curtas?: boolean }) {
  return <div className="wb-habs">{habilidadesDe(de).map((f) => <Habilidade key={f.id} ficha={f} curta={curtas} />)}</div>;
}
