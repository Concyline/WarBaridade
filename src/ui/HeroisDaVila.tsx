import {
  atributosDoHeroi, comHerois, custoDaClasse, custoDoTreino, nivelDoHeroi, nivelLiberado, NOME_DO_ATRIBUTO, problemaDaClasse, problemaDoTreino,
  vagasDoBando,
} from "../core/base";
import { ATRIBUTOS, MAX_TREINO, SPECIES_IDS, type Atributo, type GameState, type SpeciesId } from "../core/game";
import { classesDe, CLASSES, duplaDe, HEROIS, parceiroDe } from "../core/herois";
import type { Acao } from "../core/jogada";
import { amizadeDe, sonhoDe } from "../core/sonhos";
import { COR_ESPECIE } from "../canvas/visual";
import { Custo } from "./Icone";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Rosto } from "./Rosto";
import "./tabuleiro.css";

const FAZ: Record<Atributo, string> = {
  vida: "Aguenta mais golpes. Gasta comida.",
  forca: "Bate mais forte. Gasta Patacas.",
  guarda: "Leva menos dano. Gasta madeira.",
};
const mostrar = (a: Atributo, n: number) => (a === "guarda" ? `${Math.round(n * 100)}%` : `${n}`);

/** Os seis heróis e a ficha do escolhido, com treino e classe. */
export function HeroisDaVila({ game, ocupado, quem, ensinar, onQuem, jogada }: {
  game: GameState;
  ocupado: boolean;
  quem: SpeciesId;
  /** Passo do tutorial: acende o treino de Força, que o tutorial garante. */
  ensinar: boolean;
  onQuem(id: SpeciesId): void;
  jogada(acao: Acao): Promise<unknown>;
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

  return (
    <>
      <p className="wb-intro">São eles que lutam. Vão {vagasDoBando(game)} por luta: evolua o Alojamento para levar mais.</p>
      <div className="wb-cartas seis">
        {SPECIES_IDS.map((id) => (
          <button key={id} type="button" className={`wb-carta${id === quem ? " escolhida" : ""}`} aria-pressed={id === quem} onClick={() => onQuem(id)}>
            <Rosto id={id} />
            <strong>{HEROIS[id].nome}</strong>
            <small>Nível {nivelDoHeroi(herois[id])}{sonhoDe(game, id).realizado && <span role="img" aria-label=", sonho realizado"> ★</span>}</small>
          </button>
        ))}
      </div>

      <article className="wb-ficha" aria-labelledby="ficha-nome">
        <div className="wb-ficha-retrato" style={{ "--especie": COR_ESPECIE[quem] } as React.CSSProperties}>
          <RetratoDoBicho key={quem} id={quem} altura={176} />
          <q>{ficha.frase}</q>
        </div>
        <div className="wb-ficha-quem">
          <h3 id="ficha-nome">{ficha.nome} <small>{h.classe ? CLASSES[h.classe].nome : ficha.apelido}</small></h3>
          <p>{ficha.historia}</p>
          <p><strong>Na luta:</strong> {ficha.papel}.</p>
          <p><strong>{ficha.poder}:</strong> {ficha.poderFaz}.</p>
          {sonho.realizado && ficha.superaFraqueza
            ? <p><strong>Fraqueza superada:</strong> <s>{ficha.fraqueza}.</s></p>
            : <p><strong>Fraqueza:</strong> {ficha.fraqueza}.</p>}
        </div>

        <div className="wb-vida-do-heroi">
          <section className={`wb-sonho${sonho.realizado ? " realizado" : ""}`} aria-labelledby="sonho-titulo">
            <h4 id="sonho-titulo">{sonho.realizado ? "★ Sonho realizado!" : "O sonho"}</h4>
            <p>{sonho.realizado ? ficha.final : ficha.objetivo}</p>
            <BarraDoSonho heroi={quem} feito={sonho.feito} meta={sonho.meta} />
            {!sonho.realizado && <p>{ficha.conta}.</p>}
            <p><strong>{sonho.realizado ? "Prêmio" : "Prêmio ao realizar"}:</strong> {ficha.premio}.</p>
          </section>

          <section className="wb-dupla" aria-labelledby="dupla-titulo">
            <h4 id="dupla-titulo">Dupla: {dupla.nome}</h4>
            <button type="button" className="wb-quem" onClick={() => onQuem(amigo)}>
              <Rosto id={amigo} />
              <span><strong>{HEROIS[amigo].nome}</strong><small>Amizade nível {amizade.nivel} <span className="wb-coracoes" aria-hidden="true">{"♥".repeat(amizade.nivel)}{"♡".repeat(3 - amizade.nivel)}</span></small></span>
            </button>
            <p><em>{dupla.cenas[amizade.nivel - 1]}</em></p>
            <p>Se os dois batem no mesmo inimigo na mesma rodada, o segundo golpe sai <strong>{Math.round((amizade.golpe - 1) * 100)}% mais forte</strong>.</p>
            <p>{amizade.proximo === null ? "Amigos para a vida toda." : `Lutas juntos: ${amizade.lutas} de ${amizade.proximo} para o próximo nível.`}</p>
          </section>
        </div>

        <div className="wb-treinos">
          {ATRIBUTOS.map((a) => {
            const custo = custoDoTreino(game, quem, a);
            const problema = problemaDoTreino(game, quem, a);
            const depois = atributosDoHeroi(quem, { ...h, [a]: h[a] + 1 })[a];
            return (
              <div className={`wb-atributo${ensinar && a === "forca" ? " wb-alvo" : ""}`} id={`treinar-${a}`} key={a}>
                <div><strong>{NOME_DO_ATRIBUTO[a]}</strong><small>{FAZ[a]}</small></div>
                <span className="wb-bolinhas" role="img" aria-label={`${h[a]} de ${MAX_TREINO}`}>
                  {Array.from({ length: MAX_TREINO }, (_, i) => <i key={i} className={i < h[a] ? "cheia" : i < nivelLiberado(game) ? "" : "presa"} />)}
                </span>
                <span className="wb-valor">{mostrar(a, agora[a])}{custo && <> <span aria-label="vai para">→</span> <b>{mostrar(a, depois)}</b></>}</span>
                <div className="wb-comprar">
                  <button type="button" className="wb-btn forte" disabled={problema !== null || ocupado}
                    aria-label={`Treinar ${NOME_DO_ATRIBUTO[a]} de ${ficha.nome}`} onClick={() => void jogada({ tipo: "treinarHeroi", heroi: quem, atributo: a })}>
                    {custo ? <>Treinar <Custo custo={custo} tem={game.resources} /></> : "Completo"}
                  </button>
                  {custo && problema && <small>{problema}</small>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="wb-classes">
          <h4>{h.classe ? "Classe" : "Escolha uma classe"}</h4>
          {classesDe(quem).map((c) => {
            const problema = problemaDaClasse(game, quem, c.id);
            const atual = h.classe === c.id;
            return (
              <div key={c.id} className={atual ? "atual" : ""}>
                <strong>{c.nome}</strong>
                <p>{c.faz}.</p>
                {atual ? <span className="wb-selo">Classe atual</span> : (
                  <div className="wb-comprar">
                    <button type="button" className="wb-btn forte" disabled={problema !== null || ocupado}
                      onClick={() => void jogada({ tipo: "escolherClasse", heroi: quem, classe: c.id })}>
                      {h.classe ? "Trocar" : "Escolher"} <Custo custo={custoClasse} tem={game.resources} />
                    </button>
                    {problema && <small>{problema}</small>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </article>
    </>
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
