import { useEffect, useRef, useState, type ReactNode } from "react";
import { audio } from "../audio/audio";
import { criarCenaMapa, type CenaMapa, type FolgaDaTela, type Formato } from "../canvas";
import { BALANCE } from "../core/balance";
import type { Tropa } from "../core/tropa";
import type { GameWithWorld } from "../core/diplomacy";
import { TERRA_SOZINHA, type Resources } from "../core/game";
import { attackStatus, problemaDoAtaque } from "../core/invasao";
import { alvoDoTutorial, type Acao } from "../core/jogada";
import { placar } from "../core/temporada";
import { cercaDe } from "../core/ajudantes";
import { listarServos, SERVOS, servosDaTropa, vilaoDaTerra, vilaoDoChefe, VILOES, type VilaoId } from "../core/viloes";
import { getAi, getTerritory, JOGADOR, relation, type Marcha, type Territorio } from "../core/world";
import { emTerras, emTurnos, porTurno, RELACOES, TERRENOS } from "./textos";
import type { Jogo } from "./useJogo";
import type { RespostaDoJogo } from "./servico";
import { EscalarAjudante } from "./Ajudantes";
import { ArrumarBando } from "./ArrumarBando";
import { Custo } from "./Icone";
import { Janela, type Janelas } from "./Janela";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./cenas.css";
import "./jogo.css";
import "./tabuleiro.css";

type Jogada = (acao: Acao) => Promise<RespostaDoJogo | null>;

interface Props extends Janelas {
  jogo: Jogo;
  /** Primeira batalha: acende o alvo mais fácil. */
  tutorial: boolean;
  formato: Formato;
  /** Avisos que valem para qualquer tela, como marcha a caminho. */
  avisos: ReactNode;
  onBattle(acao: Acao): Promise<void>;
  jogada: Jogada;
  /** Vai para a diplomacia já conversando com este chefe. */
  onChefe(ia: string): void;
  /** Tocou na própria capital: entra na vila. */
  onVila(): void;
}

export function MapaDeGuerra({ jogo, tutorial, formato, avisos, janela, abrir, onBattle, jogada, onChefe, onVila }: Props) {
  const mundo = jogo.game as GameWithWorld;
  const facil = tutorial ? (alvoDoTutorial(mundo)?.id ?? null) : null;
  const [foco, setFoco] = useState<Foco | null>(null);
  const fechar = () => abrir(null);

  // O mundo pode mudar com a tela aberta: marcha que voltou para casa ou terra que virou de aliado.
  const plano = janela?.tipo === "bando" ? janela.onde : null;
  const planoVale = plano && (plano.marcha === null ? problemaDoAtaque(mundo, plano.territorio) === null : mundo.world.marchas.some((m) => m.id === plano.marcha));
  const planoCaiu = plano !== null && !planoVale;
  useEffect(() => { if (planoCaiu) abrir(null); }, [planoCaiu, abrir]);
  if (plano && planoVale) {
    return (
      <ArrumarBando
        mundo={mundo}
        onde={plano}
        ocupado={jogo.ocupado}
        tutorial={tutorial}
        onBack={() => abrir({ tipo: "terra", id: plano.territorio })}
        onBattle={onBattle}
      />
    );
  }

  const terra = janela?.tipo === "terra" ? getTerritory(mundo.world, janela.id) : null;
  return (
    <>
      <Mapa
        mundo={mundo}
        alvo={terra?.id ?? null}
        foco={foco}
        folga={folgaDoMapa(formato, janela !== null && janela.tipo !== "menu")}
        onPick={(id) => {
          if (id) audio.efeito("clique");
          abrir(id ? { tipo: "terra", id } : null);
        }}
      />
      {!janela && (
        <div className="wb-faixas">
          {avisos}
          <button type="button" id="procurar-terra" className="wb-placa" onClick={() => abrir({ tipo: "busca" })}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="M15 15l6 6" /></svg>
            Procurar terra
          </button>
        </div>
      )}
      {terra && (
        <Ficha
          key={terra.id}
          mundo={mundo}
          territorio={terra}
          destaque={terra.id === facil}
          ocupado={jogo.ocupado}
          onPrepare={() => abrir({ tipo: "bando", onde: { territorio: terra.id, marcha: null } })}
          onChefe={onChefe}
          onVila={onVila}
          onDefender={(m) => abrir({ tipo: "bando", onde: { territorio: terra.id, marcha: m.id } })}
          jogada={jogada}
          onFechar={fechar}
        />
      )}
      {janela?.tipo === "busca" && (
        <Busca
          mundo={mundo}
          onFechar={fechar}
          onEscolher={(id) => {
            setFoco({ id });
            abrir({ tipo: "terra", id });
          }}
        />
      )}
    </>
  );
}

/** Pedaço da tela que a barra, os botões e a janela cobrem: o mapa se centra no resto. */
function folgaDoMapa(formato: Formato, aberta: boolean): FolgaDaTela {
  if (formato === "pe") return { cima: 100, baixo: aberta ? window.innerHeight * 0.5 : 90, esq: 0, dir: 0 };
  if (formato === "baixo") return { cima: 40, baixo: 0, esq: aberta ? 440 : 60, dir: 0 };
  return { cima: 70, baixo: 40, esq: 0, dir: aberta ? (window.innerWidth >= 1600 ? 510 : 420) : 0 };
}

/** "Você está em 2º lugar, com 6 terras. Vila Cafuné lidera com 7." */
function situacao(mundo: GameWithWorld): string {
  const linhas = placar(mundo);
  const lugar = linhas.findIndex((l) => l.id === JOGADOR);
  const outro = linhas[lugar === 0 ? 1 : 0]!;
  const vila = getAi(mundo.world, outro.id).vila;
  return `Você está em ${lugar + 1}º lugar, com ${emTerras(linhas[lugar]!.terras)}. ` +
    (lugar === 0 ? `Logo atrás vem ${vila}, com ${outro.terras}.` : `${vila} lidera com ${outro.terras}.`);
}

const vezes = (r: Resources, n: number): Resources => ({ patacas: Math.round(r.patacas * n), madeira: Math.round(r.madeira * n), comida: Math.round(r.comida * n) });

/** O mapa anda até lá. O objeto é novo a cada escolha, para repetir o mesmo lugar funcionar. */
type Foco = { id: string };

/** As terras da lista, na ordem em que interessam. */
function gruposDeTerras(mundo: GameWithWorld): Array<{ nome: string; terras: Territorio[] }> {
  const terras = [...mundo.world.territorios].sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome, "pt-BR"));
  const alcanca = (t: Territorio) => attackStatus(mundo, t.id) === null;
  const ameacada = (t: Territorio) => mundo.world.marchas.some((m) => m.alvo === t.id);
  return [
    { nome: "Vão ser atacadas", terras: terras.filter(ameacada) },
    { nome: "Dá para atacar agora", terras: terras.filter(alcanca) },
    { nome: "Suas terras", terras: terras.filter((t) => t.dono === JOGADOR && !ameacada(t)) },
    { nome: "Vilas dos rivais", terras: terras.filter((t) => t.capital && t.dono !== JOGADOR) },
    { nome: "Outras terras", terras: terras.filter((t) => !t.capital && t.dono !== JOGADOR && !alcanca(t)) },
  ];
}

/** Quanto o mapa anda a cada seta apertada, em pixels de tela. */
const PASSO_DAS_SETAS: Record<string, [number, number]> = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] };

function Mapa({ mundo, alvo, foco, folga, onPick }: {
  mundo: GameWithWorld;
  alvo: string | null;
  foco: Foco | null;
  folga: FolgaDaTela;
  onPick(id: string | null): void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaMapa | null>(null);
  const primeiro = useRef(mundo);
  const atual = useRef({ folga, onPick });
  const abriuEm = useRef(alvo);
  const [emCima, setEmCima] = useState<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => { atual.current = { folga, onPick }; });
  useEffect(() => {
    const nova = criarCenaMapa(canvas.current!, primeiro.current, {
      folga: () => atual.current.folga,
      aoEscolher: (id) => atual.current.onPick(id),
      aoPassar: (id, x, y) => setEmCima(id ? { id, x, y } : null),
    });
    cena.current = nova;
    // Voltou da arrumação do bando: o mapa abre onde estava.
    if (abriuEm.current) nova.focar(abriuEm.current);
    const apertou = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.(".wb-janela, input, select")) return;
      const passo = PASSO_DAS_SETAS[e.key];
      if (passo) nova.andar(...passo);
      else if (e.key === "+" || e.key === "=") nova.aproximar(1.25);
      else if (e.key === "-") nova.aproximar(0.8);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", apertou);
    return () => {
      window.removeEventListener("keydown", apertou);
      nova.destruir();
      cena.current = null;
    };
  }, []);
  useEffect(() => cena.current?.atualizar(mundo), [mundo]);
  useEffect(() => cena.current?.escolher(alvo), [alvo]);
  useEffect(() => { if (foco) cena.current?.focar(foco.id); }, [foco]);

  const t = emCima && emCima.id !== alvo ? getTerritory(mundo.world, emCima.id) : null;
  return (
    <div className="wb-cena">
      <canvas ref={canvas} role="img" aria-label="Mapa do continente. As setas andam, mais e menos aproximam. Use Procurar terra para chegar a cada lugar pelo teclado." />
      {emCima && t && (
        <div className="wb-balao" aria-hidden="true" style={{ left: `clamp(110px, ${emCima.x}px, calc(100% - 110px))`, top: Math.max(118, emCima.y - 14) }}>
          <strong>{nomeDe(mundo, t)}</strong><span>{doDono(mundo, t)}</span>
        </div>
      )}
    </div>
  );
}

function doDono(mundo: GameWithWorld, t: Territorio): string {
  const nivel = t.capital || t.dono === JOGADOR ? "" : `, dificuldade ${t.nivel} de 5`;
  return deQuem(mundo, t) + nivel;
}

const deQuem = (mundo: GameWithWorld, t: Territorio): string =>
  t.dono === JOGADOR ? "É sua" : t.dono ? `De ${getAi(mundo.world, t.dono).vila}` : "Sem dono";

/** A capital da pessoa atende pelo nome que ela deu à vila. */
const nomeDe = (mundo: GameWithWorld, t: Territorio): string => (t.capital && t.dono === JOGADOR ? mundo.villageName ?? t.nome : t.nome);

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Busca({ mundo, onEscolher, onFechar }: { mundo: GameWithWorld; onEscolher(id: string): void; onFechar(): void }) {
  const [texto, setTexto] = useState("");
  const grupos = gruposDeTerras(mundo)
    .map(({ nome, terras }) => ({ nome, terras: terras.filter((t) => semAcento(`${nomeDe(mundo, t)} ${doDono(mundo, t)} ${TERRENOS[t.terreno].nome}`).includes(semAcento(texto))) }))
    .filter(({ terras }) => terras.length > 0);
  const primeira = grupos[0]?.terras[0];
  return (
    <Janela titulo="Procurar terra" sub={situacao(mundo)} lado="dir" onFechar={onFechar}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (primeira && texto.trim()) onEscolher(primeira.id); }}>
        <input className="wb-campo-de-texto" type="search" value={texto} placeholder="Nome, dono ou terreno" aria-label="Nome, dono ou terreno. Enter abre a primeira da lista." onChange={(e) => setTexto(e.target.value)} />
      </form>
      {grupos.length === 0 && <p>Nenhuma terra com esse nome. Tente “floresta” ou o nome de um rival.</p>}
      {grupos.map(({ nome, terras }) => (
        <section key={nome}>
          <h3>{nome}</h3>
          <ul className="wb-lista">
            {terras.map((t) => (
              <li key={t.id}><button type="button" onClick={() => onEscolher(t.id)}><strong>{nomeDe(mundo, t)}</strong><small>{doDono(mundo, t)}</small></button></li>
            ))}
          </ul>
        </section>
      ))}
    </Janela>
  );
}

function Ficha({ mundo, territorio: t, destaque, ocupado, jogada, onPrepare, onDefender, onChefe, onVila, onFechar }: {
  mundo: GameWithWorld;
  territorio: Territorio;
  destaque: boolean;
  ocupado: boolean;
  onPrepare(): void;
  onDefender(m: Marcha): void;
  jogada: Jogada;
  onChefe(ia: string): void;
  onVila(): void;
  onFechar(): void;
}) {
  const minha = t.dono === JOGADOR;
  const marchas = mundo.world.marchas.filter((m) => m.alvo === t.id);
  const motivo = problemaDoAtaque(mundo, t.id);
  const daIa = t.dono !== null && t.dono !== JOGADOR ? getAi(mundo.world, t.dono) : null;
  const vilao = vilaoDaTerra(mundo.world, t);
  const guarda = listarServos(vilao, t.guarnicao);
  return (
    <Janela
      titulo={nomeDe(mundo, t)}
      sub={<>{deQuem(mundo, t)}{daIa && <> <span className={`wb-relacao ${relation(mundo.world, daIa.id)}`}>{RELACOES[relation(mundo.world, daIa.id)]}</span></>}</>}
      lado="dir"
      onFechar={onFechar}
      pe={(!minha || t.capital) &&
        <>
          {t.capital && minha ? <button type="button" className="wb-btn forte wb-cheio" onClick={onVila}>Entrar na vila</button> : minha ? null : motivo ? <p className="wb-motivo">{motivo}</p> : (
            <button type="button" id="preparar" className={`wb-btn forte wb-cheio${destaque ? " wb-alvo" : ""}`} onClick={onPrepare}>Atacar</button>
          )}
          {daIa && <button type="button" className="wb-btn wb-cheio" onClick={() => onChefe(daIa.id)}>Conversar com {daIa.chefe}</button>}
        </>
      }
    >
      {marchas.map((m) => (
        <section key={m.id} className="wb-vem-ai">
          <h3>{getAi(mundo.world, m.ia).chefe} está vindo!</h3>
          <Fileira tropa={m.tropa} vilao={vilaoDoChefe(m.ia)} comChefe />
          <p>Chega em {emTurnos(Math.max(1, m.chegaNoTurno - mundo.world.turno))}, com {listarServos(vilaoDoChefe(m.ia), m.tropa)}.</p>
          <button type="button" className="wb-btn forte wb-cheio" onClick={() => onDefender(m)}>Defender</button>
        </section>
      ))}
      {!t.capital && !minha && (
        <p className="wb-dificuldade"><strong>Dificuldade</strong>
          <span className="wb-bolinhas" role="img" aria-label={`${t.nivel} de 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= t.nivel ? "brava" : ""} />)}</span>
        </p>
      )}
      {minha && !t.capital && <ServicoNaTerra mundo={mundo} terra={t} ocupado={ocupado} jogada={jogada} />}
      <Fileira tropa={t.guarnicao} vilao={vilao} comChefe={daIa !== null && !t.capital} />
      {guarda && <p><strong>De guarda:</strong> {guarda}{minha && ". Mudaram de lado quando a terra foi tomada"}.</p>}
      {!minha && !t.capital && <QuemLuta vilao={vilao} tropa={t.guarnicao} comChefe={daIa !== null} />}
      <p><strong>{TERRENOS[t.terreno].nome}.</strong> {t.capital ? "Aqui mora o chefe. Capital não se ataca." : TERRENOS[t.terreno].papel}</p>
      {t.passagem && (
        <p><strong>Passagem estreita:</strong> muito caminho entre as vilas passa por aqui. Quem manda nela vê as marchas {emTurnos(BALANCE.mundo.mapa.passagemAvisa)} antes.</p>
      )}
      {!t.capital && t.dono !== JOGADOR && <p><strong>Saque:</strong> <Custo custo={t.saque} /></p>}
      {!t.capital && <p><strong>{minha ? "Rende sozinha, por turno:" : "Rende por turno, sem ajudante:"}</strong> <Custo custo={vezes(porTurno(t.bonus), TERRA_SOZINHA)} /></p>}
    </Janela>
  );
}

/** Os servos desenhados, com o número de cada um. O texto ao lado diz a mesma coisa. */
function Fileira({ tropa, vilao, comChefe = false }: { tropa: Tropa; vilao: VilaoId; comChefe?: boolean }) {
  const servos = servosDaTropa(vilao, tropa);
  if (servos.length === 0) return null;
  return (
    <div className="cena-tropa" aria-hidden="true">
      {comChefe && <span><RetratoDoBicho id={vilao} altura={74} virado /></span>}
      {servos.map(({ servo, n }) => <span key={servo}><RetratoDoBicho id={servo} altura={58} virado /><b>{n}</b></span>)}
    </div>
  );
}

/** Quem se enfrenta nesta terra: o truque de cada servo e, com o vilão presente, o jeito e a habilidade dele. */
function QuemLuta({ vilao, tropa, comChefe }: { vilao: VilaoId; tropa: Tropa; comChefe: boolean }) {
  const { bicho, jeito, poder } = VILOES[vilao];
  return (
    <ul className="wb-truques">
      {comChefe && <li><strong>{bicho}, {jeito.nome}:</strong> {jeito.faz}.</li>}
      {comChefe && <li><strong>{poder.nome}:</strong> {poder.faz}. Ele avisa uma rodada antes.</li>}
      {servosDaTropa(vilao, tropa).map(({ servo }) => <li key={servo}><strong>{SERVOS[servo].nome}, {SERVOS[servo].truque.nome}:</strong> {SERVOS[servo].truque.faz}.</li>)}
    </ul>
  );
}

/** Colher ou cercar uma terra sua: um ajudante para cada coisa. */
function ServicoNaTerra({ mundo, terra, ocupado, jogada }: { mundo: GameWithWorld; terra: Territorio; ocupado: boolean; jogada: Jogada }) {
  const pronta = cercaDe(mundo, terra.id) >= BALANCE.ajudantes.cerca.degraus;
  const [cercar, setCercar] = useState(() => !pronta && mundo.world.marchas.some((m) => m.alvo === terra.id));
  const fazCerca = cercar && !pronta;
  return (
    <>
      <div className="wb-dois" role="group" aria-label="O que fazer nesta terra">
        <button type="button" className={`wb-btn${fazCerca ? "" : " ligado"}`} aria-pressed={!fazCerca} onClick={() => setCercar(false)}>Colher</button>
        <button type="button" className={`wb-btn${fazCerca ? " ligado" : ""}`} aria-pressed={fazCerca} disabled={pronta} onClick={() => setCercar(true)}>{pronta ? "Cerca pronta" : "Fazer cerca"}</button>
      </div>
      <EscalarAjudante
        key={String(fazCerca)} game={mundo} lugar={`${fazCerca ? "cercar" : "colher"}:${terra.id}`} ocupado={ocupado} jogada={jogada}
        titulo={fazCerca ? "Quem levanta a cerca" : "Quem colhe aqui neste turno"}
      />
    </>
  );
}
