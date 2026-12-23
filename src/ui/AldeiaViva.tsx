import { useEffect, useRef } from "react";
import { criarCenaAldeia, type CenaAldeia } from "../canvas";
import type { BuildingId, GameState, SpeciesId } from "../core/game";
import { relogio } from "../core/turno";
import "./cenas.css";

interface Props {
  game: GameState;
  onBuilding(id: BuildingId): void;
  onSpecies(id: SpeciesId): void;
  onHero(id: SpeciesId): void;
  /** Herói com a ficha aberta: ganha um anel no chão. */
  escolhido: SpeciesId | null;
}

/** A vila desenhada, com a tropa passeando. Os cartões da página continuam sendo o controle completo. */
export function AldeiaViva({ game, escolhido, onBuilding, onSpecies, onHero }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cena = useRef<CenaAldeia | null>(null);
  const atual = useRef({ game, onBuilding, onSpecies, onHero });

  useEffect(() => {
    atual.current = { game, onBuilding, onSpecies, onHero };
    cena.current?.atualizar(game);
  }, [game, onBuilding, onSpecies, onHero]);

  useEffect(() => {
    const nova = criarCenaAldeia(canvas.current!, atual.current.game, {
      agora: () => relogio(atual.current.game),
      aoTocarPredio: (id) => atual.current.onBuilding(id),
      aoTocarBicho: (id) => atual.current.onSpecies(id),
      aoTocarHeroi: (id) => atual.current.onHero(id),
    });
    cena.current = nova;
    return () => {
      nova.destruir();
      cena.current = null;
    };
  }, []);

  useEffect(() => cena.current?.escolher(escolhido), [escolhido]);

  return (
    <div className="cena cena-aldeia">
      <canvas ref={canvas} role="img" aria-label="Sua vila. Os heróis, os prédios e os ajudantes também estão nas abas abaixo." />
    </div>
  );
}
