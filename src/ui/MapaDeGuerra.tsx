import { useEffect, useRef, useState, type ReactNode } from "react";
import { audio } from "../audio/audio";
import { criarCenaMapa, type CenaMapa, type FolgaDaTela, type Formato } from "../canvas";
import { BALANCE } from "../core/balance";
import type { Tropa } from "../core/tropa";
import type { GameWithWorld } from "../core/diplomacy";
import { SPECIES_IDS } from "../core/game";
import { attackStatus, problemaDoAtaque } from "../core/invasao";
import { alvoDoTutorial, type Acao } from "../core/jogada";
import { placar } from "../core/temporada";
import { getAi, getTerritory, JOGADOR, relation, type Territorio } from "../core/world";
import { emTerras, emTurnos, listarTropa, porTurno, RELACOES, TERRENOS } from "./textos";
import type { Jogo } from "./useJogo";
import { ArrumarBando } from "./ArrumarBando";
import { Custo } from "./Icone";
import { Janela, type Janelas } from "./Janela";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./cenas.css";
import "./jogo.css";

interface Props extends Janelas {
  jogo: Jogo;
  /** Primeira batalha: acende o alvo mais fácil. */
  tutorial: boolean;
  formato: Formato;
  /** Avisos que valem para qualquer tela, como marcha a caminho. */
  avisos: ReactNode;
  onBattle(acao: Acao): Promise<void>;
  jogada(acao: Acao): Promise<unknown>;
  /** Vai para a diplomacia já conversando com este chefe. */
  onChefe(ia: string): void;
}

export function MapaDeGuerra({ jogo, tutorial, formato, avisos, janela, abrir, onBattle, jogada, onChefe }: Props) {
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
          onGuarda={() => void jogada({ tipo: "chamarGuarda", territorio: terra.id })}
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

/** O mapa anda até lá. O objeto é novo a cada escolha, para repetir o mesmo lugar funcionar. */
type Foco = { id: string };

/** As terras da lista, na ordem em que interessam. */
function gruposDeTerras(mundo: GameWithWorld): Array<{ nome: string; terras: Territorio[] }> {
  const terras = [...mundo.world.territorios].sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome, "pt-BR"));
  const alcanca = (t: Territorio) => attackStatus(mundo, t.id) === null;
  return [
    { nome: "Dá para atacar agora", terras: terras.filter(alcanca) },
    { nome: "Suas terras", terras: terras.filter((t) => t.dono === JOGADOR) },
    { nome: "Vilas dos rivais", terras: terras.filter((t) => t.capital && t.dono !== JOGADOR) },
    { nome: "Outras terras", terras: terras.filter((t) => !t.capital && t.dono !== JOGADOR && !alcanca(t)) },
  ];
}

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
  const [emCima, setEmCima] = useState<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => { atual.current = { folga, onPick }; });
  useEffect(() => {
    const nova = criarCenaMapa(canvas.current!, primeiro.current, {
      folga: () => atual.current.folga,
      aoEscolher: (id) => atual.current.onPick(id),
      aoPassar: (id, x, y) => setEmCima(id ? { id, x, y } : null),
    });
    cena.current = nova;
    return () => {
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
      <canvas ref={canvas} role="img" aria-label="Mapa do continente. Use Procurar terra para chegar a cada lugar pelo teclado." />
      {emCima && t && (
        <div className="wb-balao" aria-hidden="true" style={{ left: `clamp(110px, ${emCima.x}px, calc(100% - 110px))`, top: Math.max(118, emCima.y - 14) }}>
          <strong>{t.nome}</strong><span>{doDono(mundo, t)}</span>
        </div>
      )}
    </div>
  );
}

function doDono(mundo: GameWithWorld, t: Territorio): string {
  const nivel = t.capital || t.dono === JOGADOR ? "" : `, dificuldade ${t.nivel} de 5`;
  return (t.dono === JOGADOR ? "É sua" : t.dono ? `De ${getAi(mundo.world, t.dono).vila}` : "Sem dono") + nivel;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Busca({ mundo, onEscolher, onFechar }: { mundo: GameWithWorld; onEscolher(id: string): void; onFechar(): void }) {
  const [texto, setTexto] = useState("");
  const grupos = gruposDeTerras(mundo)
    .map(({ nome, terras }) => ({ nome, terras: terras.filter((t) => semAcento(`${t.nome} ${doDono(mundo, t)} ${TERRENOS[t.terreno].nome}`).includes(semAcento(texto))) }))
    .filter(({ terras }) => terras.length > 0);
  return (
    <Janela titulo="Procurar terra" sub={situacao(mundo)} lado="dir" onFechar={onFechar}>
      <input className="wb-campo-de-texto" type="search" value={texto} placeholder="Nome, dono ou terreno" aria-label="Nome, dono ou terreno" onChange={(e) => setTexto(e.target.value)} />
      {grupos.length === 0 && <p>Nenhuma terra com esse nome. Tente “floresta” ou o nome de um rival.</p>}
      {grupos.map(({ nome, terras }) => (
        <section key={nome}>
          <h3>{nome}</h3>
          <ul className="wb-lista">
            {terras.map((t) => (
              <li key={t.id}><button type="button" onClick={() => onEscolher(t.id)}><strong>{t.nome}</strong><small>{doDono(mundo, t)}</small></button></li>
            ))}
          </ul>
        </section>
      ))}
    </Janela>
  );
}

function Ficha({ mundo, territorio: t, destaque, ocupado, onPrepare, onGuarda, onChefe, onFechar }: {
  mundo: GameWithWorld;
  territorio: Territorio;
  destaque: boolean;
  ocupado: boolean;
  onPrepare(): void;
  /** Traz a guarda de uma terra sua para a vila. */
  onGuarda(): void;
  onChefe(ia: string): void;
  onFechar(): void;
}) {
  const motivo = problemaDoAtaque(mundo, t.id);
  const daIa = t.dono !== null && t.dono !== JOGADOR ? getAi(mundo.world, t.dono) : null;
  const guarda = listarTropa(t.guarnicao);
  return (
    <Janela
      titulo={t.nome}
      sub={<>{doDono(mundo, t)}{daIa && <> <span className={`wb-relacao ${relation(mundo.world, daIa.id)}`}>{RELACOES[relation(mundo.world, daIa.id)]}</span></>}</>}
      lado="dir"
      onFechar={onFechar}
      pe={
        <>
          {motivo ? <p className="wb-motivo">{motivo}</p> : (
            <button type="button" id="preparar" className={`wb-btn forte wb-cheio${destaque ? " wb-alvo" : ""}`} onClick={onPrepare}>Atacar</button>
          )}
          {daIa && <button type="button" className="wb-btn wb-cheio" onClick={() => onChefe(daIa.id)}>Conversar com {daIa.chefe}</button>}
        </>
      }
    >
      <Fileira tropa={t.guarnicao} />
      {guarda && <p><strong>De guarda:</strong> {guarda}</p>}
      <p><strong>{TERRENOS[t.terreno].nome}.</strong> {!t.capital && TERRENOS[t.terreno].papel}</p>
      {t.passagem && (
        <p><strong>Passagem estreita:</strong> muito caminho entre as vilas passa por aqui. Quem manda nela vê as marchas {emTurnos(BALANCE.mundo.mapa.passagemAvisa)} antes.</p>
      )}
      {!t.capital && t.dono !== JOGADOR && <p><strong>Saque:</strong> <Custo custo={t.saque} /></p>}
      {!t.capital && <p><strong>Produz por turno:</strong> <Custo custo={porTurno(t.bonus)} /></p>}
      {t.dono === JOGADOR && guarda && (
        <>
          <p className="wb-nota">Eles não couberam no Alojamento. Aqui não comem da vila, e os vizinhos pensam duas vezes antes de invadir.</p>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={onGuarda}>Chamar a guarda para a vila</button>
        </>
      )}
    </Janela>
  );
}

/** A tropa desenhada, com o número de cada um. O texto ao lado diz a mesma coisa. */
function Fileira({ tropa, virado = false }: { tropa: Tropa; virado?: boolean }) {
  const ids = SPECIES_IDS.filter((id) => (tropa[id] ?? 0) > 0);
  if (ids.length === 0) return null;
  return (
    <div className="cena-tropa" aria-hidden="true">
      {ids.map((id) => <span key={id}><RetratoDoBicho id={id} altura={56} virado={virado} /><b>{tropa[id]}</b></span>)}
    </div>
  );
}
