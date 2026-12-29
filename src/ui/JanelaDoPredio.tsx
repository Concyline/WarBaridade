import { useState } from "react";
import { LOTES, type Formato } from "../canvas";
import { fonteDoPredio } from "../canvas/predios";
import { comHerois, nivelDoHeroi, vagasDoBando } from "../core/base";
import { ajudantesDe, moradoresDaVila, rendaDoTurno } from "../core/ajudantes";
import { BALANCE } from "../core/balance";
import { BUILDINGS, MAX_BUILDING_LEVEL, SPECIES_IDS, villageNameError, type BuildingId, type GameState } from "../core/game";
import type { Acao } from "../core/jogada";
import { temporadaDe, TURNOS_DA_TEMPORADA } from "../core/temporada";
import { diaDaIlha, relogio, turnosAte } from "../core/turno";
import { jobProgress, villageOverview } from "../core/village";
import { JOGADOR, territoriesOf } from "../core/world";
import { EscalarAjudante, TimeDeAjudantes } from "./Ajudantes";
import { Custo, Icone } from "./Icone";
import { Janela } from "./Janela";
import type { RespostaDoJogo } from "./servico";
import { emTurnos } from "./textos";
import type { Jogo } from "./useJogo";

type Jogada = (acao: Acao) => Promise<RespostaDoJogo | null>;

const nomeDoPredio = (id: BuildingId) => BUILDINGS.find((b) => b.id === id)!.name;

interface Props {
  id: BuildingId;
  jogo: Jogo;
  /** `id` do que o tutorial acende agora. */
  alvo: string | null;
  formato: Formato;
  jogada: Jogada;
  onFechar(): void;
}

/** Tudo o que se faz num prédio: pôr um ajudante, evoluir, ver a obra e cuidar do que é dele. */
export function JanelaDoPredio({ id, jogo, alvo, formato, jogada, onFechar }: Props) {
  const { game, ocupado } = jogo;
  const predio = BUILDINGS.find((b) => b.id === id)!;
  const vila = villageOverview(game);
  const item = vila.buildings.find((b) => b.id === id)!;
  const obra = vila.buildQueue.jobs.find((j) => j.building === id);
  const outras = vila.buildQueue.jobs.filter((j) => j.building !== id);
  const andamento = obra && jobProgress(obra, relogio(game));

  return (
    <Janela
      titulo={predio.name}
      sub={id === "commandCenter" && game.villageName ? `${game.villageName} · Nível ${item.level}` : `Nível ${item.level}`}
      figura={<img src={fonteDoPredio(id, item.level)} alt="" />}
      // Abre do lado oposto ao prédio, para não tapar o que foi tocado.
      lado={LOTES[formato][id][0] > 0.5 ? "esq" : "dir"}
      onFechar={onFechar}
      pe={
        <div id={`building-${id}`}>
          {obra && andamento ? (
            <div className="wb-obra">
              <strong>Em obra: vai para o nível {item.level + 1}</strong>
              <progress max={1} value={andamento.progress} aria-label="Andamento da obra" />
              <span>{andamento.waiting ? "Esperando a vez" : `Pronto em ${emTurnos(turnosAte(game, obra.endsAt))}`}</span>
              <button type="button" className="wb-btn" disabled={ocupado} onClick={() => void jogada({ tipo: "cancelar", id: obra.id })}>Cancelar a obra</button>
            </div>
          ) : (
            <>
              {item.cost && item.blocked && <p className="wb-motivo">{item.blocked}</p>}
              <button
                type="button"
                className={`wb-btn forte wb-cheio${alvo === `building-${id}` ? " wb-alvo" : ""}`}
                disabled={item.blocked !== null || ocupado}
                onClick={() => void jogada({ tipo: "construir", predio: id })}
              >
                {item.cost ? <>Evoluir para o nível {item.level + 1} <Custo custo={item.cost} turnos={item.turns!} tem={game.resources} /></> : "Nível máximo"}
              </button>
            </>
          )}
        </div>
      }
    >
      <p>{predio.description}</p>
      <p className="wb-efeito">{predio.effect}.</p>
      <EscalarAjudante game={game} lugar={id} alvo={alvo} ocupado={ocupado} jogada={jogada} />
      {item.level < MAX_BUILDING_LEVEL && (
        <figure className="wb-vai-ficar">
          <img src={fonteDoPredio(id, item.level + 1)} alt="" />
          <figcaption>Assim fica no nível {item.level + 1}</figcaption>
        </figure>
      )}
      {outras.length > 0 && <p>Na fila de obras: {outras.map((j) => nomeDoPredio(j.building)).join(", ")}.</p>}
      {id === "barracks" && <Quartel />}
      {id === "housing" && <Alojamento game={game} />}
      {id === "commandCenter" && (
        <>
          <CentroResumo game={game} ocupado={ocupado} jogada={jogada} />
          <PlacaDaVila nome={game.villageName ?? ""} ocupado={ocupado} jogada={jogada} />
        </>
      )}
    </Janela>
  );
}

function Quartel() {
  return (
    <section>
      <h3>Treino dos heróis</h3>
      <p>Para deixar um herói mais forte de vez, toque nele na praça e treine Vida, Força ou Guarda.</p>
    </section>
  );
}

function Alojamento({ game }: { game: GameState }) {
  const vagas = vagasDoBando(game);
  const comMais = Array.from({ length: MAX_BUILDING_LEVEL }, (_, i) => i + 1)
    .find((n) => vagasDoBando({ buildings: { ...game.buildings, housing: n } }) > vagas);
  return (
    <>
      <TimeDeAjudantes game={game} />
      <section>
        <h3>Vagas do bando: {vagas} de {SPECIES_IDS.length} heróis por luta</h3>
        <div className="wb-vagas" aria-hidden="true">{SPECIES_IDS.map((id, i) => <span key={id} className={i < vagas ? "" : "fechada"}><Icone nome="cama" /></span>)}</div>
        {comMais && <p>Mais um herói vai à luta com o Alojamento no nível {comMais}.</p>}
      </section>
    </>
  );
}

/** A central da vila ao abrir o castelo: temporada, renda, gente, terras e evoluções prontas num toque. */
function CentroResumo({ game, ocupado, jogada }: { game: GameState; ocupado: boolean; jogada: Jogada }) {
  const mundo = game.world;
  const turno = mundo?.turno ?? 0;
  const dia = mundo ? diaDaIlha(mundo) : 1;
  const renda = rendaDoTurno(game);
  const moradores = moradoresDaVila(game);
  const trabalhando = moradores.filter((a) => ajudantesDe(game).time[a].lugar !== null).length;
  const herois = comHerois(game).herois;
  const maiorNv = Math.max(...SPECIES_IDS.map((id) => nivelDoHeroi(herois[id])));
  const minhas = mundo ? territoriesOf(mundo, JOGADOR) : [];
  const invasoes = mundo ? mundo.marchas.filter((m) => minhas.some((t) => t.id === m.alvo)) : [];
  const chegaEm = invasoes.length ? Math.min(...invasoes.map((m) => m.chegaNoTurno)) - turno : 0;
  const prontas = villageOverview(game).buildings.filter((b) => b.cost && !b.blocked);
  return (
    <section className="wb-resumo">
      <h3>Resumo da vila</h3>
      {mundo && (
        <>
          <p><strong>Dia {dia} de {BALANCE.temporada.dias}</strong> · Turno {turno} de {TURNOS_DA_TEMPORADA} · Temporada {temporadaDe(mundo).numero}</p>
          <progress max={TURNOS_DA_TEMPORADA} value={Math.min(turno, TURNOS_DA_TEMPORADA)} aria-label="Progresso da temporada" />
        </>
      )}
      <p>Rende no próximo turno: <Custo custo={renda} /></p>
      <p>{moradores.length} moradores · {trabalhando} trabalhando · {moradores.length - trabalhando} de folga · Heróis até Nv {maiorNv}{mundo ? ` · ${minhas.length} de ${mundo.territorios.length} terras suas` : ""}</p>
      {invasoes.length > 0 && <p className="wb-motivo">Marcha chegando em {emTurnos(Math.max(0, chegaEm))}: defenda suas terras no Mapa.</p>}
      {prontas.length > 0 && (
        <section>
          <h3>Evoluções prontas</h3>
          {prontas.map((b) => (
            <p key={b.id}>
              <button type="button" className="wb-btn forte" disabled={ocupado} onClick={() => void jogada({ tipo: "construir", predio: b.id })}>
                Evoluir {nomeDoPredio(b.id)} para o nível {b.level + 1} <Custo custo={b.cost!} turnos={b.turns!} tem={game.resources} />
              </button>
            </p>
          ))}
        </section>
      )}
    </section>
  );
}

const IDEIAS_DE_NOME = [
  "Bicudos Vilage", "Vila das Penas", "Toca do Mel", "Recanto do Ronrono",
  "Toca dos Bichos", "Fortaleza da Lagoa", "Vila do Cochicho", "Recanto das Patacas",
];

function PlacaDaVila({ nome, ocupado, jogada }: { nome: string; ocupado: boolean; jogada: Jogada }) {
  const [rascunho, setRascunho] = useState(nome);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const [ideia, setIdeia] = useState(0);
  async function trocar() {
    const motivo = villageNameError(rascunho);
    setErro(motivo);
    if (motivo) return;
    const r = await jogada({ tipo: "renomear", nome: rascunho });
    if (r?.ok) setEditando(false);
  }
  function outraIdeia() {
    const proxima = IDEIAS_DE_NOME[ideia % IDEIAS_DE_NOME.length]!;
    setIdeia((n) => n + 1);
    setRascunho(proxima);
    setErro(null);
  }
  return (
    <section>
      <h3>Nome da vila</h3>
      {!editando ? (
        <>
          <p className="wb-efeito">{nome}</p>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={() => { setRascunho(nome); setErro(null); setEditando(true); }}>Mudar nome</button>
        </>
      ) : (
        <form className="wb-placa-da-vila" onSubmit={(event) => { event.preventDefault(); void trocar(); }}>
          <input className="wb-campo-de-texto" value={rascunho} maxLength={24} aria-label="Nome da vila" autoFocus onChange={(event) => { setRascunho(event.target.value); setErro(null); }} />
          <button type="submit" className="wb-btn forte" disabled={ocupado || rascunho.trim() === nome}>Salvar</button>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={outraIdeia}>Outra ideia</button>
          <button type="button" className="wb-btn" disabled={ocupado} onClick={() => { setRascunho(nome); setErro(null); setEditando(false); }}>Cancelar</button>
        </form>
      )}
      {erro && <p className="wb-motivo" role="alert">{erro}</p>}
    </section>
  );
}
