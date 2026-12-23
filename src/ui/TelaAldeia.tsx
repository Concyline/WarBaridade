import { useEffect, useState, type ReactNode } from "react";
import {
  BUILDINGS, calculateRates, SPECIES, SPECIES_IDS, villageNameError,
  type BuildingId, type BuildJob, type GameState, type PassoTutorial, type SpeciesId, type TrainJob,
} from "../core/game";
import { BALANCE } from "../core/balance";
import { presentePronto, type Acao } from "../core/jogada";
import { relogio, turnosAte } from "../core/turno";
import { jobProgress, trainCost, trainStatus, villageOverview } from "../core/village";
import { LOTES, type Formato } from "../canvas";
import { COR_ESPECIE } from "../canvas/visual";
import { fonteDoPredio } from "../canvas/predios";
import { AldeiaViva } from "./AldeiaViva";
import { HeroisDaVila } from "./HeroisDaVila";
import { Custo, Icone } from "./Icone";
import { Janela, type Janelas } from "./Janela";
import { RetratoDoBicho } from "./RetratoDoBicho";
import type { RespostaDoJogo } from "./servico";
import { costSummary, emTurnos, nomeDaEspecie, porTurno } from "./textos";
import { alvoDoPasso, mostrar } from "./Tutorial";
import type { Jogo } from "./useJogo";
import "./jogo.css";

type Jogada = (acao: Acao) => Promise<RespostaDoJogo | null>;

const stars = (count: number) => "★".repeat(count) + "☆".repeat(5 - count);

/** Quantos treinar por toque. */
const LEVAS = [1, 3];

interface Props extends Janelas {
  jogo: Jogo;
  jogada: Jogada;
  passo: PassoTutorial;
  formato: Formato;
  /** Avisos que valem para qualquer tela, como marcha a caminho. */
  avisos: ReactNode;
}

export function TelaAldeia({ jogo, jogada, passo, formato, avisos, janela, abrir }: Props) {
  const { game, ocupado } = jogo;
  const fechar = () => abrir(null);
  const verHerois = (quem: SpeciesId) => abrir({ tipo: "herois", quem });
  const verAjudantes = (quem?: SpeciesId) => abrir({ tipo: "ajudantes", quem });

  return (
    <>
      <AldeiaViva
        game={game}
        escolhido={janela?.tipo === "herois" ? janela.quem : janela?.tipo === "predio" ? janela.id : null}
        onBuilding={(id) => abrir({ tipo: "predio", id })}
        onSpecies={verAjudantes}
        onHero={verHerois}
        onNada={fechar}
      />

      {!janela && (
        <div className="wb-faixas">
          {avisos}
          {calculateRates(game).hunger && (
            <div className="wb-alerta" role="alert">
              <p>
                <strong>A tropa está faminta!</strong>
                <span>A produção cai pela metade e o bando bate {Math.round((1 - BALANCE.base.fomeForca) * 100)}% mais fraco. Ponha galinhas para trabalhar ou evolua a Fazenda.</span>
              </p>
              <button type="button" className="wb-btn forte" onClick={() => verAjudantes("galinha")}>Ver ajudantes</button>
            </div>
          )}
          <button type="button" className="wb-placa vila" aria-label={`${game.villageName}. Mudar o nome da vila`} onClick={() => abrir({ tipo: "nome" })}>
            <span>{game.villageName}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z" /></svg>
          </button>
          <div className="wb-placas">
            {passo === "fim" && !game.battle && presentePronto(game, jogo.agora()) && (
              <button type="button" className="wb-placa presente" disabled={ocupado} onClick={() => void jogada({ tipo: "presenteDoDia" })}>
                Pegar presente <Custo custo={BALANCE.presenteDoDia.recursos} />
              </button>
            )}
            <button type="button" className="wb-placa" onClick={() => verHerois("galinha")}>Heróis</button>
            <button type="button" className="wb-placa" onClick={() => verAjudantes()}>Ajudantes</button>
          </div>
        </div>
      )}

      {janela?.tipo === "predio" && (
        <JanelaDoPredio key={janela.id} id={janela.id} game={game} ocupado={ocupado} aceso={alvoDoPasso(passo) === `building-${janela.id}`} formato={formato} jogada={jogada} onFechar={fechar} />
      )}
      {janela?.tipo === "herois" && (
        <Janela titulo="Seus heróis" lado="meio" larga onFechar={fechar}>
          <HeroisDaVila game={game} ocupado={ocupado} quem={janela.quem} ensinar={passo === "treinar"} onQuem={verHerois} jogada={jogada} />
        </Janela>
      )}
      {janela?.tipo === "ajudantes" && <JanelaDosAjudantes jogo={jogo} quem={janela.quem} passo={passo} jogada={jogada} onFechar={fechar} />}
      {janela?.tipo === "nome" && <JanelaDoNome nome={game.villageName ?? ""} ocupado={ocupado} jogada={jogada} onFechar={fechar} />}
    </>
  );
}

function JanelaDoPredio({ id, game, ocupado, aceso, formato, jogada, onFechar }: {
  id: BuildingId;
  game: GameState;
  ocupado: boolean;
  aceso: boolean;
  formato: Formato;
  jogada: Jogada;
  onFechar(): void;
}) {
  const predio = BUILDINGS.find((b) => b.id === id)!;
  const { buildings, buildQueue } = villageOverview(game);
  const item = buildings.find((b) => b.id === id)!;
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
          {item.blocked && <p className="wb-motivo">{item.blocked}</p>}
          <button
            type="button"
            className={`wb-btn forte wb-cheio${aceso ? " wb-alvo" : ""}`}
            disabled={item.blocked !== null || ocupado}
            onClick={() => void jogada({ tipo: "construir", predio: id })}
          >
            {item.cost ? <>Evoluir <Custo custo={item.cost} turnos={item.turns!} tem={game.resources} /></> : "Nível máximo"}
          </button>
        </div>
      }
    >
      <p>{predio.description}</p>
      <p className="wb-efeito">{predio.effect}</p>
      {buildQueue.jobs.length > 0 && <h3>Obras da vila</h3>}
      <Fila
        itens={buildQueue.jobs}
        nome={(job) => `${BUILDINGS.find((b) => b.id === job.building)!.name} para o nível ${game.buildings[job.building] + 1}`}
        game={game}
        ocupado={ocupado}
        onCancel={(obra) => void jogada({ tipo: "cancelar", id: obra })}
      />
      <p className="wb-nota">Uma obra por vez, até {buildQueue.limit} na fila. O Centro do Chefe libera o próximo nível dos outros prédios.</p>
    </Janela>
  );
}

function JanelaDosAjudantes({ jogo, quem, passo, jogada, onFechar }: {
  jogo: Jogo;
  /** Quem foi tocado na vila: a janela já abre nele. */
  quem?: SpeciesId;
  passo: PassoTutorial;
  jogada: Jogada;
  onFechar(): void;
}) {
  const { game, ocupado, alocar } = jogo;
  const resumo = villageOverview(game);
  const camas = resumo.housing;
  const alvo = alvoDoPasso(passo);
  const mudarTodos = (muda: (count: number) => { working: number; standbyMode?: "reserve" }) =>
    alocar(Object.fromEntries(SPECIES_IDS.map((id) => [id, muda(game.troops[id].count)])));
  useEffect(() => { if (quem) mostrar(`troop-${quem}`); }, [quem]);

  return (
    <Janela titulo="Seus ajudantes" sub={`Camas: ${camas.used + camas.reserved} de ${camas.total}`} lado="meio" larga onFechar={onFechar}>
      {camas.used > camas.total && <p><strong>Superlotado!</strong> Ninguém é expulso, mas só dá para treinar com cama livre.</p>}
      <div className="wb-linha">
        <button type="button" className="wb-btn" onClick={() => mudarTodos((count) => ({ working: count }))}>Todo mundo trabalhando</button>
        <button type="button" className="wb-btn" onClick={() => mudarTodos(() => ({ working: 0, standbyMode: "reserve" }))}>Todo mundo descansando</button>
      </div>
      <p className="wb-nota">Quem luta são os heróis: os ajudantes trabalham. Quem descansa come metade. Todo treino fica pronto no próximo turno: {resumo.trainQueue.used} de {resumo.trainQueue.total} lugares do Quartel ocupados.</p>
      <Fila
        itens={resumo.trainQueue.jobs}
        nome={(job) => nomeDaEspecie(job.species)}
        game={game}
        ocupado={ocupado}
        onCancel={(id) => void jogada({ tipo: "cancelar", id })}
      />

      <div className="troop-grid">
        {SPECIES.map((species) => {
          const group = game.troops[species.id];
          const item = resumo.species.find((s) => s.id === species.id)!;
          const parados = group.count - group.working;
          return (
            <article className="troop-card" id={`troop-${species.id}`} key={species.id}>
              <div className="troop-vitrine" style={{ "--especie": COR_ESPECIE[species.id] } as React.CSSProperties}>
                <RetratoDoBicho id={species.id} altura={104 + species.stars * 5} />
                <span className="troop-conta">{group.count}<span className="wb-so-leitor"> na tropa</span></span>
              </div>
              <div className="troop-body">
                <div className="troop-heading">
                  <h3>{species.name}</h3>
                  <span className="stars" aria-label={`${species.stars} de 5 de força`}>{stars(species.stars)}</span>
                </div>
                <p className="troop-role">Cada um rende {costSummary(porTurno(species.productionPerWorker))} por turno.</p>

                <label htmlFor={`work-${species.id}`}>
                  Trabalhando: <strong>{group.working}</strong> de {group.count}
                </label>
                <input
                  id={`work-${species.id}`}
                  type="range"
                  min={0}
                  max={group.count}
                  step={1}
                  value={group.working}
                  onChange={(event) => alocar({ [species.id]: { working: Number(event.target.value) } })}
                />
                <div className={`quick-row${alvo === `trabalhar-${species.id}` ? " wb-alvo" : ""}`} id={`trabalhar-${species.id}`}>
                  <button type="button" onClick={() => alocar({ [species.id]: { working: group.count } })}>Trabalhar todos</button>
                  <button type="button" onClick={() => alocar({ [species.id]: { working: 0, standbyMode: "reserve" } })}>Descansar</button>
                </div>
                <p className="standby-note">
                  {group.count === 0 ? "Ainda não mora nenhum aqui." : parados === 0
                    ? "Todo mundo trabalhando."
                    : group.standbyMode === "reserve" ? `${parados} descansando e comendo metade.` : `${parados} sem fazer nada, só comendo.`}
                </p>

                <div className="wb-treino">
                  <p>
                    <Custo custo={item.cost} tem={game.resources} />{" "}
                    <span className="custo"><span><Icone nome="cama" />{item.slots}<span className="wb-so-leitor"> {item.slots === 1 ? "cama" : "camas"} cada</span></span></span>
                    {" "}<small>Ocupa {item.room} lugares no treino.</small>
                  </p>
                  <div className="wb-linha">
                    {LEVAS.map((n) => {
                      const motivo = trainStatus(game, species.id, n);
                      return (
                        <button
                          key={n}
                          type="button"
                          className="wb-btn forte"
                          disabled={motivo !== null || ocupado}
                          title={motivo ?? costSummary(trainCost(species.id, n))}
                          onClick={() => void jogada({ tipo: "treinar", especie: species.id, quantidade: n })}
                        >
                          Treinar {n}
                        </button>
                      );
                    })}
                  </div>
                  {item.blocked && <p className="wb-motivo">{item.blocked}</p>}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </Janela>
  );
}

function Fila<T extends BuildJob | TrainJob>({ itens, nome, game, ocupado, onCancel }: {
  itens: T[];
  nome(item: T): string;
  game: GameState;
  ocupado: boolean;
  onCancel(id: number): void;
}) {
  if (itens.length === 0) return null;
  return (
    <ol className="wb-fila">
      {itens.map((job) => {
        const p = jobProgress(job, relogio(game));
        return (
          <li key={job.id}>
            <span>{nome(job)}</span>
            <progress max={1} value={p.progress} aria-label={`Andamento: ${nome(job)}`} />
            <small>{p.waiting ? "esperando a vez" : `pronto em ${emTurnos(turnosAte(game, job.endsAt))}`}</small>
            <button type="button" className="wb-btn" disabled={ocupado} aria-label={`Cancelar ${nome(job)}`} onClick={() => onCancel(job.id)}>Cancelar</button>
          </li>
        );
      })}
    </ol>
  );
}

function JanelaDoNome({ nome, ocupado, jogada, onFechar }: { nome: string; ocupado: boolean; jogada: Jogada; onFechar(): void }) {
  const [rascunho, setRascunho] = useState(nome);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    const motivo = villageNameError(rascunho);
    if (motivo) return setErro(motivo);
    const r = await jogada({ tipo: "renomear", nome: rascunho });
    if (r?.ok) onFechar();
  }

  return (
    <Janela titulo="Nome da vila" lado="meio" onFechar={onFechar}>
      <form onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
        <input
          className="wb-campo-de-texto"
          value={rascunho}
          maxLength={24}
          aria-label="Novo nome da vila"
          onChange={(event) => { setRascunho(event.target.value); setErro(null); }}
        />
        {erro && <p className="wb-motivo" role="alert">{erro}</p>}
        <button type="submit" className="wb-btn forte wb-cheio" disabled={ocupado}>Salvar</button>
      </form>
    </Janela>
  );
}
