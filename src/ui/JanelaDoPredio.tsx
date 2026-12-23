import { useState } from "react";
import { LOTES, type Formato } from "../canvas";
import { fonteDoPredio } from "../canvas/predios";
import { vagasDoBando } from "../core/base";
import { BUILDINGS, MAX_BUILDING_LEVEL, SPECIES_IDS, villageNameError, type BuildingId, type GameState } from "../core/game";
import type { Acao } from "../core/jogada";
import { relogio, turnosAte } from "../core/turno";
import { jobProgress, villageOverview } from "../core/village";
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
      sub={`Nível ${item.level}`}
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
      {id === "commandCenter" && <PlacaDaVila nome={game.villageName ?? ""} ocupado={ocupado} jogada={jogada} />}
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

function PlacaDaVila({ nome, ocupado, jogada }: { nome: string; ocupado: boolean; jogada: Jogada }) {
  const [rascunho, setRascunho] = useState(nome);
  const [erro, setErro] = useState<string | null>(null);
  function trocar() {
    const motivo = villageNameError(rascunho);
    setErro(motivo);
    if (!motivo) void jogada({ tipo: "renomear", nome: rascunho });
  }
  return (
    <section>
      <h3>Placa da vila</h3>
      <form className="wb-placa-da-vila" onSubmit={(event) => { event.preventDefault(); trocar(); }}>
        <input className="wb-campo-de-texto" value={rascunho} maxLength={24} aria-label="Nome da vila" onChange={(event) => { setRascunho(event.target.value); setErro(null); }} />
        <button type="submit" className="wb-btn" disabled={ocupado || rascunho.trim() === nome}>Trocar</button>
      </form>
      {erro && <p className="wb-motivo" role="alert">{erro}</p>}
    </section>
  );
}
