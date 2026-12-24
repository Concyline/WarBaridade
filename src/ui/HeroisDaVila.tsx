import { useEffect, useRef, type CSSProperties } from "react";
import {
  atributosDoHeroi, comHerois, custoDaClasse, custoDoTreino, nivelDoHeroi, nivelLiberado, NOME_DO_ATRIBUTO, problemaDaClasse, problemaDoTreino,
} from "../core/base";
import { ATRIBUTOS, MAX_TREINO, SPECIES_IDS, type Atributo, type GameState, type SpeciesId } from "../core/game";
import { classesDe, CLASSES, duplaDe, HEROIS, parceiroDe } from "../core/herois";
import type { Acao } from "../core/jogada";
import { amizadeDe, sonhoDe } from "../core/sonhos";
import { COR_ESPECIE } from "../canvas/visual";
import { Custo } from "./Icone";
import { Habilidades } from "./Habilidade";
import { Janela } from "./Janela";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Rosto } from "./Rosto";
import "./tabuleiro.css";

const FAZ: Record<Atributo, string> = { vida: "Aguenta mais golpes", forca: "Bate mais forte", guarda: "Leva menos dano" };
const mostrar = (a: Atributo, n: number) => (a === "guarda" ? `${Math.round(n * 100)}%` : `${n}`);

/** A ficha de um herói: história, sonho, treino, classe e dupla. Embaixo, os outros cinco. */
export function FichaDoHeroi({ game, ocupado, quem, ensinar, onQuem, jogada, onFechar }: {
  game: GameState;
  ocupado: boolean;
  quem: SpeciesId;
  /** Passo do tutorial: acende o treino de Força, que o tutorial garante. */
  ensinar: boolean;
  onQuem(id: SpeciesId): void;
  jogada(acao: Acao): Promise<unknown>;
  onFechar(): void;
}) {
  const { herois } = comHerois(game);
  const h = herois[quem];
  const ficha = HEROIS[quem];
  const agora = atributosDoHeroi(quem, h);
  const custoClasse = custoDaClasse(game, quem);
  const sonho = sonhoDe(game, quem);
  const dupla = duplaDe(quem);
  const amigo = parceiroDe(quem);
  const amizade = amizadeDe(game, dupla.id);

  // Trocou de herói: a ficha nova começa do começo.
  const miolo = useRef<HTMLDivElement>(null);
  useEffect(() => { miolo.current?.parentElement?.scrollTo(0, 0); }, [quem]);

  return (
    <Janela
      titulo={ficha.nome}
      sub={`Nível ${nivelDoHeroi(h)}, ${h.classe ? CLASSES[h.classe].nome : ficha.apelido}`}
      figura={<RetratoDoBicho id={quem} altura={128} pose="festa" />}
      lado="meio"
      larga
      onFechar={onFechar}
    >
      <div ref={miolo} className="wb-heroi" style={{ "--especie": COR_ESPECIE[quem] } as CSSProperties}>
        <div>
          <q>{ficha.frase}</q>
          <p>{ficha.historia}</p>
          <dl>
            <dt>Na luta</dt><dd>{ficha.papel}.</dd>
            {sonho.realizado && ficha.superaFraqueza
              ? <><dt>Fraqueza superada</dt><dd><s>{ficha.fraqueza}.</s></dd></>
              : <><dt>Fraqueza</dt><dd>{ficha.fraqueza}.</dd></>}
          </dl>
          <section className={`wb-sonho${sonho.realizado ? " realizado" : ""}`}>
            <h3>{sonho.realizado ? "★ Sonho realizado!" : "O sonho"}</h3>
            <p>{sonho.realizado ? ficha.final : ficha.objetivo}</p>
            <BarraDoSonho heroi={quem} feito={sonho.feito} meta={sonho.meta} />
            {!sonho.realizado && <p>{ficha.conta}.</p>}
            <p><strong>{sonho.realizado ? "Prêmio" : "Prêmio ao realizar"}:</strong> {ficha.premio}.</p>
          </section>
        </div>
        <div>
          <section>
            <h3>Treino</h3>
            {ATRIBUTOS.map((a) => {
              const custo = custoDoTreino(game, quem, a);
              const problema = problemaDoTreino(game, quem, a);
              const depois = atributosDoHeroi(quem, { ...h, [a]: h[a] + 1 })[a];
              return (
                <div className={`wb-melhoria${ensinar && a === "forca" ? " wb-alvo" : ""}`} id={`treinar-${a}`} key={a}>
                  <div>
                    <strong>{NOME_DO_ATRIBUTO[a]} {mostrar(a, agora[a])}</strong>
                    <small>{FAZ[a]}</small>
                    <span className="wb-bolinhas" role="img" aria-label={`${h[a]} de ${MAX_TREINO}`}>
                      {Array.from({ length: MAX_TREINO }, (_, i) => <i key={i} className={i < h[a] ? "cheia" : i < nivelLiberado(game) ? "" : "presa"} />)}
                    </span>
                  </div>
                  <div>
                    <button type="button" className="wb-btn forte" disabled={problema !== null || ocupado}
                      aria-label={`Treinar ${NOME_DO_ATRIBUTO[a]} de ${ficha.nome}`} onClick={() => void jogada({ tipo: "treinarHeroi", heroi: quem, atributo: a })}>
                      {custo ? <>Subir para {mostrar(a, depois)} <Custo custo={custo} tem={game.resources} /></> : "Completo"}
                    </button>
                    {custo && problema && <small className="wb-motivo">{problema}</small>}
                  </div>
                </div>
              );
            })}
          </section>
          <section>
            <h3>{h.classe ? "Classe" : "Escolha uma classe"}</h3>
            {classesDe(quem).map((c) => {
              const problema = problemaDaClasse(game, quem, c.id);
              return (
                <div className="wb-melhoria" key={c.id}>
                  <div><strong>{c.nome}</strong><small>{c.faz}.</small></div>
                  <div>
                    {h.classe === c.id ? <b>Classe atual</b> : (
                      <>
                        <button type="button" className="wb-btn forte" disabled={problema !== null || ocupado} onClick={() => void jogada({ tipo: "escolherClasse", heroi: quem, classe: c.id })}>
                          {h.classe ? "Trocar" : "Escolher"} <Custo custo={custoClasse} tem={game.resources} />
                        </button>
                        {problema && <small className="wb-motivo">{problema}</small>}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
          <section>
            <h3>Dupla: {dupla.nome}</h3>
            <button type="button" className="wb-pessoa" onClick={() => onQuem(amigo)}>
              <Rosto id={amigo} />
              <span><strong>{HEROIS[amigo].nome}</strong><small>Amizade nível {amizade.nivel} <span className="wb-coracoes" aria-hidden="true">{"♥".repeat(amizade.nivel)}{"♡".repeat(3 - amizade.nivel)}</span></small></span>
            </button>
            <p><em>{dupla.cenas[amizade.nivel - 1]}</em></p>
            <p>Se os dois batem no mesmo inimigo na mesma rodada, o segundo golpe tem vantagem: <strong>{Math.round((amizade.golpe - 1) * 100)}% a mais</strong>.</p>
            <p>{amizade.proximo === null ? "Amigos para a vida toda." : `Lutas juntos: ${amizade.lutas} de ${amizade.proximo} para o próximo nível.`}</p>
          </section>
        </div>
      </div>
      <section>
        <h3>Habilidades</h3>
        <Habilidades de={quem} />
      </section>
      <nav className="wb-outros" aria-label="Outros heróis">
        {SPECIES_IDS.map((id) => (
          <button key={id} type="button" aria-label={`${HEROIS[id].nome}, nível ${nivelDoHeroi(herois[id])}`} aria-current={id === quem ? "true" : undefined} onClick={() => onQuem(id)}>
            <Rosto id={id} />
            <small>Nv {nivelDoHeroi(herois[id])}{sonhoDe(game, id).realizado && " ★"}</small>
          </button>
        ))}
      </nav>
    </Janela>
  );
}

/** Quanto falta para o sonho: "Ovos botados 3 de 12". */
export function BarraDoSonho({ heroi, feito, meta, ganhou = 0 }: { heroi: SpeciesId; feito: number; meta: number; ganhou?: number }) {
  return (
    <span className="wb-barra-do-sonho">
      <span>{HEROIS[heroi].contador} <b>{feito} de {meta}</b>{ganhou > 0 && <em> +{ganhou}</em>}</span>
      <span className="wb-vidinha" aria-hidden="true">
        <i style={{ width: `${((feito - ganhou) / meta) * 100}%` }} /><i className="novo" style={{ width: `${(ganhou / meta) * 100}%` }} />
      </span>
    </span>
  );
}
