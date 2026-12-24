import { useState, type ReactNode } from "react";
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
import { Janela, type Janelas, type Lado } from "./Janela";
import type { RespostaDoJogo } from "./servico";
import { costSummary, formatNumber, PERSONALIDADES, RELACOES } from "./textos";
import type { Jogo } from "./useJogo";
import { vilaoDoChefe } from "../core/viloes";
import { Chefe, Clareira, DesenhoDoBotao, humorDoChefe, LUGARES, VILAS } from "./ArteDaDiplomacia";
import "./jogo.css";

type Jogada = (acao: Acao) => Promise<RespostaDoJogo | null>;

const ACORDOS: Acao["tipo"][] = ["alianca", "paz", "trocar", "presentear", "responder"];
const PROPOSTAS = { alianca: "Quer aliança", paz: "Quer paz", troca: "Quer trocar", cobranca: "Quer Patacas para não atacar", divisao: "Quer uma terra sua" } as const;

export function TelaDiplomacia({ jogo, jogada, avisos, janela, abrir }: Janelas & {
  jogo: Jogo;
  jogada: Jogada;
  /** Avisos que valem para qualquer tela, como marcha a caminho. */
  avisos: ReactNode;
}) {
  const mundo = jogo.game as GameWithWorld;
  const w = mundo.world;
  const reputacao = Math.round(w.reputacao[JOGADOR] ?? 0);

  const aMais = terrasAMais(w);
  const unidos = w.ias.filter((ia) => naUniao(w, ia.id)).map((ia) => ia.id);

  const falar: Jogada = async (acao) => {
    const r = await jogada(acao);
    if (r?.ok) {
      const toque = acao.tipo === "trair" ? "traicao" : ACORDOS.includes(acao.tipo) && !(acao.tipo === "responder" && !acao.aceita) ? "acordo" : null;
      if (toque) {
        audio.efeito(toque);
        audio.toque(toque);
      }
      else audio.efeito("aviso");
    }
    return r;
  };

  const fechar = () => abrir(null);
  const contatos = diplomacyContacts(mundo);
  const aberto = janela?.tipo === "chefe" ? contatos.findIndex((c) => c.ia === janela.id) : -1;

  return (
    <>
      <div className="wb-cena wb-clareira" onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) fechar(); }}>
        <Clareira />
        <div className="wb-roda">
          {contatos.map((c) => {
            const ia = getAi(w, c.ia);
            const quer = w.propostas.some((p) => p.ia === c.ia);
            const quem = vilaoDoChefe(ia.id);
            return (
              <button key={c.ia} type="button" className="wb-convidado" aria-pressed={janela?.tipo === "chefe" && janela.id === c.ia} style={{ "--dono": ia.cor } as React.CSSProperties} onClick={() => abrir({ tipo: "chefe", id: c.ia })}>
                {quer && <span className="wb-quer">Quer falar!</span>}
                <span className="wb-lugar" aria-hidden="true">
                  <img className="wb-assento" src={LUGARES[quem]} alt="" width={120} height={120} draggable={false} />
                  <Chefe quem={quem} humor={humorDoChefe(c.relacao, quer)} altura={150} />
                </span>
                <strong>{ia.chefe}</strong>
                <small>{ia.vila}</small>
                <span className={`wb-relacao ${c.relacao}`}>{RELACOES[c.relacao]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!janela && (
        <div className="wb-faixas">
          {avisos}
          <h2 id="dip-title" className="wb-placa fixa">Fale com um chefe</h2>
          <button type="button" className="wb-placa" onClick={() => abrir({ tipo: "jornal" })}>Jornal do Reino</button>
        </div>
      )}

      {aberto >= 0 && (
        <Contato key={contatos[aberto]!.ia} mundo={mundo} contato={contatos[aberto]!} lado={aberto > 1 ? "esq" : "dir"} ocupado={jogo.ocupado} falar={falar} onFechar={fechar} />
      )}

      {janela?.tipo === "jornal" && (
        <Janela titulo="Jornal do Reino" lado="dir" onFechar={fechar}>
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
          {w.noticias.length === 0 ? <p>Nada aconteceu ainda. Até as galinhas estranharam.</p> : (
            turnosDoJornal(w.noticias).map(({ turno, noticias }) => (
              <section key={turno} aria-label={`Turno ${turno}`}>
                <h3>Turno {turno}</h3>
                <ul className="wb-jornal">
                  {noticias.map((n, i) => <li key={i}>{n.texto}{n.porque && <span className="wb-nota"> {n.porque}</span>}</li>)}
                </ul>
              </section>
            ))
          )}
        </Janela>
      )}
    </>
  );
}

/** O que o chefe veio pedir, com aceitar e recusar. */
function Proposta({ mundo, ia, ocupado, falar }: { mundo: GameWithWorld; ia: string; ocupado: boolean; falar: Jogada }) {
  const w = mundo.world;
  return w.propostas.filter((p) => p.ia === ia).map((p) => {
    const semRecurso = !answerProposal(mundo, p.id, true).ok;
    return (
      <section className="wb-painel wb-proposta" key={p.id} aria-label="Proposta">
        <p><strong>Na sua porta:</strong> “{p.texto}”</p>
        <p>
          {PROPOSTAS[p.tipo]}{p.terra && `: ${getTerritory(w, p.terra).nome}`}
          {costSummary(p.oferece) !== "Grátis" && `. Dá ${costSummary(p.oferece)}`}
          {costSummary(p.pede) !== "Grátis" && `. Pede ${costSummary(p.pede)}`}.
        </p>
        <div className="wb-linha">
          <button type="button" className="wb-btn forte" disabled={ocupado || semRecurso} onClick={() => void falar({ tipo: "responder", proposta: p.id, aceita: true })}>Aceitar</button>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={() => void falar({ tipo: "responder", proposta: p.id, aceita: false })}>Recusar</button>
        </div>
      </section>
    );
  });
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

function Contato({ mundo, contato: c, lado, ocupado, falar, onFechar }: {
  mundo: GameWithWorld;
  contato: ContatoDiplomatico;
  lado: Lado;
  ocupado: boolean;
  falar: Jogada;
  onFechar(): void;
}) {
  const w = mundo.world;
  const ia = getAi(w, c.ia);
  const quem = vilaoDoChefe(ia.id);
  const quer = w.propostas.some((p) => p.ia === c.ia);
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
    <Janela
      titulo={ia.chefe}
      sub={<>{ia.vila}, {PERSONALIDADES[ia.personalidade].toLowerCase()} <span className={`wb-relacao ${c.relacao}`}>{RELACOES[c.relacao]}</span></>}
      figura={<Chefe quem={quem} humor={humorDoChefe(c.relacao, quer)} altura={122} />}
      paisagem={VILAS[quem]}
      lado={lado}
      onFechar={onFechar}
    >
      <Proposta mundo={mundo} ia={c.ia} ocupado={ocupado} falar={falar} />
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
        <button type="button" className="wb-btn com-desenho" aria-expanded={painel === "presentear"} onClick={() => abrir("presentear")}><DesenhoDoBotao de="presentear" />Presentear</button>
        {!emGuerra && <button type="button" className="wb-btn com-desenho" aria-expanded={painel === "trocar"} disabled={c.acoes.trocar !== null} onClick={() => abrir("trocar")}><DesenhoDoBotao de="trocar" />Trocar</button>}
        {emGuerra && (
          <button type="button" className="wb-btn forte com-desenho" disabled={ocupado || mundo.resources.patacas < paz} onClick={() => void fazer({ tipo: "paz", ia: c.ia })}>
            <DesenhoDoBotao de="paz" />Pedir paz · {formatNumber(paz)} Patacas
          </button>
        )}
        {!emGuerra && !aliado && (
          <>
            <button type="button" className="wb-btn forte com-desenho" disabled={ocupado || c.acoes.alianca !== null} onClick={() => void fazer({ tipo: "alianca", ia: c.ia })}><DesenhoDoBotao de="alianca" />Propor aliança</button>
            <button type="button" className="wb-btn perigo com-desenho" aria-expanded={painel === "guerra"} disabled={c.acoes.guerra !== null} onClick={() => abrir("guerra")}><DesenhoDoBotao de="guerra" />Declarar guerra</button>
          </>
        )}
        {aliado && (
          <>
            <button type="button" className="wb-btn com-desenho" aria-expanded={painel === "romper"} onClick={() => abrir("romper")}><DesenhoDoBotao de="romper" />Sair da aliança</button>
            <button type="button" className="wb-btn perigo com-desenho" aria-expanded={painel === "trair"} onClick={() => abrir("trair")}><DesenhoDoBotao de="trair" />Trair</button>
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
    </Janela>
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
