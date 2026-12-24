import { useId } from "react";
import { BALANCE } from "../core/balance";
import {
  AJUDANTES, ajudantesDe, assustado, cercaDe, montesEm, moraNaVila, nivelDoAjudante, podeHoraExtra, previsao, problemaDaOrdem, quemEstaEm, terraDoLugar, type Previsao,
} from "../core/ajudantes";
import { AJUDANTE_IDS, BUILDINGS, type AjudanteId, type GameState, type LugarDeTrabalho } from "../core/game";
import type { Acao } from "../core/jogada";
import { Custo } from "./Icone";
import { Rosto } from "./Rosto";
import type { RespostaDoJogo } from "./servico";
import { emTurnos } from "./textos";

type Jogada = (acao: Acao) => Promise<RespostaDoJogo | null>;
const A = BALANCE.ajudantes;
const emPartes = (n: number) => `${Math.round(n * 100)}%`;

/** "na Fazenda", "colhendo em Vale Torto", "de folga" */
export function ondeEsta(game: GameState, id: AjudanteId): string {
  const { lugar, cansado } = ajudantesDe(game).time[id];
  if (!moraNaVila(game, id)) return `chega com o Alojamento no nível ${A.chegaNoAlojamento[id]}`;
  if (assustado(game, id)) return `escondido da invasão, volta em ${emTurnos(assustado(game, id))}`;
  if (cansado) return "descansando neste turno";
  if (lugar === null) return "de folga";
  const terra = terraDoLugar(lugar);
  if (terra === null) return `${lugar === "farm" || lugar === "sawmill" ? "na" : "no"} ${BUILDINGS.find((b) => b.id === lugar)!.name}`;
  return `${lugar.startsWith("colher:") ? "colhendo" : "fazendo cerca"} em ${game.world?.territorios.find((t) => t.id === terra)?.nome ?? "outra terra"}`;
}

/** O que ele traz daqui, já com ícones. */
function Ganho({ p }: { p: Previsao }) {
  const { recursos: r, cerca } = p;
  if (cerca > 0) return <span>{cerca === 1 ? "1 degrau" : `${cerca} degraus`} de cerca</span>;
  return r.patacas + r.madeira + r.comida > 0 ? <Custo custo={r} /> : <span>nada</span>;
}

const peso = ({ recursos: r, cerca }: Previsao): number => r.patacas + r.madeira + r.comida + cerca * 100;

/** Um lugar, um ajudante: quem vai trabalhar aqui neste turno, e quanto cada um traria. */
export function EscalarAjudante({ game, lugar, titulo = "Quem ajuda aqui neste turno", alvo = null, ocupado, jogada }: {
  game: GameState;
  lugar: LugarDeTrabalho;
  titulo?: string;
  /** `id` do que o tutorial acende agora. */
  alvo?: string | null;
  ocupado: boolean;
  jogada: Jogada;
}) {
  const id = useId();
  const { time } = ajudantesDe(game);
  const quem = quemEstaEm(game, lugar);
  const montes = montesEm(game, lugar);
  const conta = AJUDANTE_IDS.map((a) => ({ a, p: previsao(game, a, lugar, a === quem && time[a].extra), nao: problemaDaOrdem(game, a, lugar) }));
  const podem = conta.filter((c) => c.nao === null);
  const melhor = podem.length > 1 ? podem.reduce((x, y) => (peso(y.p) > peso(x.p) ? y : x)) : null;
  const unico = melhor && podem.every((c) => c === melhor || peso(c.p) < peso(melhor.p)) ? melhor.a : null;

  return (
    <section aria-labelledby={id}>
      <h3 id={id}>{titulo}</h3>
      <Explica game={game} lugar={lugar} montes={montes} vazio={quem === null} />
      <Perigo game={game} lugar={lugar} />
      <ul className="wb-escala">
        {conta.map(({ a, p, nao }) => {
          const { nome, bicho } = AJUDANTES[a];
          const aqui = a === quem;
          return (
            <li key={a} className={aqui ? "aqui" : ""}>
              <button
                type="button" id={`mandar-${a}`} className={`wb-escalar${alvo === `mandar-${a}` ? " wb-alvo" : ""}`} aria-pressed={aqui} disabled={ocupado || nao !== null}
                onClick={() => void jogada({ tipo: "mandarAjudante", ajudante: a, lugar: aqui ? null : lugar })}
              >
                <Rosto id={a} />
                <span>
                  <strong>{nome}{a === unico && <em>melhor aqui</em>}</strong>
                  <small>{bicho}, nível {nivelDoAjudante(time[a])}. {aqui ? "Trabalhando aqui" : primeiraGrande(ondeEsta(game, a))}</small>
                </span>
                {nao === null && <span className="wb-traz"><small>traz</small><Ganho p={p} /></span>}
              </button>
              {aqui && <Detalhe game={game} quem={a} p={p} lugar={lugar} ocupado={ocupado} jogada={jogada} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const primeiraGrande = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Marcha a caminho desta terra: quem estiver aqui quando a briga começar foge. */
function Perigo({ game, lugar }: { game: GameState; lugar: LugarDeTrabalho }) {
  const terra = terraDoLugar(lugar);
  if (terra === null || !game.world?.marchas.some((m) => m.alvo === terra)) return null;
  return <p className="wb-motivo">Vem invasão aí! Quem estiver aqui foge, perde o que ia trazer e fica {emTurnos(A.susto)} escondido.</p>;
}

/** Uma frase sobre o lugar: o que se ganha aqui e quanto já juntou. */
function Explica({ game, lugar, montes, vazio }: { game: GameState; lugar: LugarDeTrabalho; montes: number; vazio: boolean }) {
  if (lugar.startsWith("cercar:")) {
    const tem = cercaDe(game, terraDoLugar(lugar)!);
    return <p>Cerca: {tem} de {A.cerca.degraus} degraus. Cada degrau custa {A.cerca.madeira} de madeira e deixa quem ataca {emPartes(A.cerca.vale)} mais fraco.</p>;
  }
  if (montes > 1) return <p className="wb-efeito">{montes} montes esperando: quem vier traz {String(A.montes[montes - 1]).replace(".", ",")} vezes mais.</p>;
  return <p>{vazio ? "Se ninguém vier, junta mais um monte para o próximo turno. Cabem até 3." : "A ordem vale até você mudar."}</p>;
}

/** Por que rende isso, e a hora extra. */
function Detalhe({ game, quem, p, lugar, ocupado, jogada }: { game: GameState; quem: AjudanteId; p: Previsao; lugar: LugarDeTrabalho; ocupado: boolean; jogada: Jogada }) {
  const { extra } = ajudantesDe(game).time[quem];
  return (
    <div className="wb-escala-mais">
      {p.fatores.length > 0 && (
        <ul className="wb-fatores" aria-label="Por que rende isso">
          {p.fatores.map((f) => <li key={f.nome}>{f.nome} <b>×{f.vezes.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</b></li>)}
        </ul>
      )}
      <div className="wb-dois">
        {podeHoraExtra(lugar) && (
          <button type="button" className={`wb-btn${extra ? " ligado" : ""}`} aria-pressed={extra} disabled={ocupado} onClick={() => void jogada({ tipo: "horaExtra", ajudante: quem, ligada: !extra })}>
            {extra ? "Tirar a hora extra" : "Hora extra"}
          </button>
        )}
        <button type="button" className="wb-btn" disabled={ocupado} onClick={() => void jogada({ tipo: "mandarAjudante", ajudante: quem, lugar: null })}>Dar folga</button>
      </div>
      {podeHoraExtra(lugar) && (
        <p className="wb-nota">
          Hora extra traz {emPartes(A.extra.ganho - 1)} a mais. {quem === "capivara"
            ? `${AJUDANTES.capivara.nome} nunca se enrola.`
            : `Uma vez em ${Math.round(1 / A.extra.risco)} ele se enrola: traz metade e descansa ${emTurnos(1)}.`}
        </p>
      )}
    </div>
  );
}

/** O time inteiro, para a janela do Alojamento: o jeito de cada um e onde está. */
export function TimeDeAjudantes({ game }: { game: GameState }) {
  const { time } = ajudantesDe(game);
  return (
    <section>
      <h3>O time da vila</h3>
      <ul className="wb-time">
        {AJUDANTE_IDS.map((a) => {
          const { nome, bicho, oficio, jeito, frase } = AJUDANTES[a];
          const mora = moraNaVila(game, a);
          const ondeRende = oficio === null ? "qualquer lugar" : oficio === "terra" ? "terras do mapa" : BUILDINGS.find((b) => b.id === oficio)!.name;
          return (
            <li key={a} className={mora ? "" : "longe"} title={frase}>
              <Rosto id={a} />
              <span>
                <strong>{nome}, {bicho.toLowerCase()}</strong>
                <small>{mora ? `Nível ${nivelDoAjudante(time[a])}, ${ondeEsta(game, a)}.` : `${primeiraGrande(ondeEsta(game, a))}.`}</small>
                <small>Ofício: {ondeRende}. <b>{jeito.nome}:</b> {jeito.faz}.</small>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
