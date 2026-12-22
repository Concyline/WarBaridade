import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../audio/audio";
import { criarCenaMapa, type CenaMapa } from "../canvas";
import { attackStatus, type GameWithWorld } from "../core/ai";
import { readyTroops, troopSlots, type BattleState, type RelatorioBatalha, type Terreno, type Tropa } from "../core/battle";
import { SPECIES, type GameState } from "../core/game";
import { getTerritory, playerName, type Territorio } from "../core/world";
import { BatalhaAoVivo } from "./BatalhaAoVivo";
import { ajustarMarcha, comMapa, criarTreino, marchaSugerida, maximoNaMarcha, VAGAS } from "./treino";
import "./cenas.css";

const TERRENOS: Record<Terreno, string> = { campo: "Campo aberto", floresta: "Floresta", forte: "Forte", mel: "Terra do mel" };

export function MapaDeGuerra({ game, contaId }: { game: GameState; contaId: number }) {
  const mundo = useMemo(() => comMapa(game, contaId), [game, contaId]);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [marcha, setMarcha] = useState<Tropa | null>(null);
  const [luta, setLuta] = useState<BattleState | null>(null);
  const [relatorio, setRelatorio] = useState<RelatorioBatalha | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const escolher = useCallback((id: string | null) => {
    setAlvo(id);
    setErro(null);
  }, []);
  const terminar = useCallback((r: RelatorioBatalha) => {
    setRelatorio(r);
    setLuta(null);
  }, []);

  const escolhida = ajustarMarcha(game, marcha ?? marchaSugerida(game));

  function lutar(territorioId: string) {
    try {
      setLuta(criarTreino(mundo, territorioId, escolhida));
      setRelatorio(null);
      setErro(null);
    } catch (motivo) {
      if (!(motivo instanceof RangeError)) throw motivo;
      audio.efeito("negado");
      setErro(motivo.message);
    }
  }

  return (
    <section className="section-block" aria-labelledby="map-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">A batalha perfeita</p>
          <h2 id="map-title">Mapa de guerra</h2>
        </div>
        <p>Por enquanto é treino: a luta é de verdade, mas ninguém se perde, nada é saqueado e o mapa não muda.</p>
      </div>

      {luta ? (
        <BatalhaAoVivo luta={luta} onEnd={terminar} onQuit={() => setLuta(null)} />
      ) : (
        <>
          {relatorio && <Relatorio relatorio={relatorio} onClose={() => setRelatorio(null)} />}
          <Mapa mundo={mundo} alvo={alvo} onPick={escolher} />
          <label className="cena-lista">
            Território
            <select value={alvo ?? ""} onChange={(event) => escolher(event.target.value || null)}>
              <option value="">Toque no mapa ou escolha aqui</option>
              {mundo.world.territorios.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
          {alvo && (
            <Ficha
              mundo={mundo}
              territorio={getTerritory(mundo.world, alvo)}
              marcha={escolhida}
              erro={erro}
              onMarch={setMarcha}
              onFight={() => lutar(alvo)}
            />
          )}
        </>
      )}
    </section>
  );
}

function Mapa({ mundo, alvo, onPick }: { mundo: GameWithWorld; alvo: string | null; onPick(id: string | null): void }) {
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

  return (
    <div className="cena cena-mapa">
      <canvas ref={canvas} role="img" aria-label="Mapa dos territórios. A lista abaixo tem os mesmos lugares." />
    </div>
  );
}

function Ficha({ mundo, territorio, marcha, erro, onMarch, onFight }: {
  mundo: GameWithWorld;
  territorio: Territorio;
  marcha: Tropa;
  erro: string | null;
  onMarch(marcha: Tropa): void;
  onFight(): void;
}) {
  const motivo = attackStatus(mundo, territorio.id);
  const prontos = readyTroops(mundo.troops);
  const disponiveis = SPECIES.filter((s) => prontos[s.id] > 0);
  const guardas = SPECIES.filter((s) => (territorio.guarnicao[s.id] ?? 0) > 0)
    .map((s) => `${territorio.guarnicao[s.id]} ${s.name}`);
  const vagas = troopSlots(marcha);

  return (
    <article className="cena-ficha" aria-live="polite">
      <h3>{territorio.nome}</h3>
      <p>
        {territorio.dono === null ? "Terra sem dono" : `Dono: ${playerName(mundo.world, territorio.dono)}`}
        {" · "}{TERRENOS[territorio.terreno]}
        {!territorio.capital && ` · Dificuldade ${territorio.nivel} de 5`}
      </p>
      {guardas.length > 0 && <p><strong>De guarda:</strong> {guardas.join(", ")}</p>}

      {motivo ? (
        <p><strong>{motivo}</strong></p>
      ) : disponiveis.length === 0 ? (
        <p><strong>Ninguém de prontidão.</strong> Em “Sua tropa”, toque em “Prontos p/ lutar”.</p>
      ) : (
        <>
          <p><strong>Quem vai?</strong> {vagas} de {VAGAS} vagas</p>
          {disponiveis.map((s) => {
            const n = marcha[s.id] ?? 0;
            const mudar = (valor: number) => onMarch({ ...marcha, [s.id]: valor });
            return (
              <div className="cena-escolha" key={s.id}>
                <span>{s.name}</span>
                <button type="button" aria-label={`Menos ${s.name}`} disabled={n === 0} onClick={() => mudar(n - 1)}>−</button>
                <strong>{n}</strong>
                <button type="button" aria-label={`Mais ${s.name}`} disabled={n >= maximoNaMarcha(mundo, marcha, s.id)} onClick={() => mudar(n + 1)}>+</button>
              </div>
            );
          })}
          <button type="button" className="primary-button" disabled={vagas === 0} onClick={onFight}>Lutar (treino)</button>
        </>
      )}
      {erro && <p className="form-error" role="alert">{erro}</p>}
    </article>
  );
}

function Relatorio({ relatorio, onClose }: { relatorio: RelatorioBatalha; onClose(): void }) {
  return (
    <article className="cena-ficha" role="status">
      <h3>{relatorio.vencedor === "ataque" ? "Vitória no treino!" : "Vexame no treino!"}</h3>
      <p>{relatorio.resumo}</p>
      {relatorio.eventosComicos.length > 0 && (
        <ul>{relatorio.eventosComicos.slice(0, 5).map((frase, i) => <li key={i}>{frase}</li>)}</ul>
      )}
      <p>Foi só treino: sua tropa e seu cofre continuam iguais.</p>
      <button type="button" className="primary-button small" onClick={onClose}>Fechar</button>
    </article>
  );
}
