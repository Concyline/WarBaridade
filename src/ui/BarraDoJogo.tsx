import { useState, type ReactNode } from "react";
import { BALANCE } from "../core/balance";
import { assustado, deFolga, rendaDoTurno } from "../core/ajudantes";
import { type GameState, type Resources } from "../core/game";
import { diaDaIlha } from "../core/turno";
import { dayOrNight } from "../core/world";
import { fonteDoPredio } from "../canvas/predios";
import { Icone } from "./Icone";
import type { Aba } from "./Janela";
import { formatNumber, formatRate } from "./textos";

export const TELAS: Record<Aba, string> = { aldeia: "Vila", mapa: "Mapa", diplomacia: "Diplomacia", placar: "Placar" };

/** Em cima: dia e turno, recursos e menu. Fica igual em todas as telas. */
export function BarraDeCima({ game, onMenu }: { game: GameState; onMenu?(): void }) {
  const w = game.world;
  const taxas = rendaDoTurno(game);
  const noite = w ? dayOrNight(w) === "noite" : false;
  return (
    <header className="wb-topo">
      {w && (
        <div className="wb-dia">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            {noite ? <path d="M21 4a12 12 0 1 0 7 17A10 10 0 0 1 21 4z" fill="#cfd8ff" /> : (
              <>
                <path d="M16 1l3 6 6-3-1 7 7 1-5 4 5 4-7 1 1 7-6-3-3 6-3-6-6 3 1-7-7-1 5-4-5-4 7-1-1-7 6 3z" fill="#f2962e" />
                <circle cx="16" cy="16" r="7" fill="#ffe08a" />
              </>
            )}
          </svg>
          <span><strong>Dia {diaDaIlha(w)} de {BALANCE.temporada.dias}</strong><small>Turno {w.turno}, {noite ? "de noite" : "de dia"}</small><small>v{__WARBARIDADE_VERSAO__}</small></span>
        </div>
      )}
      <div className="wb-recursos" role="group" aria-label="Recursos da vila">
        <Recurso nome="patacas" rotulo="Patacas" valor={game.resources.patacas} taxa={taxas.patacas} />
        <Recurso nome="madeira" rotulo="Madeira" valor={game.resources.madeira} taxa={taxas.madeira} />
        <Recurso nome="comida" rotulo="Comida" valor={game.resources.comida} taxa={taxas.comida} />
      </div>
      {onMenu && (
        <button type="button" id="abre-menu" className="wb-abre-menu" aria-label="Menu" onClick={onMenu}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
      )}
    </header>
  );
}

function Recurso({ nome, rotulo, valor, taxa }: { nome: keyof Resources; rotulo: string; valor: number; taxa: number }) {
  // O que entrou ou saiu sobe e some, para a pessoa ver o efeito do clique dela.
  const [antes, setAntes] = useState(valor);
  const [mudou, setMudou] = useState({ quanto: 0, vez: 0 });
  if (antes !== valor) {
    setAntes(valor);
    setMudou({ quanto: Math.round(valor - antes), vez: mudou.vez + 1 });
  }
  return (
    <span className={`wb-recurso${taxa < 0 ? " falta" : ""}`} title={`${rotulo}: ${formatRate(taxa)}`}>
      <Icone nome={nome} />
      <span><span className="wb-so-leitor">{rotulo}: </span><strong>{formatNumber(valor)}</strong><small>{formatRate(taxa)}</small></span>
      {mudou.quanto !== 0 && (
        <em key={mudou.vez} className={mudou.quanto < 0 ? "saiu" : ""} aria-hidden="true">{mudou.quanto > 0 ? "+" : "−"}{formatNumber(Math.abs(mudou.quanto))}</em>
      )}
    </span>
  );
}

const DESENHO: Record<Aba, ReactNode> = {
  aldeia: <img src={fonteDoPredio("commandCenter", 3)} alt="" />,
  mapa: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M5 11l12-5 14 5 12-5v31l-12 5-14-5-12 5z" fill="#f6dfa6" />
      <path d="M5 11l12-5v31L5 42zM31 11l12-5v31l-12 5z" fill="#e2bd78" />
      <path d="M10 30q5-8 10-5t8-3" fill="none" stroke="#b5362a" strokeDasharray="4 3.5" />
      <path d="M32 16l7 7m0-7l-7 7" stroke="#b5362a" strokeWidth="3.4" />
    </svg>
  ),
  placar: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M14 6h20v11c0 7-4.2 12-10 12S14 24 14 17z" fill="#f7b92f" />
      <path d="M14 10H7c0 7 3 11.4 8.2 12.4M34 10h7c0 7-3 11.4-8.2 12.4" fill="none" strokeWidth="3" />
      <path d="M24 29v6M15 42h18M24 35l-5 7h10z" fill="#c98a2e" />
    </svg>
  ),
  diplomacia: (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M4 7h27v18H18l-7 7v-7H4z" fill="#fff6df" />
      <path d="M44 18H24v15h9l6 7v-7h5z" fill="#8fc6ef" />
      <path d="M10 13h15M10 18h10" fill="none" />
      <path d="M34 29q-6-3-4-6 2-2 4 1 2-3 4-1 2 3-4 6z" fill="#d8372a" strokeWidth="1.6" />
    </svg>
  ),
};

/** Ir para a vila, o mapa e a diplomacia, e passar o turno: sempre no mesmo lugar, ao alcance do polegar. */
export function BotoesDoJogo({ game, aba, ocupado, aceso, onAba, onTurno }: {
  game: GameState;
  aba: Aba;
  ocupado: boolean;
  /** Passo do tutorial: acende o botão do turno. */
  aceso: boolean;
  onAba(aba: Aba): void;
  onTurno(): void;
}) {
  const w = game.world;
  const conta: Record<Aba, number> = { aldeia: 0, mapa: w?.marchas.length ?? 0, diplomacia: w?.propostas.length ?? 0, placar: 0 };
  const folga = deFolga(game).filter((id) => !assustado(game, id)).length;
  return (
    <>
      <nav className="wb-nav" aria-label="Telas do jogo">
        {(Object.keys(TELAS) as Aba[]).map((a) => (
          <button key={a} type="button" id={`aba-${a}`} aria-current={a === aba ? "page" : undefined} onClick={() => onAba(a)}>
            {DESENHO[a]}<span>{TELAS[a]}</span>
            {conta[a] > 0 && <b><span className="wb-so-leitor">{a === "mapa" ? ", marchas contra você: " : ", propostas: "}</span>{conta[a]}</b>}
          </button>
        ))}
      </nav>
      {w && (
        <button type="button" id="passar-turno" className={`wb-turno${aceso ? " wb-alvo" : ""}`} aria-disabled={ocupado} onClick={() => !ocupado && onTurno()}>
          <Icone nome="tempo" /><span>Passar o turno</span>
          {folga > 0 && <b><span className="wb-so-leitor">. Ajudantes de folga: </span>{folga}<small> de folga</small></b>}
        </button>
      )}
    </>
  );
}
