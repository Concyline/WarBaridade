import { BALANCE } from "../core/balance";
import type { GameState } from "../core/game";
import { HEROIS } from "../core/herois";
import { resumoDaLuta, type Desfecho } from "../core/jogada";
import type { Aba } from "./Jogo";
import { Custo } from "./Icone";
import { emTurnos, listarTropa } from "./textos";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";
import "./tabuleiro.css";

export function Relatorio({ desfecho: d, lugar, game, onClose }: { desfecho: Desfecho; lugar: string; game: GameState; onClose(destino: Aba): void }) {
  const { venceu } = d;
  const chefe = game.world?.ias.find((ia) => ia.id === d.contra);
  const caidos = d.bando.filter((m) => m.caiu).map((m) => HEROIS[m.heroi].nome);
  const titulo = venceu
    ? d.lado === "ataque" ? `${lugar} é seu!` : `${lugar} continua seu!`
    : d.lado === "ataque" ? "Vexame com estilo" : `${lugar} foi embora`;
  return (
    <article className={`wb-cartao wb-relatorio${venceu ? "" : " derrota"}`} aria-labelledby="relatorio-titulo">
      <div className="wb-relatorio-festa" aria-hidden="true">
        {d.bando.map((m) => <span key={m.heroi} className={m.caiu ? "caiu" : ""}><RetratoDoBicho id={m.heroi} pose={m.caiu || !venceu ? "tonto" : "festa"} altura={96} /></span>)}
      </div>
      <p className="wb-selo">{venceu ? "Vitória" : "Derrota"}</p>
      <h2 id="relatorio-titulo">{titulo}</h2>
      <p>{d.sozinho && `${chefe?.vila ?? "A marcha"} chegou, e o bando se defendeu sem você. `}{resumoDaLuta(d)} Foram {d.rodadas} {d.rodadas === 1 ? "rodada" : "rodadas"}.</p>
      <ul>
        <li><strong>{venceu ? "Saque:" : "Consolo que veio no bolso:"}</strong> <Custo custo={d.premio} /></li>
        {venceu && d.lado === "ataque" && <li><strong>Território:</strong> {lugar} agora produz para você.</li>}
        {d.chegaram && <li><strong>Mudaram de lado e já estão trabalhando na vila:</strong> {listarTropa(d.chegaram)}.</li>}
        {d.guarda && <li><strong>Sem cama livre, ficaram morando em {lugar}:</strong> {listarTropa(d.guarda)}.</li>}
        <li>{caidos.length === 0 ? "Ninguém do bando caiu." : `Voltou de carona, vendo estrelas: ${caidos.join(", ")}. Amanhã ninguém lembra.`}</li>
        {!venceu && (
          <li>
            Nenhum prédio foi rebaixado. O bando está com vergonha: contra outros chefes, bate {Math.round((1 - BALANCE.base.vergonhaForca) * 100)}% mais fraco
            por {emTurnos(Math.ceil(BALANCE.resultado.vergonhaMin / BALANCE.mundo.turnoMin))}.
          </li>
        )}
        {!venceu && d.lado === "defesa" && <li>A terra mudou de dono, mas dá para tomar de volta.</li>}
      </ul>
      {!venceu && <p className="wb-nota">Dica: treine os heróis na aldeia, ou mude a arrumação. A mesma terra tem sempre os mesmos inimigos.</p>}
      <div className="wb-linha">
        <button type="button" className="wb-btn forte" onClick={() => onClose("mapa")}>Voltar ao mapa</button>
        <button type="button" className="wb-btn" onClick={() => onClose("aldeia")}>{venceu ? "Ir para a aldeia" : "Treinar os heróis"}</button>
      </div>
    </article>
  );
}
