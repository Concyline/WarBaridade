import { BALANCE } from "../core/balance";
import type { GameWithWorld } from "../core/diplomacy";
import { SPECIES, type GameState } from "../core/game";
import { placar, posicaoDoJogador, premioDaFesta, temporadaDe } from "../core/temporada";
import { getAi, JOGADOR, type PlayerIA } from "../core/world";
import { costSummary } from "./textos";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";

const TITULOS = [
  "A ilha dançou a sua música!",
  "Faltou um tiquinho de ilha",
  "No meio da bagunça, com classe",
  "Poucas terras, muita história",
  "Último no mapa, primeiro na pista de dança",
];

export function Festa({ game, ocupado, onComecar }: { game: GameWithWorld; ocupado: boolean; onComecar(): void }) {
  const { numero, vitorias, derrotas } = temporadaDe(game.world);
  const linhas = placar(game);
  const lugar = posicaoDoJogador(game);
  const nome = (id: string) => (id === JOGADOR ? (game as GameState).villageName : getAi(game.world, id).vila);
  const porCarinho = [...game.world.ias].sort((a, b) => b.opiniao[JOGADOR]! - a.opiniao[JOGADOR]!);
  const fa = porCarinho[0]!;
  const bravo = porCarinho[porCarinho.length - 1]!;
  const gosta = (ia: PlayerIA) => ia.opiniao[JOGADOR]!;

  return (
    <article className="wb-cartao wb-relatorio" aria-labelledby="festa-titulo">
      <div className="wb-relatorio-festa" aria-hidden="true">
        {SPECIES.map((s) => <RetratoDoBicho key={s.id} id={s.id} pose="festa" altura={96} />)}
      </div>
      <p className="wb-selo">Festa da temporada {numero}</p>
      <h2 id="festa-titulo">{TITULOS[lugar - 1]}</h2>
      <p>Passaram os {BALANCE.temporada.dias} dias da ilha. As armas viraram espeto, e até os rivais vieram comer.</p>

      <div className="wb-colunas">
        <section>
          <h3>Quem domina a ilha</h3>
          <table>
            <thead><tr><th scope="col">Vila</th><th scope="col">Terras</th><th scope="col">Força</th></tr></thead>
            <tbody>
              {linhas.map((l, i) => (
                <tr key={l.id}>
                  <th scope="row">{i + 1}º {nome(l.id)}{l.id === JOGADOR && " (você)"}</th>
                  <td>{l.terras}</td><td>{l.forca}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h3>Causos da temporada</h3>
          <ul>
            <li>{vitorias + derrotas === 0
              ? "Nenhuma luta. A tropa engordou, mas engordou unida."
              : `Lutas: ${vitorias} vencidas e ${derrotas} perdidas${derrotas > vitorias ? ", todas com muita pose" : ""}.`}</li>
            {gosta(fa) > 0 && <li>{fa.chefe} dançou com você a noite toda.</li>}
            {gosta(bravo) < 0 && <li>{bravo.chefe} veio à festa só para fazer cara feia.</li>}
          </ul>
          <h3>Seu prêmio</h3>
          <p><strong>{costSummary(premioDaFesta(game))}</strong></p>
        </section>
      </div>

      <h3>E agora?</h3>
      <ul>
        <li>Sua vila, seus prédios e sua tropa continuam.{linhas[lugar - 1]!.terras > 0 && " A guarda das suas terras volta até encher as camas."}</li>
        <li>{BALANCE.temporada.mapaNovo ? "O mapa muda, e a corrida pelas terras recomeça." : "As terras voltam aos donos do começo."}</li>
        <li>As terras ficam mais difíceis, e os rivais estudam o bicho que você mais usa.</li>
      </ul>
      <div className="wb-linha">
        <button type="button" className="wb-btn forte" id="nova-temporada" disabled={ocupado} onClick={onComecar}>Pegar o prêmio e começar a temporada {numero + 1}</button>
      </div>
    </article>
  );
}
