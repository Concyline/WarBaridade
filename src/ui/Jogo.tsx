import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../audio/audio";
import { calculateRates, type GameState } from "../core/game";
import { ladoDoJogador, lutaEmAndamento, passoAtual, type Acao, type ComandoDeBatalha } from "../core/jogada";
import { getTerritory, JOGADOR } from "../core/world";
import logo from "../../img/logo.webp";
import { BatalhaAoVivo } from "./BatalhaAoVivo";
import { NameVillageScreen } from "./Entrada";
import { Icone } from "./Icone";
import { MapaDeGuerra } from "./MapaDeGuerra";
import { MenuInicial } from "./MenuInicial";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Relatorio } from "./Relatorio";
import type { PublicUser, RespostaDoJogo } from "./servico";
import { TelaAldeia } from "./TelaAldeia";
import { TelaDiplomacia } from "./TelaDiplomacia";
import { formatNumber, formatRate } from "./textos";
import { GuiaDoTutorial } from "./Tutorial";
import { useJogo } from "./useJogo";
import "./jogo.css";

export type Aba = "aldeia" | "mapa" | "diplomacia";

export interface Aviso {
  texto: string;
  dica?: string;
  ruim?: boolean;
}

type Fecho = { comandos: ComandoDeBatalha[]; em: number; auto: boolean };

interface Props {
  user: PublicUser;
  doLogin: GameState;
  noMenu: boolean;
  onMenu(abrir: boolean): void;
  onLogout(): void;
  onSessionExpired(): void;
}

export function Jogo({ user, doLogin, noMenu, onMenu, onLogout, onSessionExpired }: Props) {
  const { jogo, erro } = useJogo(user, doLogin, onSessionExpired);
  const [aba, setAba] = useState<Aba>("aldeia");
  const [aviso, setAviso] = useState<Aviso | null>(null);
  /** `quando` do relatório que a pessoa já fechou, enquanto o servidor não apaga. */
  const [lido, setLido] = useState<string | null>(null);
  /** `desde` da batalha que está na tela. Outra batalha pendente (página recarregada) pede um toque antes. */
  const [lutando, setLutando] = useState<string | null>(null);
  /** Poderes da luta que acabou, guardados até o servidor confirmar o resultado. */
  const [fecho, setFecho] = useState<Fecho | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const sumir = window.setTimeout(() => setAviso(null), 7_000);
    return () => window.clearTimeout(sumir);
  }, [aviso]);

  const game = jogo?.game;
  useNoticias(game, setAviso);

  const irPara = useCallback((nova: Aba) => {
    setAba(nova);
    window.scrollTo({ top: 0 });
  }, []);

  // Uma luta por batalha: os recados dela mudam o save, mas não podem recomeçar a cena.
  const desde = game?.battle?.desde;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const luta = useMemo(() => (game?.battle ? lutaEmAndamento(game) : null), [desde]);

  if (!jogo) {
    return (
      <div className="boot-screen">
        <div className="boot-card">
          <RetratoDoBicho id={erro ? "coruja" : "galinha"} pose={erro ? "tonto" : "correndo"} altura={84} />
          <div>
            <p>{erro ?? "Abrindo os portões da vila…"}</p>
            {erro && <button type="button" className="wb-btn forte" onClick={() => window.location.reload()}>Tentar de novo</button>}
          </div>
        </div>
      </div>
    );
  }

  const { vivo, agir } = jogo;

  /** Faz a jogada, mostra a frase que veio e toca o som certo. */
  async function jogada(acao: Acao): Promise<RespostaDoJogo | null> {
    const r = await agir(acao);
    if (!r) {
      audio.efeito("negado");
      return null;
    }
    if (!r.ok) audio.efeito("negado");
    if (r.mensagem && !r.desfecho) setAviso({ texto: r.mensagem, dica: r.dica, ruim: !r.ok });
    return r;
  }

  async function fechar(como: Fecho) {
    setFecho(como);
    const r = await jogada({ tipo: "fecharBatalha", ...como });
    if (!r) return; // sem rede: a tela oferece mandar de novo
    setFecho(null);
    setLutando(null);
  }

  if (noMenu) {
    return (
      <MenuInicial
        vila={jogo.game.villageName}
        logado
        onJogar={() => onMenu(false)}
        onRefazerTutorial={() => {
          onMenu(false);
          irPara("aldeia");
          void jogada({ tipo: "tutorial", ir: "refazer" });
        }}
        onSair={onLogout}
      />
    );
  }

  if (!jogo.game.villageName) {
    return (
      <NameVillageScreen
        user={user}
        onLogout={onLogout}
        onName={async (nome) => {
          const r = await agir({ tipo: "renomear", nome });
          return r ? (r.ok ? null : r.mensagem) : "Não consegui falar com o servidor. Tente de novo.";
        }}
      />
    );
  }

  const passo = passoAtual(jogo.game);
  const batalha = jogo.game.battle;
  // O relatório mora no save: aparece mesmo se a luta terminou sozinha ou se a resposta se perdeu.
  const guardado = jogo.game.ultimoDesfecho;
  const desfecho = !batalha && guardado && guardado.quando !== lido ? guardado : null;
  const rates = calculateRates(vivo);
  const marchas = jogo.game.world?.marchas.length ?? 0;
  const propostas = jogo.game.world?.propostas.length ?? 0;

  let tela;
  if (batalha && luta) {
    const lugar = getTerritory(jogo.game.world!, batalha.territorio).nome;
    if (fecho) {
      tela = (
        <section className="wb-cartao wb-espera" role="status">
          <h2>O juiz está contando os tombos…</h2>
          {erro && (
            <>
              <p>A luta acabou, mas o resultado ainda não chegou ao servidor.</p>
              <button type="button" className="wb-btn forte" disabled={jogo.ocupado} onClick={() => void fechar(fecho)}>Mandar de novo</button>
            </>
          )}
        </section>
      );
    } else if (lutando === batalha.desde) {
      tela = (
        <BatalhaAoVivo
          luta={luta}
          lado={ladoDoJogador(batalha)}
          reforcos={batalha.reforcos}
          lugar={lugar}
          ensinar={passo === "batalhar"}
          jaUsados={batalha.comandos ?? []}
          onMarcar={(comandos, em) => jogo.marcar({ tipo: "luta", desde: batalha.desde, comandos, em })}
          onEnd={(comandos, em, auto) => void fechar({ comandos, em, auto })}
        />
      );
    } else {
      tela = (
        <section className="wb-cartao wb-espera">
          <h2>Tem uma batalha esperando você em {lugar}!</h2>
          <p>{batalha.visto ? "A luta continua de onde você parou." : "A tropa parou no meio do grito."} Comande os superpoderes ou deixe que ela se vire: sozinha, ela usa os poderes, mas nem sempre na melhor hora.</p>
          <div className="wb-linha centro">
            <button type="button" className="wb-btn forte" onClick={() => setLutando(batalha.desde)}>Comandar a luta</button>
            <button type="button" className="wb-btn" disabled={jogo.ocupado} onClick={() => void fechar({ comandos: batalha.comandos ?? [], em: batalha.visto ?? 0, auto: true })}>A tropa se vira</button>
          </div>
        </section>
      );
    }
  } else if (desfecho) {
    tela = (
      <Relatorio
        desfecho={desfecho}
        lugar={getTerritory(jogo.game.world!, desfecho.territorio).nome}
        onClose={(destino) => {
          setLido(desfecho.quando);
          void agir({ tipo: "lerRelatorio" });
          irPara(destino);
        }}
      />
    );
  } else if (aba === "mapa" && jogo.game.world) {
    tela = (
      <MapaDeGuerra
        jogo={jogo}
        tutorial={passo === "batalhar"}
        jogada={jogada}
        onDiplomacia={() => irPara("diplomacia")}
        onBattle={async (acao) => {
          const r = await jogada(acao);
          if (!r?.ok || !r.state.battle) return;
          setAviso(null);
          setLutando(r.state.battle.desde);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  } else if (aba === "diplomacia" && jogo.game.world) {
    tela = <TelaDiplomacia jogo={jogo} jogada={jogada} />;
  } else {
    tela = <TelaAldeia jogo={jogo} jogada={jogada} passo={passo} />;
  }

  const emLuta = Boolean(batalha && luta);
  return (
    <main className={`game-page wb-jogo${passo === "fim" || emLuta || desfecho ? "" : " com-guia"}`}>
      <div className="wb-topo">
      <header className="topbar">
        <img className="topo-logo" src={logo} alt="WarBaridade" width={957} height={372} />

        <div className="resource-bar" aria-label="Recursos da vila">
          <span className="resource-pill coin-pill">
            <Icone nome="patacas" />
            <span><strong>{formatNumber(vivo.resources.patacas)}</strong><small><span className="recurso-nome">Patacas · </span>{formatRate(rates.patacas)}</small></span>
          </span>
          <span className="resource-pill"><Icone nome="madeira" /><span><strong>{formatNumber(vivo.resources.madeira)}</strong><small><span className="recurso-nome">Madeira · </span>{formatRate(rates.madeira)}</small></span></span>
          <span className={`resource-pill ${rates.comida < 0 ? "danger" : ""}`}>
            <Icone nome="comida" />
            <span><strong>{formatNumber(vivo.resources.comida)}</strong><small><span className="recurso-nome">Comida · </span>{formatRate(rates.comida)}</small></span>
          </span>
        </div>

        <div className="user-box">
          <span>{user.nickname}</span>
          <BotaoMenu onClick={() => onMenu(true)} />
        </div>
      </header>

      {!emLuta && !desfecho && (
        <nav className="wb-abas" aria-label="Telas do jogo">
          <Botao aba="aldeia" atual={aba} onClick={irPara}>Aldeia</Botao>
          <Botao aba="mapa" atual={aba} onClick={irPara} conta={marchas} dica="marchas contra você">Mapa</Botao>
          <Botao aba="diplomacia" atual={aba} onClick={irPara} conta={propostas} dica="propostas">Diplomacia</Botao>
        </nav>
      )}
      </div>

      {jogo.local && (
        <p className="wb-faixa">
          Modo local: o servidor ainda não tem as rotas do jogo, então o progresso fica só neste navegador.
        </p>
      )}
      {erro && <p className="wb-faixa ruim" role="alert">{erro}</p>}

      {tela}

      {aviso && (
        <div className={`wb-aviso${aviso.ruim ? " ruim" : ""}`} role="status">
          <div>
            <p>{aviso.texto}</p>
            {aviso.dica && <small>{aviso.dica}</small>}
          </div>
          <button type="button" className="wb-fechar" aria-label="Fechar aviso" onClick={() => setAviso(null)}>×</button>
        </div>
      )}

      {!emLuta && !desfecho && (
        <GuiaDoTutorial
          game={vivo}
          aba={aba}
          ocupado={jogo.ocupado}
          onAba={irPara}
          onTutorial={(ir) => void jogada({ tipo: "tutorial", ir })}
        />
      )}
    </main>
  );
}

const BotaoMenu = ({ onClick }: { onClick(): void }) => (
  <button type="button" className="ghost-button light" onClick={onClick}>Menu</button>
);

function Botao({ aba, atual, onClick, conta = 0, dica, children }: {
  aba: Aba;
  atual: Aba;
  onClick(aba: Aba): void;
  conta?: number;
  dica?: string;
  children: string;
}) {
  return (
    <button type="button" id={`aba-${aba}`} aria-current={aba === atual ? "page" : undefined} onClick={() => onClick(aba)}>
      {children}
      {conta > 0 && <span className="wb-conta" aria-label={`${conta} ${dica}`}>{conta}</span>}
    </button>
  );
}

/** Avisa quando uma IA faz algo com o jogador enquanto ele está na tela. */
function useNoticias(game: GameState | undefined, avisar: (aviso: Aviso) => void) {
  const visto = useRef<number | null>(null);
  useEffect(() => {
    const w = game?.world;
    if (!w) return;
    const antes = visto.current;
    visto.current = w.turno;
    if (antes === null || w.turno <= antes) return;
    const nova = w.noticias.find((n) => n.turno > antes && n.quem !== JOGADOR && n.alvo === JOGADOR);
    if (!nova) return;
    audio.efeito("aviso");
    avisar({ texto: nova.texto, ruim: ["marcha", "perda", "guerra", "traicao"].includes(nova.tipo) });
  }, [game, avisar]);
}
