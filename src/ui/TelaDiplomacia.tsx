import { useState } from "react";
import { audio } from "../audio/audio";
import {
  betrayalLoot, diplomacyContacts, giftEffect, nada, NOME_RECURSO, peacePrice, RECURSOS, tradePrice,
  type ContatoDiplomatico, type GameWithWorld, type Recurso,
} from "../core/diplomacy";
import { answerProposal } from "../core/ai";
import { AJUDA } from "../core/base";
import type { Resources } from "../core/game";
import { naUniao, terrasAMais } from "../core/leitura";
import type { Acao } from "../core/jogada";
import { getAi, getTerritory, JOGADOR, playerName, territoriesOf, type Noticia } from "../core/world";
import type { RespostaDoJogo } from "./servico";
import { costSummary, formatNumber, PERSONALIDADES, RELACOES } from "./textos";
import type { Jogo } from "./useJogo";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";

type Jogada = (acao: Acao) => Promise<RespostaDoJogo | null>;

const ACORDOS: Acao["tipo"][] = ["alianca", "paz", "trocar", "presentear", "responder"];
const PROPOSTAS = { alianca: "Quer aliança", paz: "Quer paz", troca: "Quer trocar", cobranca: "Quer Patacas para não atacar", divisao: "Quer uma terra sua" } as const;

export function TelaDiplomacia({ jogo, jogada }: { jogo: Jogo; jogada: Jogada }) {
  const mundo = jogo.game as GameWithWorld;
  const w = mundo.world;
  const reputacao = Math.round(w.reputacao[JOGADOR] ?? 0);

  const aMais = terrasAMais(w);
  const unidos = w.ias.filter((ia) => naUniao(w, ia.id)).map((ia) => ia.id);

  const falar: Jogada = async (acao) => {
    const r = await jogada(acao);
    if (r?.ok) {
      if (acao.tipo === "trair") audio.efeito("traicao");
      else if (ACORDOS.includes(acao.tipo)) audio.efeito("acordo");
      else audio.efeito("aviso");
    }
    return r;
  };

  return (
    <section className="wb-tela" aria-labelledby="dip-title">
      <h2 id="dip-title">Diplomacia</h2>
      <div className="wb-cartao">
        <Medida nome="Sua reputação com todo mundo" valor={reputacao} min={0} />
        <p className="wb-nota">Cumprir acordos sobe. Atacar de surpresa desce. Trair despenca.</p>
        {aMais > 0 && (
          <p>
            <strong>Você tem {territoriesOf(w, JOGADOR).length} terras, e os rivais estão assustados.</strong>{" "}
            {unidos.length > 0
              ? `Estão unidos contra você: ${unidos.map((id) => playerName(w, id)).join(", ")}. Amizade ou trégua tira um chefe da união.`
              : "Quem não tem acordo com você está largando a enxada e pegando o elmo."}
          </p>
        )}
      </div>

      {w.propostas.length > 0 && (
        <section aria-labelledby="propostas-title">
          <h3 id="propostas-title">Na sua porta</h3>
          {w.propostas.map((p) => {
            const chefe = getAi(w, p.ia);
            const semRecurso = !answerProposal(mundo, p.id, true).ok;
            return (
              <article className="wb-cartao wb-proposta" key={p.id}>
                <p><strong>{chefe.chefe}, de {chefe.vila}:</strong> “{p.texto}”</p>
                <p>
                  {PROPOSTAS[p.tipo]}{p.terra && `: ${getTerritory(w, p.terra).nome}`}
                  {costSummary(p.oferece) !== "Grátis" && `. Dá ${costSummary(p.oferece)}`}
                  {costSummary(p.pede) !== "Grátis" && `. Pede ${costSummary(p.pede)}`}.
                </p>
                <div className="wb-linha">
                  <button type="button" className="wb-btn forte" disabled={jogo.ocupado || semRecurso} onClick={() => void falar({ tipo: "responder", proposta: p.id, aceita: true })}>Aceitar</button>
                  <button type="button" className="wb-btn" disabled={jogo.ocupado} onClick={() => void falar({ tipo: "responder", proposta: p.id, aceita: false })}>Recusar</button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <div className="wb-contatos">
        {diplomacyContacts(mundo).map((c) => <Contato key={c.ia} mundo={mundo} contato={c} ocupado={jogo.ocupado} falar={falar} />)}
      </div>

      <section className="wb-cartao" aria-labelledby="jornal-title">
        <h3 id="jornal-title">Jornal do Reino</h3>
        {w.noticias.length === 0 ? <p>Nada aconteceu ainda. Até as galinhas estranharam.</p> : (
          turnosDoJornal(w.noticias).map(({ turno, noticias }) => (
            <section key={turno} aria-label={`Turno ${turno}`}>
              <h4>Turno {turno}</h4>
              <ul className="wb-jornal">
                {noticias.map((n, i) => <li key={i}>{n.texto}{n.porque && <span className="wb-nota"> {n.porque}</span>}</li>)}
              </ul>
            </section>
          ))
        )}
      </section>
    </section>
  );
}

/** Os últimos turnos, do mais novo ao mais velho. Em cada um, o que mexe com o jogador vem primeiro e a rotina por último. */
function turnosDoJornal(noticias: readonly Noticia[]): Array<{ turno: number; noticias: Noticia[] }> {
  const peso = (n: Noticia) => (n.tipo === "rotina" ? 2 : n.quem === JOGADOR || n.alvo === JOGADOR ? 0 : 1);
  return [...new Set(noticias.map((n) => n.turno))].slice(0, 4)
    .map((turno) => ({ turno, noticias: noticias.filter((n) => n.turno === turno).sort((a, b) => peso(a) - peso(b)) }));
}

function Medida({ nome, valor, min }: { nome: string; valor: number; min: number }) {
  return (
    <div className="wb-medida">
      <span>{nome}: <strong>{valor}</strong></span>
      <div role="meter" aria-label={nome} aria-valuenow={valor} aria-valuemin={min} aria-valuemax={100}>
        <i className={valor < (min < 0 ? 0 : 35) ? "baixo" : ""} style={{ width: `${((valor - min) / (100 - min)) * 100}%` }} />
      </div>
    </div>
  );
}

type Painel = "presentear" | "trocar" | "guerra" | "trair" | "romper";

function Contato({ mundo, contato: c, ocupado, falar }: {
  mundo: GameWithWorld;
  contato: ContatoDiplomatico;
  ocupado: boolean;
  falar: Jogada;
}) {
  const w = mundo.world;
  const ia = getAi(w, c.ia);
  const [painel, setPainel] = useState<Painel | null>(null);
  const abrir = (qual: Painel) => setPainel((atual) => (atual === qual ? null : qual));
  const fazer = async (acao: Acao) => {
    if (await falar(acao)) setPainel(null);
  };
  const emGuerra = c.relacao === "guerra";
  const aliado = c.relacao === "alianca";
  const jogada = w.noticias.find((n) => n.quem === c.ia && n.porque && n.tipo !== "acordo" && n.tipo !== "uniao");
  const paz = emGuerra ? peacePrice(mundo, c.ia) : 0;
  const nomes = (ids: string[]) => ids.map((id) => playerName(w, id)).join(", ");

  return (
    <article className="wb-cartao wb-contato" style={{ "--dono": ia.cor } as React.CSSProperties}>
      <header className="wb-chefe">
        <RetratoDoBicho id={ia.especieFavorita} altura={92} pose={emGuerra ? "golpe2" : aliado ? "festa" : "parado"} />
        <div>
          <h3>{ia.vila}</h3>
          <p>{ia.chefe} · {PERSONALIDADES[ia.personalidade]}</p>
        </div>
        <span className={`wb-relacao ${c.relacao}`}>{RELACOES[c.relacao]}</span>
      </header>
      <blockquote>“{c.fala}”</blockquote>
      {jogada && <p><strong>Última jogada:</strong> {jogada.texto} {jogada.porque}</p>}
      <Medida nome="O que acha de você" valor={c.opiniao} min={-100} />
      <p className="wb-nota">
        {[
          c.tregua !== null && `Trégua por mais ${c.tregua} turnos.`,
          c.raiva > 0 && `Ainda furioso com a traição por ${c.raiva} turnos.`,
          c.aliados.length > 0 && `Aliado de ${nomes(c.aliados)}.`,
          c.inimigos.length > 0 && `Em guerra com ${nomes(c.inimigos)}.`,
        ].filter(Boolean).join(" ")}
      </p>

      {aliado && <p className="wb-nota"><strong>Ajuda nas suas lutas:</strong> {AJUDA[ia.personalidade]}</p>}

      <div className="wb-linha">
        <button type="button" className="wb-btn" aria-expanded={painel === "presentear"} onClick={() => abrir("presentear")}>Presentear</button>
        {!emGuerra && <button type="button" className="wb-btn" aria-expanded={painel === "trocar"} disabled={c.acoes.trocar !== null} onClick={() => abrir("trocar")}>Trocar</button>}
        {emGuerra && (
          <button type="button" className="wb-btn forte" disabled={ocupado || mundo.resources.patacas < paz} onClick={() => void fazer({ tipo: "paz", ia: c.ia })}>
            Pedir paz · {formatNumber(paz)} Patacas
          </button>
        )}
        {!emGuerra && !aliado && (
          <>
            <button type="button" className="wb-btn forte" disabled={ocupado || c.acoes.alianca !== null} onClick={() => void fazer({ tipo: "alianca", ia: c.ia })}>Propor aliança</button>
            <button type="button" className="wb-btn perigo" aria-expanded={painel === "guerra"} disabled={c.acoes.guerra !== null} onClick={() => abrir("guerra")}>Declarar guerra</button>
          </>
        )}
        {aliado && (
          <>
            <button type="button" className="wb-btn" aria-expanded={painel === "romper"} onClick={() => abrir("romper")}>Sair da aliança</button>
            <button type="button" className="wb-btn perigo" aria-expanded={painel === "trair"} onClick={() => abrir("trair")}>Trair</button>
          </>
        )}
      </div>
      {!emGuerra && !aliado && c.acoes.alianca && <p className="wb-nota">{c.acoes.alianca}</p>}

      {painel === "presentear" && <Presente mundo={mundo} ia={c.ia} ocupado={ocupado} onSend={(recursos) => void fazer({ tipo: "presentear", ia: c.ia, recursos })} />}
      {painel === "trocar" && !emGuerra && <Troca mundo={mundo} ia={c.ia} ocupado={ocupado} falar={fazer} />}
      {painel === "guerra" && !emGuerra && !aliado && (
        <Certeza ocupado={ocupado} sim="Declarar guerra" onNo={() => setPainel(null)} onYes={() => void fazer({ tipo: "guerra", ia: c.ia })}>
          {ia.vila} e os aliados dela vão ficar bravos e podem marchar contra as suas terras. A sua vila continua segura.
        </Certeza>
      )}
      {painel === "romper" && aliado && (
        <Certeza ocupado={ocupado} sim="Sair da aliança" onNo={() => setPainel(null)} onYes={() => void fazer({ tipo: "romper", ia: c.ia })}>
          Vocês se despedem com uma trégua. Custa um pouco de amizade e de reputação.
        </Certeza>
      )}
      {painel === "trair" && aliado && (
        <Certeza ocupado={ocupado} sim="Trair mesmo assim" onNo={() => setPainel(null)} onYes={() => void fazer({ tipo: "trair", ia: c.ia })}>
          Você leva {costSummary(betrayalLoot(mundo, c.ia))}. Em troca, sua reputação despenca com todos e {ia.chefe} vem se vingar.
        </Certeza>
      )}
    </article>
  );
}

function Certeza({ children, sim, ocupado, onYes, onNo }: {
  children: React.ReactNode; sim: string; ocupado: boolean; onYes(): void; onNo(): void;
}) {
  return (
    <div className="wb-painel" role="group" aria-label="Confirmar">
      <p>{children}</p>
      <div className="wb-linha">
        <button type="button" className="wb-btn perigo" disabled={ocupado} onClick={onYes}>{sim}</button>
        <button type="button" className="wb-btn" onClick={onNo}>Melhor não</button>
      </div>
    </div>
  );
}

const QUANTIAS = [25, 50, 100, 200, 400];

function Escolher({ nome, valor, quantia, outro, onValor, onQuantia }: {
  nome: string; valor: Recurso; quantia?: number; outro?: Recurso; onValor(r: Recurso): void; onQuantia?(n: number): void;
}) {
  return (
    <label className="wb-campo">
      {nome}
      <span>
        {onQuantia && (
          <select aria-label={`${nome}: quantidade`} value={quantia} onChange={(e) => onQuantia(Number(e.target.value))}>
            {QUANTIAS.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        )}
        <select aria-label={`${nome}: recurso`} value={valor} onChange={(e) => onValor(e.target.value as Recurso)}>
          {RECURSOS.filter((r) => r !== outro).map((r) => <option key={r} value={r}>{NOME_RECURSO[r]}</option>)}
        </select>
      </span>
    </label>
  );
}

function Presente({ mundo, ia, ocupado, onSend }: { mundo: GameWithWorld; ia: string; ocupado: boolean; onSend(r: Resources): void }) {
  const [recurso, setRecurso] = useState<Recurso>("comida");
  const [quantia, setQuantia] = useState(50);
  const pacote = { ...nada(), [recurso]: quantia };
  const falta = mundo.resources[recurso] < quantia;
  return (
    <div className="wb-painel">
      <Escolher nome="Mandar" valor={recurso} quantia={quantia} onValor={setRecurso} onQuantia={setQuantia} />
      <p>{falta ? `Você tem ${formatNumber(mundo.resources[recurso])}. Não dá.` : `Deve agradar +${giftEffect(mundo, ia, pacote)}.`}</p>
      <button type="button" className="wb-btn forte" disabled={ocupado || falta} onClick={() => onSend(pacote)}>Mandar com lacinho</button>
    </div>
  );
}

function Troca({ mundo, ia, ocupado, falar }: { mundo: GameWithWorld; ia: string; ocupado: boolean; falar(acao: Acao): Promise<void> }) {
  const [quer, setQuer] = useState<Recurso>("madeira");
  const [da, setDa] = useState<Recurso>("patacas");
  const [quantoQuer, setQuantoQuer] = useState(50);
  const quantoDa = tradePrice(mundo, ia, quantoQuer);
  const falta = mundo.resources[da] < quantoDa;
  const trocarQuer = (r: Recurso) => {
    if (r === da) setDa(quer);
    setQuer(r);
  };
  return (
    <div className="wb-painel">
      <Escolher nome="Quero" valor={quer} quantia={quantoQuer} onValor={trocarQuer} onQuantia={setQuantoQuer} />
      <Escolher nome="Pago com" valor={da} outro={quer} onValor={setDa} />
      <p>Preço: <strong>{formatNumber(quantoDa)} {NOME_RECURSO[da]}</strong>{falta && `. Você tem ${formatNumber(mundo.resources[da])}.`}</p>
      <button type="button" className="wb-btn forte" disabled={ocupado || falta} onClick={() => void falar({ tipo: "trocar", ia, oferta: { da, quantoDa, quer, quantoQuer } })}>Fechar troca</button>
    </div>
  );
}
