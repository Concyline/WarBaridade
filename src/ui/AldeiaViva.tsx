import { useEffect, useRef } from "react";
import { criarCenaAldeia, type CenaAldeia } from "../canvas";
import type { BuildingId, GameState, SpeciesId } from "../core/game";
import "./cenas.css";

interface Props {
  game: GameState;
  /** Relógio de quem guarda o save, para as barras de obra. */
  agora(): Date;
  onBuilding(id: BuildingId): void;
  onSpecies(id: SpeciesId): void;
}

/** A vila desenhada, com a tropa passeando. Os cartões da página continuam sendo o controle completo. */
export function AldeiaViva({ game, agora, onBuilding, onSpecies }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaAldeia | null>(null);
  const atual = useRef({ game, agora, onBuilding, onSpecies });

  useEffect(() => {
    atual.current = { game, agora, onBuilding, onSpecies };
    cena.current?.atualizar(game);
  }, [game, agora, onBuilding, onSpecies]);

  useEffect(() => {
    const nova = criarCenaAldeia(canvas.current!, atual.current.game, {
      agora: () => atual.current.agora(),
      aoTocarPredio: (id) => atual.current.onBuilding(id),
      aoTocarBicho: (id) => atual.current.onSpecies(id),
    });
    cena.current = nova;
    return () => {
      nova.destruir();
      cena.current = null;
    };
  }, []);

  return (
    <div className="cena cena-aldeia">
      <canvas ref={canvas} role="img" aria-label="Sua vila. Os prédios e a tropa também estão nos cartões abaixo." />
    </div>
  );
}
