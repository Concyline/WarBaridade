import { useCallback, useEffect, useRef, useState } from "react";
import { criarCenaMapa, type CenaMapa } from "../canvas";
import { BALANCE } from "../core/balance";
import type { Tropa } from "../core/battle";
import type { GameWithWorld } from "../core/diplomacy";
import { SPECIES_IDS } from "../core/game";
import { attackStatus, problemaDoAtaque, type OndeLutar } from "../core/invasao";
import { alvoDoTutorial, type Acao } from "../core/jogada";
import { placar } from "../core/temporada";
import { getAi, getTerritory, JOGADOR, relation, type Territorio } from "../core/world";
import { emTerras, emTurnos, listarTropa, porTurno, RELACOES, TERRENOS } from "./textos";
import type { Jogo } from "./useJogo";
import { ArrumarBando } from "./ArrumarBando";
import { Custo } from "./Icone";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./cenas.css";
import "./jogo.css";

interface Props {
  jogo: Jogo;
  /** Primeira batalha: já escolhe o alvo mais fácil. */
  tutorial: boolean;
  onBattle(acao: Acao): Promise<void>;
  jogada(acao: Acao): Promise<unknown>;
  onDiplomacia(): void;
}

export function MapaDeGuerra({ jogo, tutorial, onBattle, jogada, onDiplomacia }: Props) {
  const mundo = jogo.game as GameWithWorld;
  const facil = tutorial ? (alvoDoTutorial(mundo)?.id ?? null) : null;
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [foco, setFoco] = useState<Foco | null>(null);
  const [plano, setPlano] = useState<OndeLutar | null>(null);
  const alvo = escolhido ?? facil;

  const escolher = useCallback((id: string | null) => setEscolhido(id), []);
  /** Escolheu na lista: o mapa anda até lá. O objeto é novo a cada escolha, para repetir o mesmo lugar funcionar. */
  const procurar = (id: string | null) => {
    setEscolhido(id);
    setFoco(id ? { id } : null);
  };

  // O mundo pode mudar com a tela aberta: marcha que voltou para casa ou terra que virou de aliado.
  const planoVale = plano && (plano.marcha === null ? problemaDoAtaque(mundo, plano.territorio) === null : mundo.world.marchas.some((m) => m.id === plano.marcha));
  if (plano && planoVale) {
    return (
      <ArrumarBando
        mundo={mundo}
        onde={plano}
        ocupado={jogo.ocupado}
        tutorial={tutorial}
        onBack={() => setPlano(null)}
        onBattle={onBattle}
      />
    );
  }

  return (
    <section className="wb-tela" aria-labelledby="map-title">
      <h2 id="map-title">Mapa de guerra</h2>
      {mundo.world.marchas.map((m) => (
        <div className="wb-alerta" role="alert" key={m.id}>
          <p>
            <strong>{getAi(mundo.world, m.ia).vila} marcha contra {getTerritory(mundo.world, m.alvo).nome}!</strong>{" "}
            Chega em {emTurnos(Math.max(1, m.chegaNoTurno - mundo.world.turno))}. Se você não vier, o bando defende sozinho, sem os seus gritos.
          </p>
          <button type="button" className="wb-btn forte" onClick={() => setPlano({ territorio: m.alvo, marcha: m.id })}>Defender</button>
        </div>
      ))}
      <p><strong>{situacao(mundo)}</strong></p>
      <p className="wb-nota">Arraste para andar. Aproxime com dois dedos ou com a roda do mouse. Contorno amarelo é terra que você já alcança.</p>
      <Mapa mundo={mundo} alvo={alvo} foco={foco} onPick={escolher} />
      <label className="cena-lista">
        Território
        <select value={alvo ?? ""} onChange={(event) => procurar(event.target.value || null)}>
          <option value="">Toque no mapa ou escolha aqui</option>
          {gruposDeTerras(mundo).map(({ nome, terras }) => terras.length > 0 && (
            <optgroup key={nome} label={nome}>
              {terras.map((t) => <option key={t.id} value={t.id}>{t.nome}{t.nivel > 0 && t.dono !== JOGADOR ? ` · dificuldade ${t.nivel}` : ""}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      {alvo && (
        <Ficha
          mundo={mundo}
          territorio={getTerritory(mundo.world, alvo)}
          destaque={alvo === facil}
          onPrepare={() => setPlano({ territorio: alvo, marcha: null })}
          onDiplomacia={onDiplomacia}
          ocupado={jogo.ocupado}
          onGuarda={() => void jogada({ tipo: "chamarGuarda", territorio: alvo })}
        />
      )}
    </section>
  );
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

function Mapa({ mundo, alvo, foco, onPick }: { mundo: GameWithWorld; alvo: string | null; foco: Foco | null; onPick(id: string | null): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaMapa | null>(null);
  const primeiro = useRef(mundo);

  useEffect(() => {
    const nova = criarCenaMapa(canvas.current!, primeiro.current, { aoEscolher: onPick });
    cena.current = nova;
    return () => {
      nova.destruir();
      cena.current = null;
    };
  }, [onPick]);
  useEffect(() => cena.current?.atualizar(mundo), [mundo]);
  useEffect(() => cena.current?.escolher(alvo), [alvo]);
  useEffect(() => { if (foco) cena.current?.focar(foco.id); }, [foco]);

  return (
    <div className="cena cena-mapa">
      <canvas ref={canvas} role="img" aria-label="Mapa dos territórios. A lista abaixo tem os mesmos lugares." />
    </div>
  );
}

function Ficha({ mundo, territorio: t, destaque, ocupado, onPrepare, onGuarda, onDiplomacia }: {
  mundo: GameWithWorld;
  territorio: Territorio;
  destaque: boolean;
  ocupado: boolean;
  onPrepare(): void;
  /** Traz a guarda de uma terra sua para a vila. */
  onGuarda(): void;
  onDiplomacia(): void;
}) {
  const motivo = problemaDoAtaque(mundo, t.id);
  const daIa = t.dono !== null && t.dono !== JOGADOR ? getAi(mundo.world, t.dono) : null;
  const guarda = listarTropa(t.guarnicao);
  return (
    <article className="cena-ficha" aria-live="polite">
      <Fileira tropa={t.guarnicao} />
      <div>
      <h3>{t.nome}</h3>
      <p>
        {t.dono === JOGADOR ? "É seu" : daIa ? `Dono: ${daIa.vila} (${RELACOES[relation(mundo.world, daIa.id)]})` : "Terra sem dono"}
        {" · "}{TERRENOS[t.terreno].nome}
        {!t.capital && ` · Dificuldade ${t.nivel} de 5`}
      </p>
      {!t.capital && <p className="wb-nota">{TERRENOS[t.terreno].papel}</p>}
      {t.passagem && (
        <p><strong>Passagem estreita:</strong> muito caminho entre as vilas passa por aqui. Quem manda nela vê as marchas {emTurnos(BALANCE.mundo.mapa.passagemAvisa)} antes.</p>
      )}
      {guarda && <p><strong>De guarda:</strong> {guarda}</p>}
      {!t.capital && t.dono !== JOGADOR && <p><strong>Saque:</strong> <Custo custo={t.saque} /></p>}
      {!t.capital && <p><strong>Produz por turno:</strong> <Custo custo={porTurno(t.bonus)} /></p>}
      {motivo ? <p><strong>{motivo}</strong></p> : (
        <button type="button" id="preparar" className={`wb-btn forte${destaque ? " wb-alvo" : ""}`} onClick={onPrepare}>Atacar</button>
      )}
      {t.dono === JOGADOR && guarda && (
        <>
          <p className="wb-nota">Eles não couberam no Alojamento. Aqui não comem da vila, e os vizinhos pensam duas vezes antes de invadir.</p>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={onGuarda}>Chamar a guarda para a vila</button>
        </>
      )}
      {daIa && <button type="button" className="wb-btn" onClick={onDiplomacia}>Conversar com {daIa.chefe}</button>}
      </div>
    </article>
  );
}

/** A tropa desenhada, com o número de cada um. O texto ao lado diz a mesma coisa. */
function Fileira({ tropa, virado = false }: { tropa: Tropa; virado?: boolean }) {
  const ids = SPECIES_IDS.filter((id) => (tropa[id] ?? 0) > 0);
  if (ids.length === 0) return null;
  return (
    <div className="cena-tropa" aria-hidden="true">
      {ids.map((id) => <span key={id}><RetratoDoBicho id={id} altura={84} virado={virado} /><b>{tropa[id]}</b></span>)}
    </div>
  );
}
