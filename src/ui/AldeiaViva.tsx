import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/audio";
import { criarCenaAldeia, type CenaAldeia, type Lugar } from "../canvas";
import type { BuildingId, GameState, SpeciesId } from "../core/game";
import { relogio } from "../core/turno";
import "./cenas.css";

interface Props {
  game: GameState;
  onBuilding(id: BuildingId): void;
  onSpecies(id: SpeciesId): void;
  onHero(id: SpeciesId): void;
  /** Tocou no chão. */
  onNada(): void;
  /** Herói ou prédio com a janela aberta: ganha luz no chão. */
  escolhido: SpeciesId | BuildingId | null;
}

const DICA: Record<string, string> = { heroi: "Ver ficha e treinar", predio: "Abrir", ajudante: "Ver ajudantes" };

/** A vila desenhada, na tela inteira. Prédios, heróis e ajudantes se abrem com o mouse, o dedo ou o teclado. */
export function AldeiaViva(props: Props) {
  const { game, escolhido } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaAldeia | null>(null);
  const atual = useRef(props);
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [emCima, setEmCima] = useState<Lugar | null>(null);

  useEffect(() => { atual.current = props; });
  useEffect(() => cena.current?.atualizar(game), [game]);

  useEffect(() => {
    const comSom = <T,>(fazer: (id: T) => void) => (id: T) => {
      audio.efeito("clique");
      fazer(id);
    };
    const nova = criarCenaAldeia(canvas.current!, atual.current.game, {
      agora: () => relogio(atual.current.game),
      aoTocarPredio: comSom((id) => atual.current.onBuilding(id)),
      aoTocarBicho: comSom((id) => atual.current.onSpecies(id)),
      aoTocarHeroi: comSom((id) => atual.current.onHero(id)),
      aoTocarNada: () => atual.current.onNada(),
      aoPassar: setEmCima,
      aoMedir: setLugares,
    });
    cena.current = nova;
    return () => {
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
          aria-label={l.nome}
          style={{ left: l.x, top: l.y, width: l.w, height: l.h }}
          onClick={() => (l.id in game.buildings ? props.onBuilding(l.id as BuildingId) : props.onHero(l.id as SpeciesId))}
        />
      ))}
      {emCima && (
        <div className="wb-balao" aria-hidden="true" style={{ left: `clamp(110px, ${emCima.x + emCima.w / 2}px, calc(100% - 110px))`, top: Math.max(118, emCima.y + emCima.h * 0.22) }}>
          <strong>{emCima.nome}</strong><span>{DICA[emCima.nome === "Ajudantes" ? "ajudante" : emCima.id in game.buildings ? "predio" : "heroi"]}</span>
        </div>
      )}
    </div>
  );
}
