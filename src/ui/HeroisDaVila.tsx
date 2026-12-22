import {
  comHerois, custoDaClasse, custoDoTreino, nivelDoHeroi, NOME_DO_ATRIBUTO, problemaDaClasse, problemaDoTreino, vagasDoBando,
} from "../core/base";
import { ATRIBUTOS, MAX_TREINO, SPECIES_IDS, type GameState } from "../core/game";
import { classesDe, CLASSES, HEROIS } from "../core/herois";
import type { Acao } from "../core/jogada";
import { COR_ESPECIE } from "../canvas/visual";
import { Custo } from "./Icone";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./tabuleiro.css";

/** Treino e classe dos seis heróis. */
export function HeroisDaVila({ game, ocupado, jogada }: { game: GameState; ocupado: boolean; jogada(acao: Acao): Promise<unknown> }) {
  const { herois } = comHerois(game);
  return (
    <section className="section-block" aria-labelledby="herois-title">
      <div className="section-heading">
        <div><h2 id="herois-title">Seus heróis</h2></div>
        <p>São eles que lutam. Comida treina Vida, Patacas treinam Força e Madeira treina Guarda. Cabem {vagasDoBando(game)} por luta: evolua o Alojamento para levar mais.</p>
      </div>
      <div className="troop-grid">
        {SPECIES_IDS.map((id) => {
          const h = herois[id];
          const ficha = HEROIS[id];
          return (
            <article className="troop-card" id={`heroi-${id}`} key={id}>
              <div className="troop-vitrine" style={{ "--especie": COR_ESPECIE[id] } as React.CSSProperties}>
                <RetratoDoBicho id={id} pose="defesa" altura={112} />
                <span className="troop-conta">Nível {nivelDoHeroi(h)}</span>
              </div>
              <div className="troop-body">
                <div className="troop-heading"><h3>{ficha.nome}</h3></div>
                <p className="troop-role">{h.classe ? CLASSES[h.classe].nome : ficha.apelido}</p>
                <p><strong>{ficha.poder}:</strong> {ficha.poderFaz}.</p>
                <p className="weakness">{ficha.fraqueza}.</p>
                {ATRIBUTOS.map((a) => {
                  const custo = custoDoTreino(game, id, a);
                  const problema = problemaDoTreino(game, id, a);
                  return (
                    <div className="wb-atributo" key={a}>
                      <span>{NOME_DO_ATRIBUTO[a]}</span>
                      <span className="wb-bolinhas" role="img" aria-label={`${h[a]} de ${MAX_TREINO}`}>
                        {Array.from({ length: MAX_TREINO }, (_, i) => <i key={i} className={i < h[a] ? "cheia" : ""} />)}
                      </span>
                      <button type="button" className="wb-btn forte" disabled={problema !== null || ocupado} title={problema ?? undefined}
                        aria-label={`Treinar ${NOME_DO_ATRIBUTO[a]} de ${ficha.nome}`} onClick={() => void jogada({ tipo: "treinarHeroi", heroi: id, atributo: a })}>
                        {custo ? <Custo custo={custo} tem={game.resources} /> : "Máximo"}
                      </button>
                    </div>
                  );
                })}
                <div className="wb-classes">
                  {classesDe(id).map((c) => {
                    const problema = problemaDaClasse(game, id, c.id);
                    return (
                      <div key={c.id}>
                        <button type="button" className="wb-btn" aria-pressed={h.classe === c.id} disabled={problema !== null || ocupado}
                          onClick={() => void jogada({ tipo: "escolherClasse", heroi: id, classe: c.id })}>{c.nome}</button>
                        <small>{c.faz}.{h.classe === c.id ? " É a classe atual." : problema ? ` ${problema}` : ""}{h.classe !== c.id && !problema && <> <Custo custo={custoDaClasse(game, id)} /></>}</small>
                      </div>
                    );
                  })}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
