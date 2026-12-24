import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../audio/audio";
import { hasWorld } from "../core/diplomacy";
import type { GameState } from "../core/game";
import { lutaEmAndamento, passoAtual, type Acao } from "../core/jogada";
import type { GritoDado } from "../core/tabuleiro";
import { temporadaAcabou, turnosQueFaltam } from "../core/temporada";
import { dayOrNight, getAi, getTerritory, JOGADOR, type Marcha, type Noticia, type WorldState } from "../core/world";
import { BarraDeCima, BotoesDoJogo } from "./BarraDoJogo";
import { BotaoSom } from "./BotaoSom";
import { NameVillageScreen } from "./Entrada";
import { Festa } from "./Festa";
import { useFormato } from "./formato";
import { Guia } from "./Guia";
import { Janela, type Aba, type JanelaAberta } from "./Janela";
import { LutaNoTabuleiro } from "./LutaNoTabuleiro";
import { MapaDeGuerra } from "./MapaDeGuerra";
import { MenuInicial } from "./MenuInicial";
import { RetratoDoBicho } from "./RetratoDoBicho";
import { Relatorio } from "./Relatorio";
import type { PublicUser, RespostaDoJogo } from "./servico";
import { TelaAldeia } from "./TelaAldeia";
import { TelaDiplomacia } from "./TelaDiplomacia";
import { TelaPlacar } from "./TelaPlacar";
import { Trilha } from "./Trilha";
import { emTurnos } from "./textos";
import { alvoFacil, GuiaDoTutorial } from "./Tutorial";
import { useJogo } from "./useJogo";
import "./jogo.css";
import "./estrutura.css"; // por último: manda no arranjo da tela

/** Teclas do computador. Os números são as mesmas telas, na ordem dos botões. */
const TECLAS: Record<string, Aba> = { v: "aldeia", m: "mapa", d: "diplomacia", p: "placar", 1: "aldeia", 2: "mapa", 3: "diplomacia", 4: "placar" };

export interface Aviso {
  texto: string;
  dica?: string;
  ruim?: boolean;
}

interface Virada {
  titulo: string;
  texto: string;
  /** O resumo do turno, quando o texto principal é uma notícia. */
  resto?: string;
  noite: boolean;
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
  const [janela, setJanela] = useState<JanelaAberta | null>(null);
  /** Faixa que atravessa a tela quando o turno passa. */
  const [virada, setVirada] = useState<Virada | null>(null);
  const { formato, grande } = useFormato();
  const [aviso, setAviso] = useState<Aviso | null>(null);
  /** `quando` do relatório que a pessoa já fechou, enquanto o servidor não apaga. */
  const [lido, setLido] = useState<string | null>(null);
  /** `desde` da batalha que está na tela. Outra batalha pendente (página recarregada) pede um toque antes. */
  const [lutando, setLutando] = useState<string | null>(null);
  /** Gritos da luta que acabou, guardados até o servidor confirmar o resultado. */
  const [fecho, setFecho] = useState<GritoDado[] | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const sumir = window.setTimeout(() => setAviso(null), aviso.dica ? 7_000 : 4_500);
    return () => window.clearTimeout(sumir);
  }, [aviso]);

  useEffect(() => {
    if (!virada) return;
    const sumir = window.setTimeout(() => setVirada(null), 2_600);
    return () => window.clearTimeout(sumir);
  }, [virada]);

  const game = jogo?.game;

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

  /** Muda de tela e fecha o que estava aberto, ou já chega com uma janela aberta. */
  function irPara(nova: Aba, comJanela: JanelaAberta | null = null) {
    setAba(nova);
    setJanela(comJanela);
  }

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
    if (!r.ok) {
      audio.efeito("negado");
      setAviso({ texto: r.mensagem, ruim: true });
      return;
    }
    setJanela(null);
    if (hasWorld(r.state) && temporadaAcabou(r.state)) { // a tela da festa já conta tudo
      audio.efeito("vitoria");
      setAviso(null);
      return;
    }
    const w = r.state.world;
    const nova = w && noticiaParaMim(w);
    audio.efeito(nova ? "aviso" : "moeda");
    if (!w || r.state.ultimoDesfecho) return setAviso({ texto: r.mensagem });
    // "Turno 12, noite. ..." já está no título da faixa.
    const resumo = r.mensagem.replace(/^Turno \d+, [^.]+\. ?/, "");
    setVirada({ titulo: `Turno ${w.turno}`, texto: nova?.texto ?? resumo, resto: nova && resumo, noite: dayOrNight(w) === "noite" });
  }

  /** `viuOFim`: a luta tocou até o fim na tela, e a música do resultado já saiu. */
  async function fechar(gritos: GritoDado[], viuOFim = false) {
    setFecho(gritos);
    const r = await jogada({ tipo: "fecharBatalha", gritos });
    if (!r) return; // sem rede: a tela oferece mandar de novo
    if (r.desfecho && !viuOFim) audio.fimDeLuta(r.desfecho.venceu ? "vitoria" : "derrota");
    setFecho(null);
    setLutando(null);
  }

  if (noMenu) {
    return (
      <MenuInicial
        vila={jogo.game.villageName}
        logado
        onJogar={() => onMenu(false)}
        onGuia={() => {
          onMenu(false);
          irPara("aldeia", { tipo: "guia" });
        }}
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
      <>
        <Trilha id="tema" />
        <NameVillageScreen
          user={user}
          onLogout={onLogout}
          onName={async (nome) => {
            const r = await agir({ tipo: "renomear", nome });
            return r ? (r.ok ? null : r.mensagem) : "Não consegui falar com o servidor. Tente de novo.";
          }}
        />
      </>
    );
  }

  const passo = passoAtual(jogo.game);
  const batalha = jogo.game.battle;
  // O relatório mora no save: aparece mesmo se a luta terminou sozinha ou se a resposta se perdeu.
  const guardado = jogo.game.ultimoDesfecho;
  const desfecho = !batalha && guardado && guardado.quando !== lido ? guardado : null;

  const festa = !desfecho && hasWorld(jogo.game) && temporadaAcabou(jogo.game) ? jogo.game : null;

  const emLuta = Boolean(batalha && luta);
  /** Fora de luta, relatório e festa: a barra de baixo, as janelas e as teclas valem. */
  const livre = !emLuta && !desfecho && !festa;
  const arrumando = janela?.tipo === "bando";
  /** Na primeira batalha o mapa já abre na terra mais fácil. */
  const irParaTela = (nova: Aba) => irPara(nova, nova === "mapa" && passo === "batalhar" ? alvoFacil(jogo.game) : null);

  const avisos = (
    <>
      {erro && <p className="wb-alerta" role="alert">{erro}</p>}
      {jogo.game.world?.marchas.map((m) => (
        <AvisoDeMarcha key={m.id} mundo={jogo.game.world!} marcha={m} onDefender={() => irPara("mapa", { tipo: "bando", onde: { territorio: m.alvo, marcha: m.id } })} />
      ))}
    </>
  );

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
          onEnd={(gritos, viuOFim) => void fechar(gritos, viuOFim)}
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
  } else if (aba === "placar") {
    tela = <TelaPlacar user={user} />;
  } else if (aba === "mapa" && jogo.game.world) {
    tela = (
      <MapaDeGuerra
        key={jogo.game.world.seed} // mapa novo: a terra escolhida era do outro
        jogo={jogo}
        tutorial={passo === "batalhar"}
        formato={formato}
        avisos={avisos}
        janela={janela}
        abrir={setJanela}
        jogada={jogada}
        onChefe={(id) => irPara("diplomacia", { tipo: "chefe", id })}
        onVila={() => irPara("aldeia")}
        onBattle={async (acao) => {
          const r = await jogada(acao);
          if (!r?.ok || !r.state.battle) return;
          setAviso(null);
          setJanela(null);
          setLutando(r.state.battle.desde);
        }}
      />
    );
  } else if (aba === "diplomacia" && jogo.game.world) {
    tela = <TelaDiplomacia jogo={jogo} jogada={jogada} avisos={avisos} janela={janela} abrir={setJanela} />;
  } else {
    tela = <TelaAldeia jogo={jogo} jogada={jogada} passo={passo} formato={formato} avisos={avisos} janela={janela} abrir={setJanela} />;
  }

  // A luta na tela cuida da música dela, e o resultado toca por cima do silêncio.
  const musica = festa ? "festa" : emLuta && (fecho || lutando === batalha?.desde) ? null : livre && passo !== "fim" ? "tutorial" : livre ? (aba === "placar" ? "aldeia" : aba) : "mapa";
  const comGuia = livre && passo !== "fim" && !arrumando;
  const classes = [
    "wb-jogo", formato, grande && "grande", jogo.game.world && dayOrNight(jogo.game.world) === "noite" && "noite", livre && janela && "com-janela", comGuia && "com-guia",
  ].filter(Boolean).join(" ");
  return (
    <main className={classes}>
      {musica && <Trilha id={musica} />}
      {livre ? <Fragment key={aba}>{tela}</Fragment> : <div className="wb-palco">{tela}</div>}

      <BarraDeCima game={jogo.game} onMenu={livre ? () => setJanela(janela?.tipo === "menu" ? null : { tipo: "menu" }) : undefined} />

      {livre && !arrumando && (
        <>
          <BotoesDoJogo game={jogo.game} aba={aba} ocupado={jogo.ocupado} aceso={passo === "turno"} onAba={irParaTela} onTurno={() => void passarTurno()} />
          <Teclado
            onTecla={(tecla) => {
              const destino = TECLAS[tecla];
              if (tecla === "escape") return setJanela(null);
              if (tecla === "t") {
                if (!jogo.ocupado) void passarTurno();
              } else if (destino) irParaTela(destino);
              else if (tecla === "b") irPara("mapa", { tipo: "busca" });
              else if (tecla === "g") setJanela(janela?.tipo === "guia" ? null : { tipo: "guia" });
              else return;
              audio.efeito("clique");
            }}
          />
        </>
      )}
      {livre && arrumando && <Teclado onTecla={(tecla) => { if (tecla === "escape") setJanela(null); }} />}

      {livre && janela?.tipo === "menu" && (
        <Janela titulo="Menu" sub={`Chefe ${user.nickname} · v${__WARBARIDADE_VERSAO__}`} lado="meio" onFechar={() => setJanela(null)}>
          {jogo.game.world && <p>A temporada termina em festa daqui a {emTurnos(turnosQueFaltam(jogo.game.world))}.</p>}
          <div className="wb-acoes">
            <button type="button" className="wb-btn forte wb-cheio" onClick={() => setJanela({ tipo: "guia" })}>Guia do jogo</button>
            <BotaoSom className="wb-btn wb-cheio" />
            <button type="button" className="wb-btn wb-cheio" onClick={() => { setJanela(null); onMenu(true); }}>Ir para a tela inicial</button>
          </div>
          <p className="wb-nota">WarBaridade v{__WARBARIDADE_VERSAO__}</p>
          {jogo.local && <p className="wb-nota">Modo local: o servidor ainda não tem as rotas do jogo, então o progresso fica só neste navegador.</p>}
          <section className="wb-teclas">
            <h3>Teclado</h3>
            <dl>
              <dt>V, M, D</dt><dd>Vila, mapa e diplomacia</dd>
              <dt>T</dt><dd>Passar o turno</dd>
              <dt>B</dt><dd>Procurar terra no mapa</dd>
              <dt>G</dt><dd>Abrir o guia do jogo</dd>
              <dt>Setas, + e −</dt><dd>Andar e aproximar o mapa</dd>
              <dt>Esc</dt><dd>Fechar a janela</dd>
              <dt>Tab e Enter</dt><dd>Escolher prédio, herói ou chefe</dd>
            </dl>
          </section>
        </Janela>
      )}

      {livre && janela?.tipo === "guia" && <Guia game={jogo.game} inicio={janela.onde} onFechar={() => setJanela(null)} />}

      {comGuia && (
        <GuiaDoTutorial
          game={jogo.game}
          ocupado={jogo.ocupado}
          onMostrar={(tela, abrir) => irPara(tela ?? aba, abrir)}
          onTutorial={(ir) => void jogada({ tipo: "tutorial", ir })}
        />
      )}

      {aviso && !arrumando && (
        <button type="button" className={`wb-aviso${aviso.ruim ? " ruim" : ""}`} onClick={() => setAviso(null)}>
          <span role="status">
            <strong>{aviso.texto}</strong>
            {aviso.dica && <small>{aviso.dica}</small>}
          </span>
        </button>
      )}

      {virada && livre && (
        <div className={`wb-virada${virada.noite ? " noite" : ""}`} role="status">
          <div><strong>{virada.titulo}</strong><span>{virada.texto}</span>{virada.resto && <small>{virada.resto}</small>}</div>
        </div>
      )}
    </main>
  );
}

function AvisoDeMarcha({ mundo, marcha, onDefender }: { mundo: WorldState; marcha: Marcha; onDefender(): void }) {
  return (
    <div className="wb-alerta" role="alert">
      <p>
        <strong>{getAi(mundo, marcha.ia).chefe} marcha contra {getTerritory(mundo, marcha.alvo).nome}</strong>
        <span>Chega em {emTurnos(Math.max(1, marcha.chegaNoTurno - mundo.turno))}.<em> Sem você, o bando defende sem os seus gritos.</em></span>
      </p>
      <button type="button" className="wb-btn forte" onClick={onDefender}>Defender</button>
    </div>
  );
}

/** Atalhos do computador. Existe só enquanto a tela aceita ordens. */
function Teclado({ onTecla }: { onTecla(tecla: string): void }) {
  const atual = useRef(onTecla);
  useEffect(() => { atual.current = onTecla; });
  useEffect(() => {
    const apertou = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const escrevendo = (e.target as HTMLElement).closest?.("input:not([type=range]), select");
      if (escrevendo && e.key !== "Escape") return;
      atual.current(e.key.toLowerCase());
    };
    window.addEventListener("keydown", apertou);
    return () => window.removeEventListener("keydown", apertou);
  }, []);
  return null;
}

/** A notícia mais importante para o jogador no turno que acabou de passar. */
function noticiaParaMim(w: WorldState): Noticia | undefined {
  const minhas = w.noticias.filter((n) => n.turno === w.turno && n.quem !== JOGADOR && n.alvo === JOGADOR);
  return minhas.find((n) => RUINS.includes(n.tipo)) ?? minhas[0];
}
const RUINS: Array<Noticia["tipo"]> = ["uniao", "marcha", "perda", "guerra", "traicao"];
