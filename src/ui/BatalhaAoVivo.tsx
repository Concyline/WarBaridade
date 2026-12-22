import { useEffect, useRef, useState } from "react";
import { criarCenaBatalha, type CenaBatalha } from "../canvas";
import { powerStatus, type BattleState, type RelatorioBatalha } from "../core/battle";
import { SPECIES } from "../core/game";
import "./cenas.css";

interface Props {
  luta: BattleState;
  onEnd(relatorio: RelatorioBatalha): void;
  onQuit(): void;
}

/** A cena é quem faz a luta andar: não chame step nem drainEvents por fora. */
export function BatalhaAoVivo({ luta, onEnd, onQuit }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaBatalha | null>(null);
  const fim = useRef(onEnd);
  const [pausada, setPausada] = useState(false);
  const [rapida, setRapida] = useState(false);
  const [, setBatida] = useState(0);

  useEffect(() => {
    fim.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const nova = criarCenaBatalha(canvas.current!, luta, { aoTerminar: (r) => fim.current(r) });
    cena.current = nova;
    // As recargas mudam dentro da luta, fora do React: os botões releem 5 vezes por segundo.
    const relogio = window.setInterval(() => setBatida((n) => n + 1), 200);
    return () => {
      window.clearInterval(relogio);
      nova.destruir();
      cena.current = null;
    };
  }, [luta]);

  useEffect(() => cena.current?.pausar(pausada), [luta, pausada]);
  useEffect(() => cena.current?.velocidade(rapida ? 2 : 1), [luta, rapida]);

  return (
    <div>
      <div className="cena cena-batalha">
        <canvas ref={canvas} role="img" aria-label={`${luta.nomes.ataque} contra ${luta.nomes.defesa}`} />
      </div>
      <div className="cena-poderes" role="group" aria-label="Superpoderes">
        {SPECIES.filter((s) => luta.enviados.ataque[s.id] > 0).map((s) => {
          const poder = powerStatus(luta, "ataque", s.id);
          return (
            <button
              key={s.id}
              type="button"
              className="primary-button cena-poder"
              disabled={!poder.pronto || pausada}
              onClick={() => cena.current?.usarPoder(s.id)}
            >
              <strong>{s.power}</strong>
              <small>
                {!poder.disponivel ? "Fora da luta" : poder.pronto ? `${s.name}: pronto!` : `${s.name}: ${Math.ceil(poder.faltaMs / 1000)} s`}
              </small>
            </button>
          );
        })}
      </div>
      <div className="quick-row">
        <button type="button" aria-pressed={pausada} onClick={() => setPausada((v) => !v)}>{pausada ? "Continuar" : "Pausar"}</button>
        <button type="button" aria-pressed={rapida} onClick={() => setRapida((v) => !v)}>{rapida ? "Velocidade normal" : "Acelerar 2x"}</button>
        <button type="button" onClick={onQuit}>Sair do treino</button>
      </div>
    </div>
  );
}
