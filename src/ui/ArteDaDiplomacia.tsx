/**
 * As artes pintadas da diplomacia, em img/diplomacia: a clareira do encontro, os quatro chefes com quatro humores, o lugar
 * e a vila de cada um, e os desenhos dos botões.
 *
 * Os chefes estão em quadros iguais, de 512 x 512, com o pé na mesma linha: trocar de humor não mexe o bicho de lugar.
 * A clareira do computador e a do celular em pé ficam em diplomacia.css, para o aparelho baixar só a dele.
 */
import type { ContatoDiplomatico } from "../core/diplomacy";
import type { VilaoId } from "../core/viloes";
import "./diplomacia.css";

export type Humor = "contente" | "serio" | "fala" | "bravo";
export type Conversa = "presentear" | "trocar" | "alianca" | "paz" | "guerra" | "trair" | "romper";

// O Vite só enxerga o arquivo se o caminho estiver escrito inteiro aqui, por isso não há laço.
export const CHEFES: Record<VilaoId, Record<Humor, string>> = {
  tatu: {
    contente: new URL("../../img/diplomacia/tatu-contente.webp", import.meta.url).href,
    serio: new URL("../../img/diplomacia/tatu-serio.webp", import.meta.url).href,
    fala: new URL("../../img/diplomacia/tatu-fala.webp", import.meta.url).href,
    bravo: new URL("../../img/diplomacia/tatu-bravo.webp", import.meta.url).href,
  },
  urubu: {
    contente: new URL("../../img/diplomacia/urubu-contente.webp", import.meta.url).href,
    serio: new URL("../../img/diplomacia/urubu-serio.webp", import.meta.url).href,
    fala: new URL("../../img/diplomacia/urubu-fala.webp", import.meta.url).href,
    bravo: new URL("../../img/diplomacia/urubu-bravo.webp", import.meta.url).href,
  },
  tamandua: {
    contente: new URL("../../img/diplomacia/tamandua-contente.webp", import.meta.url).href,
    serio: new URL("../../img/diplomacia/tamandua-serio.webp", import.meta.url).href,
    fala: new URL("../../img/diplomacia/tamandua-fala.webp", import.meta.url).href,
    bravo: new URL("../../img/diplomacia/tamandua-bravo.webp", import.meta.url).href,
  },
  ganso: {
    contente: new URL("../../img/diplomacia/ganso-contente.webp", import.meta.url).href,
    serio: new URL("../../img/diplomacia/ganso-serio.webp", import.meta.url).href,
    fala: new URL("../../img/diplomacia/ganso-fala.webp", import.meta.url).href,
    bravo: new URL("../../img/diplomacia/ganso-bravo.webp", import.meta.url).href,
  },
};
export const LUGARES: Record<VilaoId, string> = {
  tatu: new URL("../../img/diplomacia/lugar-tatu.webp", import.meta.url).href,
  urubu: new URL("../../img/diplomacia/lugar-urubu.webp", import.meta.url).href,
  tamandua: new URL("../../img/diplomacia/lugar-tamandua.webp", import.meta.url).href,
  ganso: new URL("../../img/diplomacia/lugar-ganso.webp", import.meta.url).href,
};
export const VILAS: Record<VilaoId, string> = {
  tatu: new URL("../../img/diplomacia/vila-tatu.webp", import.meta.url).href,
  urubu: new URL("../../img/diplomacia/vila-urubu.webp", import.meta.url).href,
  tamandua: new URL("../../img/diplomacia/vila-tamandua.webp", import.meta.url).href,
  ganso: new URL("../../img/diplomacia/vila-ganso.webp", import.meta.url).href,
};
export const BOTOES: Record<Conversa, string> = {
  presentear: new URL("../../img/diplomacia/botao-presentear.webp", import.meta.url).href,
  trocar: new URL("../../img/diplomacia/botao-trocar.webp", import.meta.url).href,
  alianca: new URL("../../img/diplomacia/botao-alianca.webp", import.meta.url).href,
  paz: new URL("../../img/diplomacia/botao-paz.webp", import.meta.url).href,
  guerra: new URL("../../img/diplomacia/botao-guerra.webp", import.meta.url).href,
  trair: new URL("../../img/diplomacia/botao-trair.webp", import.meta.url).href,
  romper: new URL("../../img/diplomacia/botao-romper.webp", import.meta.url).href,
};

/** A cara do chefe: quem tem proposta na mesa quer falar; senão, vale a relação com o jogador. */
export const humorDoChefe = (relacao: ContatoDiplomatico["relacao"], quer: boolean): Humor =>
  quer ? "fala" : relacao === "guerra" ? "bravo" : relacao === "alianca" || relacao === "amizade" ? "contente" : "serio";

/** O chefe em pé. `altura` é a do bicho, em pixels: o quadro tem folga em volta para braço, arma e papel. */
export function Chefe({ quem, humor, altura }: { quem: VilaoId; humor: Humor; altura: number }) {
  const lado = Math.round((altura * 512) / 400);
  return <img className="wb-chefe" src={CHEFES[quem][humor]} alt="" width={lado} height={lado} draggable={false} />;
}

/** O fundo da tela: a clareira pintada, com fogo, fumaça, bandeiras e folhas se mexendo devagar. */
export function Clareira() {
  return (
    <div className="wb-cenario" aria-hidden="true">
      <div className="wb-clareira-pintada">
        <i className="bandeira a" /><i className="bandeira b" /><i className="bandeira c" /><i className="bandeira d" />
        <i className="fumaca" /><i className="fumaca depois" /><i className="fogo" /><i className="clarao" />
        <i className="folha a" /><i className="folha b" /><i className="folha c" />
      </div>
    </div>
  );
}

/** Desenho pequeno na frente do nome do botão. O nome continua escrito. */
export function DesenhoDoBotao({ de }: { de: Conversa }) {
  return <img className="wb-desenho" src={BOTOES[de]} alt="" width={96} height={96} draggable={false} />;
}
