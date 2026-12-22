import { useEffect, useRef } from "react";
import { criarCenaAldeia, type CenaAldeia } from "../canvas";
import type { BuildingId, GameState, SpeciesId } from "../core/game";
import { relogio } from "../core/turno";
import "./cenas.css";

interface Props {
  game: GameState;
  onBuilding(id: BuildingId): void;
  onSpecies(id: SpeciesId): void;
}

/** A vila desenhada, com a tropa passeando. Os cartões da página continuam sendo o controle completo. */
export function AldeiaViva({ game, onBuilding, onSpecies }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaAldeia | null>(null);
  const atual = useRef({ game, onBuilding, onSpecies });

  useEffect(() => {
    atual.current = { game, onBuilding, onSpecies };
    cena.current?.atualizar(game);
  }, [game, onBuilding, onSpecies]);

  useEffect(() => {
    const nova = criarCenaAldeia(canvas.current!, atual.current.game, {
      agora: () => relogio(atual.current.game),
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
