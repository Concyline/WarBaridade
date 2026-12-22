import { useState } from "react";
import {
  BUILDINGS, calculateRates, SPECIES, SPECIES_IDS, villageNameError,
  type BuildingId, type BuildJob, type PassoTutorial, type SpeciesId, type TrainJob,
} from "../core/game";
import { BALANCE } from "../core/balance";
import { deFolga, prontosPara } from "../core/descanso";
import type { Acao } from "../core/jogada";
import { jobProgress, trainCost, trainStatus, villageOverview } from "../core/village";
import { AldeiaViva } from "./AldeiaViva";
import type { RespostaDoJogo } from "./servico";
import { costSummary, duracao, nomeDaEspecie } from "./textos";
import { LICOES, mostrar } from "./Tutorial";
import type { Jogo } from "./useJogo";
import { COR_ESPECIE } from "../canvas/visual";
import { fonteDoPredio } from "../canvas/predios";
import { Custo, Icone } from "./Icone";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";

const stars = (count: number) => "★".repeat(count) + "☆".repeat(5 - count);
const irParaPredio = (id: BuildingId) => mostrar(`building-${id}`);
const irParaBicho = (id: SpeciesId) => mostrar(`troop-${id}`);

/** Quantos treinar por toque. */
const LEVAS = [1, 3];

export function TelaAldeia({ jogo, jogada, passo }: {
  jogo: Jogo;
  jogada(acao: Acao): Promise<RespostaDoJogo | null>;
  passo: PassoTutorial;
}) {
  const { vivo, ocupado, alocar } = jogo;
  const agora = jogo.agora();
  const resumo = villageOverview(vivo);
  const rates = calculateRates(vivo);
  const alvo = passo === "fim" ? null : LICOES[passo].alvo;
  const aceso = (id: string) => (id === alvo ? " wb-alvo" : "");
  const camas = resumo.housing;
  const mudarTodos = (muda: (count: number) => { working: number; standbyMode?: "ready" }) =>
    alocar(Object.fromEntries(SPECIES_IDS.map((id) => [id, muda(vivo.troops[id].count)])));

  return (
    <>
      {rates.hunger && (
        <p className="hunger-alert" role="alert">
          A tropa está faminta: enquanto a comida estiver zerada, a produção da tropa cai pela metade e ela luta {Math.round((1 - BALANCE.descanso.fomeForca) * 100)}% mais fraca. Ponha galinhas para trabalhar ou evolua a Fazenda.
        </p>
      )}

      <section className="section-block vila-viva" aria-label="Sua vila ao vivo">
        <Titulo nome={vivo.villageName ?? ""} ocupado={ocupado} jogada={jogada} />
        <AldeiaViva game={vivo} agora={jogo.agora} onBuilding={irParaPredio} onSpecies={irParaBicho} />
      </section>

      <section className="section-block" aria-labelledby="buildings-title">
        <div className="section-heading">
          <div>
            <h2 id="buildings-title">Construir e evoluir a vila</h2>
          </div>
          <p>Uma obra por vez, até {resumo.buildQueue.limit} na fila. O Centro do Chefe libera o próximo nível dos outros prédios.</p>
        </div>
        <Fila
          itens={resumo.buildQueue.jobs}
          nome={(job) => `${BUILDINGS.find((b) => b.id === job.building)!.name} para o nível ${vivo.buildings[job.building] + 1}`}
          agora={agora}
          ocupado={ocupado}
          onCancel={(id) => void jogada({ tipo: "cancelar", id })}
        />
        <div className="building-grid">
          {BUILDINGS.map((building) => {
            const item = resumo.buildings.find((b) => b.id === building.id)!;
            return (
              <article className={`building-card${aceso(`building-${building.id}`)}`} id={`building-${building.id}`} key={building.id}>
                <div className="predio-vitrine">
                  <img src={fonteDoPredio(building.id, item.level)} alt="" />
                  <span className="level-badge">Nível {item.level}</span>
                </div>
                <div className="predio-corpo">
                <div className="building-top"><h3>{building.name}</h3></div>
                <p>{building.description}</p>
                <p className="effect">{building.effect}</p>
                <button
                  type="button"
                  className="primary-button"
                  disabled={item.blocked !== null || ocupado}
                  onClick={() => void jogada({ tipo: "construir", predio: building.id })}
                >
                  {item.cost ? <>Evoluir <Custo custo={item.cost} ms={item.minutes! * 60_000} tem={vivo.resources} /></> : "Nível máximo"}
                </button>
                {item.blocked && <p className="wb-motivo">{item.blocked}</p>}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section-block" aria-labelledby="troops-title">
        <div className="section-heading">
          <div>
            <h2 id="troops-title">Sua tropa é exército e força de trabalho</h2>
          </div>
          <p>
            Camas: {camas.used + camas.reserved} de {camas.total}.
            {camas.used > camas.total && " Superlotado! Ninguém é expulso, mas só dá para treinar com cama livre."}
          </p>
        </div>
        <div className="wb-linha">
          <button type="button" className="wb-btn" onClick={() => mudarTodos((count) => ({ working: count }))}>Todo mundo trabalhando</button>
          <button type="button" className="wb-btn" onClick={() => mudarTodos(() => ({ working: 0, standbyMode: "ready" }))}>Todo mundo pronto para lutar</button>
        </div>
        <p className="wb-nota">Quem larga o trabalho demora {BALANCE.descanso.largarTrabalhoMin} min para achar o elmo. Voltar ao trabalho é na hora.</p>
        <Fila
          itens={resumo.trainQueue.jobs}
          nome={(job) => nomeDaEspecie(job.species)}
          agora={agora}
          ocupado={ocupado}
          onCancel={(id) => void jogada({ tipo: "cancelar", id })}
        />

        <div className="troop-grid">
          {SPECIES.map((species) => {
            const group = vivo.troops[species.id];
            const item = resumo.species.find((s) => s.id === species.id)!;
            const readyCount = group.count - group.working;
            const paraAtacar = prontosPara(vivo, "ataque")[species.id];
            const folgas = (["trocou", "lutou"] as const).flatMap((motivo) => {
              const f = deFolga(vivo, species.id, motivo);
              return f.ate === null || f.quantos === 0 ? []
                : [`${f.quantos} ${motivo === "lutou" ? "descansando do último ataque" : "procurando o elmo"}: ${duracao(Date.parse(f.ate) - agora.getTime())}.`];
            });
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
                  <p className="troop-role">{species.role} · {species.speedLabel}</p>
                  <p><strong>{species.power}:</strong> {species.powerDescription}</p>
                  <p className="weakness">{species.weakness}</p>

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
                  <div className={`quick-row${aceso(`trabalhar-${species.id}`)}`} id={`trabalhar-${species.id}`}>
                    <button type="button" onClick={() => alocar({ [species.id]: { working: group.count } })}>Trabalhar todos</button>
                    <button type="button" onClick={() => alocar({ [species.id]: { working: 0, standbyMode: "ready" } })}>Prontos p/ lutar</button>
                    <button type="button" onClick={() => alocar({ [species.id]: { working: 0, standbyMode: "reserve" } })}>Reserva</button>
                  </div>
                  <p className="standby-note">
                    {readyCount === 0
                      ? "Ninguém de prontidão: todo mundo trabalhando."
                      : group.standbyMode === "ready"
                        ? `${paraAtacar} de ${readyCount} prontos para atacar.`
                        : `${readyCount} de reserva, descansando e comendo metade.`}
                    {folgas.length > 0 && ` ${folgas.join(" ")}`}
                  </p>

                  <div className={`wb-treino${aceso(`treinar-${species.id}`)}`} id={`treinar-${species.id}`}>
                    <p>
                      <Custo custo={item.cost} ms={item.minutes * 60_000} tem={vivo.resources} />{" "}
                      <span className="custo"><span><Icone nome="cama" />{item.slots}<span className="wb-so-leitor"> {item.slots === 1 ? "cama" : "camas"} cada</span></span></span>
                    </p>
                    <div className="wb-linha">
                      {LEVAS.map((n) => {
                        const motivo = trainStatus(vivo, species.id, n);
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
      </section>
    </>
  );
}

function Fila<T extends BuildJob | TrainJob>({ itens, nome, agora, ocupado, onCancel }: {
  itens: T[];
  nome(item: T): string;
  agora: Date;
  ocupado: boolean;
  onCancel(id: number): void;
}) {
  if (itens.length === 0) return null;
  return (
    <ol className="wb-fila">
      {itens.map((job) => {
        const p = jobProgress(job, agora);
        return (
          <li key={job.id}>
            <span>{nome(job)}</span>
            <progress max={1} value={p.progress} aria-label={`Andamento: ${nome(job)}`} />
            <small>{p.waiting ? "esperando a vez" : duracao(p.remainingMs)}</small>
            <button type="button" className="wb-btn" disabled={ocupado} aria-label={`Cancelar ${nome(job)}`} onClick={() => onCancel(job.id)}>Cancelar</button>
          </li>
        );
      })}
    </ol>
  );
}

function Titulo({ nome, ocupado, jogada }: { nome: string; ocupado: boolean; jogada(acao: Acao): Promise<RespostaDoJogo | null> }) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    const motivo = villageNameError(rascunho ?? "");
    if (motivo) {
      setErro(motivo);
      return;
    }
    const r = await jogada({ tipo: "renomear", nome: rascunho! });
    if (r?.ok) setRascunho(null);
  }

  return (
      <div className="village-title">
        {rascunho !== null ? (
          <form className="rename-row" onSubmit={(event) => { event.preventDefault(); void salvar(); }}>
            <input
              value={rascunho}
              maxLength={24}
              onChange={(event) => { setRascunho(event.target.value); setErro(null); }}
              aria-label="Novo nome da vila"
            />
            <button type="submit" className="primary-button small" disabled={ocupado}>Salvar</button>
            <button type="button" className="ghost-button light" onClick={() => { setRascunho(null); setErro(null); }}>Cancelar</button>
          </form>
        ) : (
          <div className="rename-title">
            <h1>{nome}</h1>
            <button type="button" className="ghost-button light" onClick={() => setRascunho(nome)}>Renomear</button>
          </div>
        )}
        {erro && <p className="field-error light" role="alert">{erro}</p>}
      </div>
  );
}
