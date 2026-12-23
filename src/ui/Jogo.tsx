import { useCallback, useEffect, useMemo, useState } from "react";
import { audio } from "../audio/audio";
import { BALANCE } from "../core/balance";
import { hasWorld } from "../core/diplomacy";
import { calculateRates, type GameState } from "../core/game";
import { lutaEmAndamento, passoAtual, type Acao } from "../core/jogada";
import type { GritoDado } from "../core/tabuleiro";
import { diaDaIlha, temporadaAcabou, turnosQueFaltam } from "../core/temporada";
import { dayOrNight, getTerritory, JOGADOR, type Noticia, type WorldState } from "../core/world";
import logo from "../../img/logo.webp";
import { NameVillageScreen } from "./Entrada";
import { Festa } from "./Festa";
import { Icone } from "./Icone";
import { LutaNoTabuleiro } from "./LutaNoTabuleiro";
import { MapaDeGuerra } from "./MapaDeGuerra";
import { MenuInicial } from "./MenuInicial";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Relatorio } from "./Relatorio";
import type { PublicUser, RespostaDoJogo } from "./servico";
import { TelaAldeia } from "./TelaAldeia";
import { TelaDiplomacia } from "./TelaDiplomacia";
import { emTurnos, formatNumber, formatRate } from "./textos";
import { GuiaDoTutorial } from "./Tutorial";
import { useJogo } from "./useJogo";
import "./jogo.css";

export type Aba = "aldeia" | "mapa" | "diplomacia";

export interface Aviso {
  texto: string;
  dica?: string;
  ruim?: boolean;
}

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
  /** Gritos da luta que acabou, guardados até o servidor confirmar o resultado. */
  const [fecho, setFecho] = useState<GritoDado[] | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const sumir = window.setTimeout(() => setAviso(null), 7_000);
    return () => window.clearTimeout(sumir);
  }, [aviso]);

  const game = jogo?.game;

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

  const { agir } = jogo;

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

  async function passarTurno() {
    const r = await agir({ tipo: "passarTurno" });
    if (!r) return audio.efeito("negado");
    if (r.ok && hasWorld(r.state) && temporadaAcabou(r.state)) { // a tela da festa já conta tudo
      audio.efeito("vitoria");
      setAviso(null);
      window.scrollTo({ top: 0 });
      return;
    }
    const nova = r.ok && r.state.world ? noticiaParaMim(r.state.world) : undefined;
    audio.efeito(!r.ok ? "negado" : nova ? "aviso" : "moeda");
    setAviso(nova
      ? { texto: nova.texto, dica: r.mensagem, ruim: RUINS.includes(nova.tipo) }
      : { texto: r.mensagem, ruim: !r.ok });
  }

  async function fechar(gritos: GritoDado[]) {
    setFecho(gritos);
    const r = await jogada({ tipo: "fecharBatalha", gritos });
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
  const rates = calculateRates(jogo.game);
  const marchas = jogo.game.world?.marchas.length ?? 0;
  const propostas = jogo.game.world?.propostas.length ?? 0;

  const festa = !desfecho && hasWorld(jogo.game) && temporadaAcabou(jogo.game) ? jogo.game : null;

  let tela;
  if (batalha && luta) {
    const { nome: lugar, terreno } = getTerritory(jogo.game.world!, batalha.territorio);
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
        <LutaNoTabuleiro
          luta={luta}
          lugar={lugar}
          terreno={terreno}
          ensinar={passo === "batalhar"}
          onMarcar={(gritos, lance) => jogo.marcar({ tipo: "luta", desde: batalha.desde, gritos, lance })}
          onEnd={(gritos) => void fechar(gritos)}
        />
      );
    } else {
      tela = (
        <section className="wb-cartao wb-espera">
          <h2>Tem uma batalha esperando você em {lugar}!</h2>
          <p>{batalha.visto ? "A luta continua de onde você parou." : "O bando parou no meio do grito."} Dê os seus gritos ou deixe que eles se virem sozinhos.</p>
          <div className="wb-linha centro">
            <button type="button" className="wb-btn forte" onClick={() => setLutando(batalha.desde)}>Comandar a luta</button>
            <button type="button" className="wb-btn" disabled={jogo.ocupado} onClick={() => void fechar(batalha.gritos)}>O bando se vira</button>
          </div>
        </section>
      );
    }
  } else if (desfecho) {
    tela = (
      <Relatorio
        desfecho={desfecho}
        game={jogo.game}
        terra={getTerritory(jogo.game.world!, desfecho.territorio)}
        onClose={(destino) => {
          setLido(desfecho.quando);
          // Quase sempre volta sem frase; ela vem quando a luta estava segurando a chegada do mapa novo.
          void agir({ tipo: "lerRelatorio" }).then((r) => r?.mensagem && setAviso({ texto: r.mensagem }));
          irPara(destino);
        }}
      />
    );
  } else if (festa) {
    tela = <Festa game={festa} ocupado={jogo.ocupado} onComecar={() => void jogada({ tipo: "novaTemporada" }).then((r) => r?.ok && irPara("mapa"))} />;
  } else if (aba === "mapa" && jogo.game.world) {
    tela = (
      <MapaDeGuerra
        key={jogo.game.world.seed} // mapa novo: a terra escolhida era do outro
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
    <main className={`game-page wb-jogo${passo === "fim" || emLuta || desfecho || festa ? "" : " com-guia"}`}>
      <div className="wb-topo">
      <header className="topbar">
        <img className="topo-logo" src={logo} alt="WarBaridade" width={957} height={372} />

        <div className="resource-bar" aria-label="Recursos da vila">
          <span className="resource-pill coin-pill">
            <Icone nome="patacas" />
            <span><strong>{formatNumber(jogo.game.resources.patacas)}</strong><small><span className="recurso-nome">Patacas · </span>{formatRate(rates.patacas)}</small></span>
          </span>
          <span className="resource-pill"><Icone nome="madeira" /><span><strong>{formatNumber(jogo.game.resources.madeira)}</strong><small><span className="recurso-nome">Madeira · </span>{formatRate(rates.madeira)}</small></span></span>
          <span className={`resource-pill ${rates.comida < 0 ? "danger" : ""}`}>
            <Icone nome="comida" />
            <span><strong>{formatNumber(jogo.game.resources.comida)}</strong><small><span className="recurso-nome">Comida · </span>{formatRate(rates.comida)}</small></span>
          </span>
        </div>

        <div className="user-box">
          <span>{user.nickname}</span>
          <BotaoMenu onClick={() => onMenu(true)} />
        </div>
      </header>

      {!emLuta && !desfecho && !festa && (
        <div className="wb-comando">
        <nav className="wb-abas" aria-label="Telas do jogo">
          <Botao aba="aldeia" atual={aba} onClick={irPara}>Aldeia</Botao>
          <Botao aba="mapa" atual={aba} onClick={irPara} conta={marchas} dica="marchas contra você">Mapa</Botao>
          <Botao aba="diplomacia" atual={aba} onClick={irPara} conta={propostas} dica="propostas">Diplomacia</Botao>
        </nav>
        {jogo.game.world && (
          <div className="wb-turno">
            <span>
              Dia {diaDaIlha(jogo.game.world)} de {BALANCE.temporada.dias}, {dayOrNight(jogo.game.world) === "dia" ? "de dia" : "de noite"}.{" "}
              <small>Festa em {emTurnos(turnosQueFaltam(jogo.game.world))}</small>
            </span>
            <button type="button" id="passar-turno" className={`wb-btn forte${passo === "turno" ? " wb-alvo" : ""}`} disabled={jogo.ocupado || Boolean(batalha)} onClick={() => void passarTurno()}>
              Passar o turno
            </button>
          </div>
        )}
        </div>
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

      {!emLuta && !desfecho && !festa && (
        <GuiaDoTutorial
          game={jogo.game}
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

/** A notícia mais importante para o jogador no turno que acabou de passar. */
function noticiaParaMim(w: WorldState): Noticia | undefined {
  const minhas = w.noticias.filter((n) => n.turno === w.turno && n.quem !== JOGADOR && n.alvo === JOGADOR);
  return minhas.find((n) => RUINS.includes(n.tipo)) ?? minhas[0];
}
const RUINS: Array<Noticia["tipo"]> = ["uniao", "marcha", "perda", "guerra", "traicao"];
