import { BALANCE } from "../core/balance";
import { SPECIES } from "../core/game";
import type { Desfecho } from "../core/jogada";
import { JOGADOR } from "../core/world";
import type { Aba } from "./Jogo";
import { costSummary, emTurnos, listarTropa } from "./textos";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";

export function Relatorio({ desfecho, lugar, onClose }: { desfecho: Desfecho; lugar: string; onClose(destino: Aba): void }) {
  const { lado, relatorio, meu, guarda = {} } = desfecho;
  const aliados = desfecho.aliados.filter((a) => a.ia !== JOGADOR);
  const daTerra = desfecho.aliados.find((a) => a.ia === JOGADOR);
  const venceu = relatorio.vencedor === lado;
  const minhas = meu[lado];
  const ficaram = listarTropa(guarda);
  const capturados = lado !== "ataque" ? "" : listarTropa(
    Object.fromEntries(SPECIES.map((s) => [s.id, relatorio.capturados[s.id] - (guarda[s.id] ?? 0)])),
  );
  const titulo = venceu
    ? lado === "ataque" ? `${lugar} é seu!` : `${lugar} continua seu!`
    : lado === "ataque" ? "Vexame com estilo" : `${lugar} foi embora`;

  return (
    <article className={`wb-cartao wb-relatorio${venceu ? "" : " derrota"}`} aria-labelledby="relatorio-titulo">
      <div className="wb-relatorio-festa" aria-hidden="true">
        {SPECIES.filter((s) => minhas.enviados[s.id] > 0).map((s) => <RetratoDoBicho key={s.id} id={s.id} pose={venceu ? "festa" : "tonto"} altura={96} />)}
      </div>
      <p className="wb-selo">{venceu ? "Vitória" : "Derrota"}</p>
      <h2 id="relatorio-titulo">{titulo}</h2>
      <p>{relatorio.resumo}</p>

      <div className="wb-colunas">
        <section>
          <h3>{venceu ? "O que você ganhou" : "O que aconteceu com a vila"}</h3>
          {venceu ? (
            <ul>
              <li><strong>Saque:</strong> {costSummary(relatorio.saque)}</li>
              {relatorio.conquista && <li><strong>Território:</strong> {lugar} agora produz para você.</li>}
              {capturados && <li><strong>Entraram para a sua tropa:</strong> {capturados}</li>}
              {ficaram && <li><strong>Sem cama livre, ficaram de guarda em {lugar}:</strong> {ficaram}</li>}
            </ul>
          ) : (
            <ul>
              <li>Nenhum prédio foi rebaixado.</li>
              <li>
                A tropa está com vergonha: {Math.round((1 - relatorio.vergonha.forca) * 100)}% mais fraca por
                {" "}{emTurnos(Math.ceil(relatorio.vergonha.duracaoMin / BALANCE.mundo.turnoMin))}. Depois passa.
              </li>
              {lado === "defesa" && <li>A terra mudou de dono, mas dá para tomar de volta.</li>}
            </ul>
          )}
        </section>
        <section>
          <h3>Sua tropa</h3>
          <table>
            <thead><tr><th scope="col">Bicho</th><th scope="col">Foram</th><th scope="col">Tombos</th><th scope="col">Fugiram</th></tr></thead>
            <tbody>
              {SPECIES.filter((s) => minhas.enviados[s.id] > 0).map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.name}</th>
                  <td>{minhas.enviados[s.id]}</td><td>{minhas.caidos[s.id]}</td><td>{minhas.perdas[s.id]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>Quem só levou tombo volta andando. Quem fugiu, fugiu: de cada 10 tombos, uns {Math.round((venceu ? BALANCE.resultado.perdaVencedor : BALANCE.resultado.perdaPerdedor) * 10)} não voltam.</small>
          {lado === "ataque" && <p className="wb-nota">Quem lutou só ataca de novo no próximo turno. Até lá, pode trabalhar e defender.</p>}
        </section>
      </div>

      {daTerra && <p><strong>Guarda da terra na luta:</strong> {listarTropa(daTerra.tropa)}.</p>}
      {aliados.length > 0 && <p><strong>Aliados na luta:</strong> {aliados.map((a) => listarTropa(a.tropa)).join("; ")}.</p>}

      {relatorio.eventosComicos.length > 0 && (
        <section>
          <h3>Melhores momentos</h3>
          <ul>{relatorio.eventosComicos.map((frase, i) => <li key={i}>{frase}</li>)}</ul>
        </section>
      )}

      <div className="wb-linha">
        <button type="button" className="wb-btn forte" onClick={() => onClose("mapa")}>Voltar ao mapa</button>
        <button type="button" className="wb-btn" onClick={() => onClose("aldeia")}>Ir para a aldeia</button>
      </div>
    </article>
  );
}
