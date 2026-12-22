import { useEffect, useRef, useState } from "react";
import { criarCenaBatalha, type CenaBatalha } from "../canvas";
import { BALANCE } from "../core/balance";
import { armyHealth, isGoodMoment, isOver, powerStatus, type Abatimento, type BattleState, type Lado } from "../core/battle";
import { somarReforcos, type Reforco } from "../core/diplomacy";
import { SPECIES, type SpeciesId } from "../core/game";
import { nomeDaEspecie, TERRENOS } from "./textos";
import "./cenas.css";
import { COR_ESPECIE } from "../canvas/visual";
import { RetratoDoBicho } from "./RetratoDoBicho";
import "./jogo.css";

// Luta antiga: o jogo usa LutaNoTabuleiro.tsx. Este arquivo sai na limpeza, junto com battle.ts.
interface ComandoDeBatalha { em: number; especie: SpeciesId }

interface Props {
  luta: BattleState;
  lado: Lado;
  reforcos: readonly Reforco[];
  lugar: string;
  /** Primeira batalha: a luta para na hora boa e mostra qual poder usar. */
  ensinar: boolean;
  /** Poderes usados antes de recarregar a página: `luta` já chega com eles. */
  jaUsados: readonly ComandoDeBatalha[];
  /** Conta ao servidor até onde a luta já foi, para recarregar a página não recomeçar tudo. */
  onMarcar(comandos: ComandoDeBatalha[], em: number): void;
  /** A luta acabou, ou a pessoa pulou (`auto`). Quem dá o resultado oficial é o servidor. */
  onEnd(comandos: ComandoDeBatalha[], em: number, auto: boolean): void;
}

/** No tutorial, depois deste tempo de luta qualquer poder pronto serve de lição. */
const LICAO_SEM_ESPERA_MS = 14_000;

/** De quanto em quanto tempo (real) a luta conta onde está. Todo poder também conta na hora. */
const MARCAR_A_CADA_MS = 4_000;

/** A cena é quem faz a luta andar: não chame step nem drainEvents por fora. */
export function BatalhaAoVivo({ luta, lado, reforcos, lugar, ensinar, jaUsados, onMarcar, onEnd }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaBatalha | null>(null);
  const fim = useRef(onEnd);
  const recado = useRef(onMarcar);
  const comandos = useRef<ComandoDeBatalha[]>([]);
  const aprendeu = useRef(!ensinar);
  const [pausada, setPausada] = useState(false);
  const [rapida, setRapida] = useState(false);
  const [licao, setLicao] = useState<SpeciesId | null>(null);
  const [, setBatida] = useState(0);

  useEffect(() => {
    fim.current = onEnd;
    recado.current = onMarcar;
  }, [onEnd, onMarcar]);

  useEffect(() => {
    comandos.current = [...jaUsados];
    let marcado = luta.tempoMs;
    const marcar = () => {
      if (luta.tempoMs === marcado) return; // pausada: nada novo para contar
      marcado = luta.tempoMs;
      recado.current([...comandos.current], luta.tempoMs);
    };
    const nova = criarCenaBatalha(canvas.current!, luta, {
      lado,
      aliados: somarReforcos({}, reforcos),
      aoMandarPoder: (especie, em) => {
        comandos.current.push({ em, especie });
        aprendeu.current = true;
        setLicao(null);
        marcado = em;
        recado.current([...comandos.current], em);
      },
      aoTerminar: () => fim.current(comandos.current, luta.tempoMs, false),
    });
    cena.current = nova;
    // As recargas mudam dentro da luta, fora do React: os botões releem 5 vezes por segundo.
    const relogio = window.setInterval(() => {
      setBatida((n) => n + 1);
      if (aprendeu.current || isOver(luta)) return;
      const boa = SPECIES.find((s) =>
        powerStatus(luta, lado, s.id).pronto && (luta.tempoMs > LICAO_SEM_ESPERA_MS || isGoodMoment(luta, lado, s.id)));
      if (boa) setLicao((antes) => antes ?? boa.id);
    }, 200);
    const diario = window.setInterval(marcar, MARCAR_A_CADA_MS);
    document.addEventListener("visibilitychange", marcar);
    return () => {
      window.clearInterval(diario);
      document.removeEventListener("visibilitychange", marcar);
      window.clearInterval(relogio);
      nova.destruir();
      cena.current = null;
    };
    // A batalha é uma só do começo ao fim: lado e reforços não mudam sem mudar a luta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [luta]);

  useEffect(() => cena.current?.pausar(pausada || licao !== null), [luta, pausada, licao]);
  useEffect(() => cena.current?.velocidade(rapida ? 2 : 1), [luta, rapida]);
  useEffect(() => cena.current?.destacar(licao), [luta, licao]);

  function usar(id: SpeciesId) {
    cena.current?.pausar(false); // na lição a luta está parada esperando justamente este toque
    cena.current?.usarPoder(id);
    setLicao(null);
  }

  const outro: Lado = lado === "ataque" ? "defesa" : "ataque";
  const aliados = somarReforcos({}, reforcos);
  return (
    <section className="wb-luta" aria-label={`Batalha: ${lugar}`}>
      <div className="wb-placar">
        <Vida nome={luta.nomes[lado]} valor={armyHealth(luta, lado)} abatimento={luta.abatimento[lado]} />
        <p>{lugar}<small>{TERRENOS[luta.terreno].nome} · {luta.diaOuNoite === "dia" ? "de dia" : "de noite"}</small></p>
        <Vida nome={luta.nomes[outro]} valor={armyHealth(luta, outro)} abatimento={luta.abatimento[outro]} rival />
      </div>
      <div className="cena cena-batalha">
        <canvas ref={canvas} role="img" aria-label={`${luta.nomes.ataque} contra ${luta.nomes.defesa}`} />
        {licao && (
          <div className="wb-licao" role="alert">
            <strong>AGORA, chefe!</strong> Toque em “{SPECIES.find((s) => s.id === licao)!.power}”. {LICAO[licao]}
          </div>
        )}
      </div>
      <div className="cena-poderes" role="group" aria-label="Superpoderes">
        {SPECIES.filter((s) => luta.enviados[lado][s.id] > 0).map((s) => {
          const poder = powerStatus(luta, lado, s.id);
          const carga = !poder.disponivel ? 0 : 1 - poder.faltaMs / Math.max(1, poder.totalMs);
          return (
            <button
              key={s.id}
              type="button"
              className={`wb-poder${poder.pronto ? " pronto" : ""}${licao === s.id ? " wb-alvo" : ""}`}
              style={{ "--carga": `${Math.round(Math.min(1, carga) * 100)}%`, "--especie": COR_ESPECIE[s.id] } as React.CSSProperties}
              disabled={!poder.pronto || pausada || (licao !== null && licao !== s.id)}
              onClick={() => usar(s.id)}
            >
              <span className="wb-poder-cara"><span><RetratoDoBicho id={s.id} altura={78} /></span></span>
              <span>
              <strong>{s.power}</strong>
              <small>
                {!poder.disponivel ? "Fora da luta" : poder.pronto ? `${s.name}: pronto!` : `${s.name}: ${Math.ceil(poder.faltaMs / 1000)} s`}
              </small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="wb-linha centro">
        <button type="button" className="wb-btn" aria-pressed={pausada} onClick={() => setPausada((v) => !v)}>{pausada ? "Continuar" : "Pausar"}</button>
        <button type="button" className="wb-btn" aria-pressed={rapida} onClick={() => setRapida((v) => !v)}>{rapida ? "Velocidade normal" : "Acelerar 2x"}</button>
        <button type="button" className="wb-btn" onClick={() => onEnd(comandos.current, luta.tempoMs, !isOver(luta))}>Pular para o resultado</button>
      </div>
      {reforcos.length > 0 && (
        <p className="wb-nota">
          Reforço com anel verde: {SPECIES.filter((s) => aliados[s.id]).map((s) => `${aliados[s.id]} ${nomeDaEspecie(s.id)}`).join(", ")}.
        </p>
      )}
    </section>
  );
}

const LICAO: Record<SpeciesId, string> = {
  galinha: "Os inimigos estão perto: o grito deixa todos tontos.",
  ovelha: "Vem pancada: a lã segura o golpe e devolve.",
  coruja: "Do alto, ela acerta quem está escondido lá atrás.",
  javali: "Tem inimigo na reta dele. É só soltar!",
  lobo: "Com o inimigo colado, o uivo deixa a turma mais rápida e forte.",
  urso: "Tem alguém ao alcance de um abraço bem apertado.",
};

const ABATIMENTO: Record<Abatimento, string> = {
  vergonha: `Com vergonha: ${Math.round((1 - BALANCE.resultado.vergonhaForca) * 100)}% mais fraca`,
  fome: `Com fome: ${Math.round((1 - BALANCE.descanso.fomeForca) * 100)}% mais fraca`,
};

function Vida({ nome, valor, abatimento, rival = false }: {
  nome: string;
  valor: number;
  abatimento: readonly Abatimento[];
  rival?: boolean;
}) {
  const n = Math.round(valor * 100);
  return (
    <div className={`wb-vida${rival ? " rival" : ""}`}>
      <span>{nome}</span>
      <div role="meter" aria-label={`Fôlego de ${nome}`} aria-valuenow={n} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${n}%` }} />
      </div>
      {abatimento.map((a) => <small key={a}>{ABATIMENTO[a]}</small>)}
    </div>
  );
}
