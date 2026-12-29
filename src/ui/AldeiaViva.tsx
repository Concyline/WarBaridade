import { useCallback, useEffect, useRef, useState } from "react";
import { audio } from "../audio/audio";
import { criarCenaAldeia, type CenaAldeia, type Lugar } from "../canvas";
import type { AjudanteId, BuildingId, GameState, SpeciesId } from "../core/game";
import { relogio } from "../core/turno";
import "./cenas.css";

interface Props {
  game: GameState;
  /** O presente do dia está esperando na praça? */
  temPresente(): boolean;
  onPredio(id: BuildingId): void;
  onHeroi(id: SpeciesId): void;
  onPresente(): void;
  /** Tocou no chão. */
  onNada(): void;
  /** Arrastou um ajudante de folga até um prédio e soltou nele. Sem isto, arrastar não faz nada. */
  onEscalarAjudante?(ajudante: AjudanteId, lugar: BuildingId): void;
  /** Herói ou prédio com a janela aberta: ganha luz no chão. */
  escolhido: SpeciesId | BuildingId | null;
}

/** No máximo 10 levas da cena por segundo viram botões: durante pan/zoom a cena mede a cada quadro. */
const MEDIR_A_CADA_MS = 100;

/** Mesma lista, nas mesmas casas inteiras: diferença de menos de 1px não muda o botão. */
function mesmosLugares(a: Lugar[], b: Lugar[]): boolean {
  return a.length === b.length && a.every((l, i) => {
    const m = b[i];
    return m !== undefined && l.id === m.id && l.nome === m.nome && l.dica === m.dica
      && Math.round(l.x) === Math.round(m.x) && Math.round(l.y) === Math.round(m.y)
      && Math.round(l.w) === Math.round(m.w) && Math.round(l.h) === Math.round(m.h);
  });
}

/** A vila desenhada, na tela inteira. Prédios e heróis se abrem com o mouse, o dedo ou o teclado. */
export function AldeiaViva(props: Props) {
  const { game, escolhido } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaAldeia | null>(null);
  const atual = useRef(props);
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [emCima, setEmCima] = useState<Lugar | null>(null);
  /** Leva da cena guardada até o intervalo deixar aplicar: o fim do gesto sempre aplica (cauda). */
  const pendente = useRef<Lugar[] | null>(null);
  const aplicados = useRef<Lugar[]>([]);
  const ultimaMedicao = useRef(0);
  const medirDepois = useRef<number | null>(null);

  const aoMedir = useCallback((novos: Lugar[]) => {
    const aplicar = () => {
      medirDepois.current = null;
      const leva = pendente.current;
      pendente.current = null;
      if (!leva || mesmosLugares(leva, aplicados.current)) return;
      aplicados.current = leva;
      ultimaMedicao.current = Date.now();
      setLugares(leva);
    };
    if (mesmosLugares(novos, aplicados.current)) {
      pendente.current = null;
      return;
    }
    pendente.current = novos;
    const espera = MEDIR_A_CADA_MS - (Date.now() - ultimaMedicao.current);
    if (espera <= 0) aplicar();
    else if (medirDepois.current === null) medirDepois.current = window.setTimeout(aplicar, espera);
  }, []);

  useEffect(() => { atual.current = props; });
  useEffect(() => cena.current?.atualizar(game), [game]);

  useEffect(() => {
    const comSom = <T,>(fazer: (id: T) => void) => (id: T) => {
      audio.efeito("clique");
      fazer(id);
    };
    const nova = criarCenaAldeia(canvas.current!, atual.current.game, {
      agora: () => relogio(atual.current.game),
      aoTocarPredio: comSom((id) => atual.current.onPredio(id)),
      aoTocarHeroi: comSom((id) => atual.current.onHeroi(id)),
      aoTocarPresente: () => { audio.efeito("moeda"); atual.current.onPresente(); },
      temPresente: () => atual.current.temPresente(),
      aoTocarNada: () => atual.current.onNada(),
      ...(atual.current.onEscalarAjudante
        ? { aoEscalarAjudante: (ajudante: AjudanteId, lugar: BuildingId) => atual.current.onEscalarAjudante?.(ajudante, lugar) }
        : {}),
      aoPassar: setEmCima,
      aoMedir,
    });
    cena.current = nova;
    return () => {
      if (medirDepois.current !== null) window.clearTimeout(medirDepois.current);
      medirDepois.current = null;
      pendente.current = null;
      nova.destruir();
      cena.current = null;
    };
  }, []);

  useEffect(() => cena.current?.escolher(escolhido), [escolhido]);

  return (
    <div className="wb-cena">
      <canvas ref={canvas} role="img" aria-label="Sua vila. Use Tab para passar pelos prédios e pelos heróis." />
      {/* Botões invisíveis em cima do desenho: o Tab passa por tudo o que o mouse alcança. */}
      {lugares.map((l) => (
        <button
          key={l.id}
          type="button"
          className="wb-atalho"
          aria-label={`${l.nome}. ${l.dica}`}
          style={{ left: l.x, top: l.y, width: l.w, height: l.h }}
          onClick={() => (l.id === "presente" ? props.onPresente() : l.id in game.buildings ? props.onPredio(l.id as BuildingId) : props.onHeroi(l.id as SpeciesId))}
        />
      ))}
      {emCima && (
        <div className="wb-balao" aria-hidden="true" style={{ left: `clamp(110px, ${emCima.x + emCima.w / 2}px, calc(100% - 110px))`, top: Math.max(118, emCima.y + emCima.h * 0.22) }}>
          <strong>{emCima.nome}</strong><span>{emCima.dica}</span>
        </div>
      )}
    </div>
  );
}
