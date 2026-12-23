import { useState } from "react";
import { CARGA, LOTES, PREDIO_DO_AJUDANTE, type Formato } from "../canvas";
import { fonteDoPredio } from "../canvas/predios";
import { vagasDoBando } from "../core/base";
import { BUILDINGS, MAX_BUILDING_LEVEL, SPECIES, SPECIES_IDS, villageNameError, type BuildingId, type GameState, type SpeciesId } from "../core/game";
import type { Acao } from "../core/jogada";
import { relogio, turnosAte } from "../core/turno";
import { jobProgress, villageOverview } from "../core/village";
import { Ajudante } from "./Ajudante";
import { Custo, Icone } from "./Icone";
import { Janela } from "./Janela";
import type { RespostaDoJogo } from "./servico";
import { emTurnos, nomeCurto, porTurno } from "./textos";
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

/** Tudo o que se faz num prédio: evoluir, ver a obra e cuidar do que é dele. */
export function JanelaDoPredio({ id, jogo, alvo, formato, jogada, onFechar }: Props) {
  const { game, ocupado } = jogo;
  const predio = BUILDINGS.find((b) => b.id === id)!;
  const vila = villageOverview(game);
  const item = vila.buildings.find((b) => b.id === id)!;
  const obra = vila.buildQueue.jobs.find((j) => j.building === id);
  const outras = vila.buildQueue.jobs.filter((j) => j.building !== id);
  const daqui = SPECIES_IDS.filter((e) => (PREDIO_DO_AJUDANTE[e] as BuildingId) === id);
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
      {outras.length > 0 && <p>Na fila de obras: {outras.map((j) => nomeDoPredio(j.building)).join(", ")}.</p>}
      {daqui.length > 0 && (
        <section>
          <h3>Quem ajuda aqui</h3>
          {daqui.map((e) => <LinhaDoAjudante key={e} id={e} jogo={jogo} />)}
        </section>
      )}
      {id === "barracks" && <Quartel game={game} ocupado={ocupado} jogada={jogada} />}
      {id === "housing" && <Alojamento jogo={jogo} aceso={alvo === "todos-trabalhando"} />}
      {id === "commandCenter" && <PlacaDaVila nome={game.villageName ?? ""} ocupado={ocupado} jogada={jogada} />}
    </Janela>
  );
}

/** Quantos trabalham e quantos descansam, com um a mais e um a menos. */
function LinhaDoAjudante({ id, jogo }: { id: SpeciesId; jogo: Jogo }) {
  const { count, working } = jogo.game.troops[id];
  const rende = porTurno(SPECIES.find((s) => s.id === id)!.productionPerWorker);
  const mudar = (n: number) => jogo.alocar({ [id]: { working: n } });
  return (
    <div className="wb-ajudante">
      <Ajudante id={id} carga={working > 0 ? CARGA[PREDIO_DO_AJUDANTE[id]] : null} />
      <div>
        <strong>{nomeCurto(id)}</strong>
        <small aria-live="polite">{count === 0 ? "Ninguém mora aqui ainda. Treine no Quartel." : count === working ? "Todos trabalhando" : `${working} trabalhando, ${count - working} descansando`}</small>
        <small>Cada um rende <Custo custo={rende} /></small>
      </div>
      {count > 0 && (
        <div className="wb-passos" role="group" aria-label={`${nomeCurto(id)} trabalhando`}>
          <button type="button" className="wb-btn" aria-label="Um a menos no trabalho" disabled={working === 0} onClick={() => mudar(working - 1)}>−</button>
          <b>{working}</b>
          <button type="button" className="wb-btn" aria-label="Um a mais no trabalho" disabled={working === count} onClick={() => mudar(working + 1)}>+</button>
        </div>
      )}
    </div>
  );
}

function Quartel({ game, ocupado, jogada }: { game: GameState; ocupado: boolean; jogada: Jogada }) {
  const { trainQueue, housing, species } = villageOverview(game);
  const treinando = SPECIES_IDS.map((id) => ({ id, jobs: trainQueue.jobs.filter((j) => j.species === id) })).filter((x) => x.jobs.length > 0);
  return (
    <section>
      <h3>Treinar ajudantes</h3>
      <p>Lugares no treino: {trainQueue.used} de {trainQueue.total}. Camas livres: {housing.free}. Todos ficam prontos no próximo turno.</p>
      {treinando.length > 0 && (
        <ul className="wb-em-treino" aria-label="Em treino">
          {treinando.map(({ id, jobs }) => (
            <li key={id}>
              <Ajudante id={id} altura={38} />
              <span>{jobs.length} {nomeCurto(id)} em treino</span>
              <button type="button" className="wb-btn" disabled={ocupado} aria-label={`Cancelar 1 ${nomeCurto(id)}`} onClick={() => void jogada({ tipo: "cancelar", id: jobs.at(-1)!.id })}>Cancelar</button>
            </li>
          ))}
        </ul>
      )}
      {species.map((s) => (
        <div className="wb-ajudante" key={s.id}>
          <Ajudante id={s.id} />
          <div>
            <strong>{nomeCurto(s.id)} <span className="wb-tem">{game.troops[s.id].count}<span className="wb-so-leitor"> na vila</span></span></strong>
            <small>Ajuda em: {nomeDoPredio(PREDIO_DO_AJUDANTE[s.id])}. <Camas n={s.slots} /></small>
            {s.blocked && <small className="wb-motivo">{s.blocked}</small>}
          </div>
          <button type="button" className="wb-btn forte" disabled={s.blocked !== null || ocupado} aria-label={`Treinar 1 ${nomeCurto(s.id)}`} onClick={() => void jogada({ tipo: "treinar", especie: s.id, quantidade: 1 })}>
            Treinar <Custo custo={s.cost} tem={game.resources} />
          </button>
        </div>
      ))}
    </section>
  );
}

const Camas = ({ n }: { n: number }) => (
  <span className="custo"><span><Icone nome="cama" />{n}<span className="wb-so-leitor"> {n === 1 ? "cama" : "camas"}</span></span></span>
);

function Alojamento({ jogo, aceso }: { jogo: Jogo; aceso: boolean }) {
  const { game, alocar } = jogo;
  const { used, reserved, total } = villageOverview(game).housing;
  const vagas = vagasDoBando(game);
  const comMais = Array.from({ length: MAX_BUILDING_LEVEL }, (_, i) => i + 1)
    .find((n) => vagasDoBando({ buildings: { ...game.buildings, housing: n } }) > vagas);
  const moram = SPECIES_IDS.filter((id) => game.troops[id].count > 0);
  const descansando = moram.reduce((n, id) => n + game.troops[id].count - game.troops[id].working, 0);
  const todos = (trabalhar: boolean) => alocar(Object.fromEntries(moram.map((id) => [id, { working: trabalhar ? game.troops[id].count : 0 }])));
  return (
    <>
      <section>
        <h3>Camas dos ajudantes: {used + reserved} de {total}</h3>
        <div className="wb-camas" aria-hidden="true">
          {Array.from({ length: Math.max(total, used + reserved) }, (_, i) => <i key={i} className={i < used ? "cheia" : i < used + reserved ? "guardada" : ""} />)}
        </div>
        {used > total && <p><strong>Superlotado!</strong> Ninguém é expulso, mas só dá para treinar com cama livre.</p>}
        {reserved > 0 && <p>As amarelas esperam quem está em treino.</p>}
        <p>{descansando === 0 ? "Ninguém descansando agora." : `${descansando} descansando.`} Quem não trabalha descansa sozinho e come metade.</p>
        <div className="wb-dois">
          <button type="button" id="todos-trabalhando" className={`wb-btn${aceso ? " wb-alvo" : ""}`} disabled={descansando === 0} onClick={() => todos(true)}>Todos ao trabalho</button>
          <button type="button" className="wb-btn" disabled={moram.every((id) => game.troops[id].working === 0)} onClick={() => todos(false)}>Todos descansar</button>
        </div>
        {moram.map((id) => <LinhaDoAjudante key={id} id={id} jogo={jogo} />)}
      </section>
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
