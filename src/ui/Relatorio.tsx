import { useEffect, useRef } from "react";
import { criarCenaDoResultado } from "../canvas";
import { AJUDANTES } from "../core/ajudantes";
import { BALANCE } from "../core/balance";
import type { GameState, SpeciesId } from "../core/game";
import { DUPLAS, HEROIS } from "../core/herois";
import { estrelasDaLuta } from "../core/invasao";
import { resumoDaLuta, type Desfecho } from "../core/jogada";
import { amizadeDe, sonhoDe } from "../core/sonhos";
import { listarServos, vilaoDaTerra, vilaoDoChefe } from "../core/viloes";
import type { Territorio } from "../core/world";
import type { Aba } from "./Janela";
import { Custo } from "./Icone";
import { BarraDoSonho } from "./HeroisDaVila";
import { emTurnos } from "./textos";
import { Rosto } from "./Rosto";
import "./jogo.css";
import "./tabuleiro.css";

/** O fim da luta: a foto do bando, o prêmio e o que mudou no mapa. */
export function Relatorio({ desfecho: d, terra, game, onClose }: { desfecho: Desfecho; terra: Territorio; game: GameState; onClose(destino: Aba): void }) {
  const { venceu } = d;
  const lugar = terra.nome;
  const chefe = game.world?.ias.find((ia) => ia.id === d.contra);
  const titulo = venceu
    ? d.lado === "ataque" ? `${lugar} é seu!` : `${lugar} continua seu!`
    : d.lado === "ataque" ? "Recuar também é estratégia" : `${lugar} foi embora`;

  // A terra já é da pessoa: os servos são do vilão de quem ela foi.
  const guarda = d.guarda && game.world ? listarServos(chefe ? vilaoDoChefe(chefe.id) : vilaoDaTerra(game.world, terra), d.guarda) : "";

  const canvas = useRef<HTMLCanvasElement>(null);
  const foto = useRef({ bando: d.bando, venceu, terreno: terra.terreno });
  useEffect(() => {
    const cena = criarCenaDoResultado(canvas.current!, foto.current.bando, foto.current.venceu, foto.current.terreno);
    return () => cena.destruir();
  }, []);

  return (
    <article className={`wb-cartao wb-relatorio${venceu ? "" : " derrota"}`} aria-labelledby="relatorio-titulo">
      <div className="wb-foto"><canvas ref={canvas} aria-hidden="true" /></div>
      <p className="wb-selo">{venceu ? "Vitória" : "Derrota"}</p>
      <h2 id="relatorio-titulo">{titulo}</h2>
      <p>{d.sozinho && `${chefe?.vila ?? "A marcha"} chegou, e o bando se defendeu sem você. `}{resumoDaLuta(d)} Foram {d.rodadas} {d.rodadas === 1 ? "rodada" : "rodadas"}.</p>
      {venceu ? (
        <ul className="wb-estrelas">
          {estrelasDaLuta(d).map((e) => <li key={e.texto} className={e.ganhou ? "ganhou" : ""}><span aria-hidden="true">{e.ganhou ? "★" : "☆"}</span> {e.texto}<span className="wb-so-leitor">{e.ganhou ? ": conseguiu" : ": não foi desta vez"}</span></li>)}
        </ul>
      ) : <p>Ninguém se machucou de verdade e nenhum prédio foi rebaixado.</p>}

      {d.novidades?.realizados.map((id) => (
        <div key={id} className="wb-sonho-feito">
          <Rosto id={id} />
          <p><strong>★ {HEROIS[id].nome} realizou o sonho!</strong>{HEROIS[id].final} <b>Daqui para a frente, {HEROIS[id].premio}.</b></p>
        </div>
      ))}
      {d.novidades?.duplas.map((id) => {
        const { nivel, golpe } = amizadeDe(game, id);
        return (
          <div key={id} className="wb-sonho-feito dupla">
            {DUPLAS[id].herois.map((h) => <Rosto key={h} id={h} />)}
            <p><strong>♥ {DUPLAS[id].nome}: amizade nível {nivel}!</strong>{DUPLAS[id].cenas[nivel - 1]} <b>O golpe em dupla agora bate {Math.round((golpe - 1) * 100)}% mais.</b></p>
          </div>
        );
      })}

      <div className="wb-ganhos">
        <p><strong>{venceu ? "Saque" : "Consolo que veio no bolso"}</strong><Custo custo={d.premio} /></p>
        {venceu && d.lado === "ataque" && <p><strong>Terra nova</strong>{lugar} agora produz para você.</p>}
        {guarda && <p><strong>Mudaram de lado</strong>{guarda}. Agora tomam conta de {lugar} para você.</p>}
        {!venceu && d.lado === "defesa" && <p><strong>A terra mudou de dono</strong>Mas dá para tomar de volta.</p>}
        {d.fugiram?.length ? (
          <p>
            <strong>{d.fugiram.length === 1 ? "Ajudante assustado" : "Ajudantes assustados"}</strong>
            {d.fugiram.map((id) => AJUDANTES[id].nome).join(" e ")} {d.fugiram.length === 1 ? "largou" : "largaram"} o trabalho em {lugar} e só {d.fugiram.length === 1 ? "volta" : "voltam"} em {emTurnos(BALANCE.ajudantes.susto)}.
          </p>
        ) : null}
        {!venceu && (
          <p>
            <strong>Vergonha passageira</strong>Contra outros chefes, o bando bate {Math.round((1 - BALANCE.base.vergonhaForca) * 100)}% mais fraco
            por {emTurnos(BALANCE.resultado.vergonhaTurnos)}.
          </p>
        )}
      </div>

      <ul className="wb-turma">
        {d.bando.map((m) => (
          <li key={m.heroi} className={m.caiu ? "caiu" : ""}>
            <Rosto id={m.heroi} />
            <span>
              <strong>{HEROIS[m.heroi].nome}</strong><small>{m.caiu ? "Voltou de carona, vendo estrelas" : "Voltou andando"}</small>
              <q>{HEROIS[m.heroi].frase}</q>
              {d.novidades && <Andou game={game} heroi={m.heroi} ganhou={d.novidades.sonhos[m.heroi] ?? 0} />}
            </span>
          </li>
        ))}
      </ul>

      {!venceu && <p className="wb-dica"><Rosto id="galinha" /><span>Treine os heróis ou mude a arrumação. A mesma terra tem sempre os mesmos inimigos.</span></p>}
      <div className="wb-linha centro">
        <button type="button" className={`wb-btn${venceu ? "" : " forte"}`} onClick={() => onClose("aldeia")}>{venceu ? "Ir para a aldeia" : "Treinar os heróis"}</button>
        <button type="button" className={`wb-btn${venceu ? " forte" : ""}`} onClick={() => onClose("mapa")}>Voltar ao mapa</button>
      </div>
    </article>
  );
}

/** O sonho de quem lutou. Sonho já realizado em outra luta não aparece de novo. */
function Andou({ game, heroi, ganhou }: { game: GameState; heroi: SpeciesId; ganhou: number }) {
  const { feito, meta, realizado } = sonhoDe(game, heroi);
  return realizado && !ganhou ? null : <BarraDoSonho heroi={heroi} feito={feito} meta={meta} ganhou={ganhou} />;
}
